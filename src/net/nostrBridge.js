import { sendNostrGiftWrap, receiveNostrGiftWrap } from "./secureTransport.js?v=100";
import { signNostrEvent } from "../core/crypto.js?v=3830";
export const NOSTR_POOL = ["wss://relay.damus.io","wss://nos.lol","wss://relay.primal.net","wss://relay.snort.social","wss://relay.nostr.band","wss://purplepag.es","wss://nostr-pub.wellorder.net","wss://nostr.mom","wss://nostr.oxtr.dev","wss://relay.mostr.pub","wss://nostrati.com","wss://eden.nostr.land","wss://relay.orangepill.dev"];
export function initNostrBridge(state, onUpd) {
  try { if (!window.__phxNostrPrivHex) window.__phxNostrPrivHex = sessionStorage.getItem('phx_npriv') || ''; } catch (_) {}
  const socks = new Map(), seen = new Set(), rttMap = new Map();
  let healthTimer = null, waveTimer = null;
  state.nostrPoolSize = NOSTR_POOL.length;
  state.nostrActiveTriple = []; state.nostrStatus = {}; state.nostrRtt = {};
  state.nostrFeed = Array.isArray(state.nostrFeed) ? state.nostrFeed : [];
  const syncState = () => {
    state.nostrActiveTriple = Array.from(socks.keys()).slice(0, 3);
    const st = {}, rt = {};
    for (const u of state.nostrActiveTriple) { st[u] = socks.get(u)?.readyState === WebSocket.OPEN ? "open" : "connecting"; rt[u] = rttMap.get(u) || 0; }
    state.nostrStatus = st; state.nostrRtt = rt;
    if (onUpd) onUpd();
  };
  const closeAll = () => {
    clearInterval(healthTimer); clearInterval(waveTimer);
    for (const [, w] of socks) { try { w.close(); } catch (_) {} }
    socks.clear(); rttMap.clear(); state.nostrActiveTriple = []; state.nostrStatus = {}; state.nostrRtt = {};
  };
  const probeAndFill = (exclude = new Set()) => {
    if (!state.nostrBridgeEnabled) return;
    const active = new Set(socks.keys());
    const candidates = NOSTR_POOL.filter(u => !active.has(u) && !exclude.has(u));
    if (!candidates.length) return;
    const rnd = new Uint32Array(candidates.length); crypto.getRandomValues(rnd);
    for (let i = candidates.length - 1; i > 0; i--) { const j = rnd[i] % (i + 1); [candidates[i], candidates[j]] = [candidates[j], candidates[i]]; }
    const batch = candidates.slice(0, 6);
    for (const url of batch) {
      const t0 = performance.now();
      try {
        const ws = new WebSocket(url);
        const tmo = setTimeout(() => { if (ws.readyState !== WebSocket.OPEN) { try { ws.close(); } catch (_) {} } }, 2000);
        ws.onopen = () => {
          clearTimeout(tmo);
          if (!state.nostrBridgeEnabled || socks.size >= 3 || socks.has(url)) { try { ws.close(); } catch (_) {} return; }
          const rtt = Math.max(1, Math.round(performance.now() - t0));
          socks.set(url, ws); rttMap.set(url, rtt);
          ws.send(JSON.stringify(["REQ", "phx_" + Math.random().toString(36).slice(2, 7), { kinds: Array.of(1, 1059), limit: 16 }]));
          syncState();
        };
        ws.onmessage = (e) => {
          try {
            const m = JSON.parse(e.data);
            if (Array.isArray(m) && m[0] === "EVENT" && m[2]?.id && !seen.has(m[2].id)) {
              if (m[2].kind === 1059) {
                seen.add(m[2].id);
                receiveNostrGiftWrap(m[2]).then(res => {
                  if (res?.rumor?.content) {
                    state.nostrFeed.unshift({ id: res.rumor.id || m[2].id, pubkey: res.sealPubkey, created_at: res.rumor.created_at, content: "[NIP-59] " + res.rumor.content, relay: url, encrypted: true });
                    if (onUpd) onUpd();
                  }
                });
                return;
              }
              const txt = String(m[2].content || "").trim();
              if (!txt || (txt.length > 60 && !/\s/.test(txt))) return;
              seen.add(m[2].id);
              state.nostrFeed.unshift({ id: m[2].id, pubkey: m[2].pubkey, created_at: m[2].created_at, content: txt, relay: url });
              if (state.nostrFeed.length > 40) state.nostrFeed.length = 40;
              if (onUpd) onUpd();
            }
          } catch (_) {}
        };
        ws.onerror = () => { clearTimeout(tmo); if (socks.delete(url)) { rttMap.delete(url); syncState(); probeAndFill(new Set([url])); } };
        ws.onclose = () => { clearTimeout(tmo); if (socks.delete(url)) { rttMap.delete(url); syncState(); if (state.nostrBridgeEnabled && socks.size < 3) probeAndFill(new Set([url])); } };
      } catch (_) {}
    }
  };
  const connectTriple = () => {
    closeAll();
    if (!state.nostrBridgeEnabled) { if (onUpd) onUpd(); return; }
    probeAndFill();
    healthTimer = setInterval(() => {
      if (!state.nostrBridgeEnabled) return;
      for (const [u, w] of socks) { if (w.readyState !== WebSocket.OPEN) { socks.delete(u); rttMap.delete(u); } }
      if (socks.size < 3) { syncState(); probeAndFill(); }
    }, 4000);
    waveTimer = setInterval(() => {
      if (!state.nostrBridgeEnabled || socks.size < 3) return;
      let slowestUrl = null, maxRtt = -1;
      for (const [u, r] of rttMap) { if (r > maxRtt) { maxRtt = r; slowestUrl = u; } }
      if (slowestUrl) { const w = socks.get(slowestUrl); socks.delete(slowestUrl); rttMap.delete(slowestUrl); try { w?.close(); } catch (_) {} syncState(); probeAndFill(new Set([slowestUrl])); }
    }, 600000);
    syncState();
  };
  const publishNote = async (txt) => { if (!window.__phxNostrPrivHex) throw new Error("NO_KEY"); const ev = await signNostrEvent({ kind: 1, content: txt, tags: [["t", "phoenix"], ["client", "Phoenix Network"]] }, window.__phxNostrPrivHex); let sent = 0; for (const [, w] of socks) if (w.readyState === WebSocket.OPEN) { w.send(JSON.stringify(["EVENT", ev])); sent++; } state.nostrFeed.unshift({ id: ev.id, pubkey: ev.pubkey, created_at: ev.created_at, content: ev.content, relay: "local (" + sent + "/3)" }); if (onUpd) onUpd(); return { ev, sent }; };
  const publishProfile = async () => {
    if (!window.__phxNostrPrivHex) throw new Error("NO_KEY");
    const idObj = state.identity || {};
    const meta = {
      name: idObj.nickname || "Phoenix User",
      display_name: idObj.nickname || "Phoenix User",
      about: (idObj.bio || "Decentralized Zero-Backend Network") + " • Phoenix Network (" + window.location.origin + ")",
      website: window.location.origin
    };
    const ev = await signNostrEvent({ kind: 0, content: JSON.stringify(meta), tags: [["client", "Phoenix Network"]] }, window.__phxNostrPrivHex);
    let sent = 0;
    for (const [, w] of socks) if (w.readyState === WebSocket.OPEN) { w.send(JSON.stringify(["EVENT", ev])); sent++; }
    return { ev, sent };
  };
  if (typeof window !== "undefined") window.addEventListener("online", () => { if (state.nostrBridgeEnabled) connectTriple(); });
  if (state.nostrBridgeEnabled) connectTriple();
  const sendDirectGift = async (peerPubHex, txt) => sendNostrGiftWrap(peerPubHex, txt, async (ev) => { let sent = 0; for (const [, w] of socks) if (w.readyState === WebSocket.OPEN) { w.send(JSON.stringify(["EVENT", ev])); sent++; } return { ev, sent }; });
  window.__phxNostrBridge = { connectTriple, closeAll, publishNote, publishProfile, sendDirectGift };
  return window.__phxNostrBridge;
}