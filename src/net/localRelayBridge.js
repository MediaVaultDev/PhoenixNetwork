import { shouldUseBrokenPhone, dispatchBrokenPhonePacket, ingestBrokenPhonePacket } from "./secureTransport.js?v=100";
import { ingestPollVote } from "../core/polls.js?v=220";
import { playIncomingSound } from "../core/sound.js?v=101";
import { registerRemoteManifest, getChunk, putVerifiedChunk, getMissingChunkIndices, assembleMediaUrl, deleteMediaByHash } from "../core/p2pMediaStore.js?v=100";
import { ensureSignKey } from "../core/crypto.js?v=3830";
import { ensureEcdhKeys, encryptE2eePayload, decryptE2eePayload } from "./e2eeCrypto.js?v=100";

const NET_ID = "phoenix-alpha-test-v2";

function resolveRelayUrl() {
  try {
    if (typeof location !== "undefined" && (location.hostname === "127.0.0.1" || location.hostname === "localhost")) return "ws://127.0.0.1:8787";
    const qUrl = new URLSearchParams(location.search).get("relay");
    if (qUrl && /^wss?:\/\//i.test(qUrl)) { localStorage.setItem("phx_relay_url", qUrl); return qUrl; }
    const saved = localStorage.getItem("phx_relay_url");
    if (saved && /\/relay$|127\.0\.0\.1|localhost/.test(saved)) localStorage.removeItem("phx_relay_url");
    else if (saved && /^wss?:\/\//i.test(saved)) return saved;
  } catch (_) {}
  if (location.protocol === "https:" && location.host) return "wss://" + location.host + "/ws";
  return "wss://phoenix-alpha.duckdns.org/ws";
}

async function signOutboundPacket(pkt, state) {
  await ensureSignKey(state.identity);
  if (!window.__phxSignKey || !state.identity?.signPubJwk) return pkt;
  try {
    pkt.netId = NET_ID;
    pkt.ts = pkt.ts || Date.now();
    pkt.pubJwk = state.identity.signPubJwk;
    const canonical = JSON.stringify({ id: pkt.id, type: pkt.type, fromTag: pkt.fromTag || pkt.tag || "", ts: pkt.ts });
    const sigBuf = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, window.__phxSignKey, new TextEncoder().encode(canonical));
    pkt.sig = Array.from(new Uint8Array(sigBuf)).map(b => b.toString(16).padStart(2, "0")).join("");
  } catch (_) {}
  return pkt;
}

export function initLocalRelayBridge(state, renderApp, saveLocalState) {
  if (window.__phxRelayBridge) return window.__phxRelayBridge;
  let ws = null;
  state.processedPktIds = Array.isArray(state.processedPktIds) ? state.processedPktIds : Array.of();
  const seen = new Set(state.processedPktIds);
  const markSeen = (id) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    state.processedPktIds.push(id);
    if (state.processedPktIds.length > 2500) state.processedPktIds.splice(0, state.processedPktIds.length - 2500);
  };
  const pendingE2eeQueue = [];
  const normTag = (t) => String(t || "").trim().toUpperCase();
  const getMyMutualTags = () => {
    if (state.priv?.encFollowing) return Array.of();
    const fSet = new Set((state.followingList || Array.of()).map(u => normTag(typeof u === "string" ? u : u?.tag)).filter(Boolean));
    const res = Array.of();
    for (const u of (state.followersList || Array.of())) {
      const t = normTag(typeof u === "string" ? u : u?.tag);
      if (t && fSet.has(t) && !res.includes(t)) res.push(t);
    }
    return res.slice(0, 300);
  };
  const recalcPostComments = (tp) => {
    if (!tp) return;
    const list = Array.isArray(tp.commentList) ? tp.commentList : Array.of();
    tp.comments = list.reduce((sum, c) => sum + 1 + (Array.isArray(c?.replies) ? c.replies.length : 0), 0);
  };
  const applyPeerPin = (authorTag, pinnedId) => {
    const aTag = normTag(authorTag);
    if (!aTag) return;
    state.peerProfiles = state.peerProfiles || {};
    state.peerProfiles[aTag] = { ...(state.peerProfiles[aTag] || {}), pinnedPostId: pinnedId || "" };
    (state.posts || []).forEach(x => {
      if (normTag(x.tag) === aTag && !x.repostOf) x.pinned = Boolean(pinnedId && String(x.id) === String(pinnedId));
    });
  };
  const requestedPostTags = new Map();
  const requestPeerPosts = (targetTag) => {
    const t = normTag(targetTag);
    if (!t || t === "#••••" || !state.identity?.tag || t === normTag(state.identity.tag)) return;
    const now = Date.now();
    if (now - (requestedPostTags.get(t) || 0) < 20000) return;
    requestedPostTags.set(t, now);
    const knownIds = (state.posts || []).filter(x => normTag(x.tag) === t && !x.repostOf).map(x => String(x.id)).slice(0, 60);
    sendSignedRaw({ id: "spreq_" + t + "_" + now, type: "sync_posts_req", fromTag: state.identity.tag, targetTag: t, knownIds });
  };
  const mediaProgressCbs = new Map();
  const activeMediaReqs = new Map();
  const requestP2pMedia = async (manifest, onProgress = null) => {
    if (!manifest?.mediaHash || !state.identity?.tag) return null;
    const h = String(manifest.mediaHash);
    if (onProgress) mediaProgressCbs.set(h, onProgress);
    await registerRemoteManifest(manifest);
    const total = Number(manifest.totalChunks || manifest.chunkHashes?.length || 1);
    const missing = await getMissingChunkIndices(h, total);
    if (!missing.length) {
      const url = await assembleMediaUrl(h, manifest.mime);
      if (onProgress) onProgress(100, url);
      return url;
    }
    const now = Date.now();
    if (now - (activeMediaReqs.get(h) || 0) >= 4000) {
      activeMediaReqs.set(h, now);
      sendSignedRaw({ id: "mreq_" + h.slice(0, 12) + "_" + now, type: "media_chunk_req", fromTag: state.identity.tag, targetTag: manifest.authorTag || "", mediaHash: h, indices: missing.slice(0, 12) });
    }
    return null;
  };
  const requestedAvTags = new Map();
  const requestMissingAvatars = (tags) => {
    if (!Array.isArray(tags) || !state.identity?.tag) return;
    const now = Date.now();
    for (const rawT of tags) {
      const t = normTag(rawT);
      if (!t || t === "#••••" || t === normTag(state.identity.tag)) continue;
      if (state.peerProfiles?.[t]?.avatarData) continue;
      const lastReq = requestedAvTags.get(t) || 0;
      if (!(now - lastReq >= 60000)) continue;
      requestedAvTags.set(t, now);
      sendSignedRaw({ id: "kreq_" + t + "_" + now, type: "key_req", fromTag: state.identity.tag, toTag: t });
    }
  };
  state.peerEcdhKeys = state.peerEcdhKeys || {};

  const outboxQueue = [];
  const flushOutbox = () => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    while (outboxQueue.length) {
      try { ws.send(outboxQueue.shift()); } catch (_) { break; }
    }
  };
  const sendSignedRaw = async (pkt) => {
    if (!pkt || !pkt.id) return;
    const peerPub = pkt.toTag ? (state.peerProfiles?.[pkt.toTag]?.nostrPubHex || state.peerEcdhKeys?.[pkt.toTag]?.nostrPubHex || "") : "";
    if (peerPub && shouldUseBrokenPhone(pkt, state)) {
      const sentRing = await dispatchBrokenPhonePacket(pkt, peerPub, (rawPkt) => sendSignedRaw({ ...rawPkt, id: "bp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7), netId: NET_ID, fromTag: state.identity?.tag || "", toTag: pkt.toTag }));
      if (sentRing) return;
    }
    markSeen(pkt.id);
    await signOutboundPacket(pkt, state);
    const raw = JSON.stringify(pkt);
    if (ws && ws.readyState === WebSocket.OPEN) { ws.send(raw); }
    else { if (outboxQueue.length > 60) outboxQueue.shift(); outboxQueue.push(raw); }
  };

  const storePeerKey = (tag, jwk) => {
    if (tag && jwk && typeof jwk === "object") {
      state.peerEcdhKeys[tag] = jwk;
      if (state.invitedPeers && state.invitedPeers[tag]) state.invitedPeers[tag].ecdhPubJwk = jwk;
    }
  };

  const announceSelf = async () => {
    await ensureEcdhKeys(state);
    if (state.identity?.tag && state.identity?.ecdhPubJwk) {
      await sendSignedRaw({ id: "hello_" + state.identity.tag + "_" + Date.now(), type: "hello", tag: state.identity.tag, fromTag: state.identity.tag, nickname: state.identity.nickname || "", avatarData: state.avatarData || "", coverData: state.coverData || "", priv: state.priv || {}, mutualTags: getMyMutualTags(), followingCount: state.priv?.encFollowing ? null : (state.followingList || []).length, followersCount: state.priv?.hideInFollowers ? null : (state.followersList || []).length, pinnedPostId: ((state.posts || []).find(x => normTag(x.tag) === normTag(state.identity.tag) && !x.repostOf && x.pinned)?.id || ""), ecdhPubJwk: state.identity.ecdhPubJwk });
    }
  };

  const flushPendingForPeer = async (peerTag) => {
    const peerJwk = state.peerEcdhKeys[peerTag];
    if (!peerJwk || !window.__phxEcdhPrivKey) return;
    for (let i = pendingE2eeQueue.length - 1; i >= 0; i--) {
      if (pendingE2eeQueue[i].toTag === peerTag) {
        const item = pendingE2eeQueue.splice(i, 1)[0];
        await sendPacket(item);
      }
    }
  };

  const sendPacket = async (pkt) => {
    try {
      if (!pkt || !pkt.id) return;
      await ensureEcdhKeys(state);
      if (state.identity?.ecdhPubJwk) pkt.senderEcdhJwk = state.identity.ecdhPubJwk;
      if ((pkt.type === "dm" || pkt.type === "dm_delete" || pkt.type === "dm_clear" || pkt.type === "dm_fchunk") && pkt.toTag) {
        const peerJwk = state.peerEcdhKeys[pkt.toTag] || state.invitedPeers?.[pkt.toTag]?.ecdhPubJwk;
        if (!peerJwk || !window.__phxEcdhPrivKey) {
          if (!pendingE2eeQueue.some(x => x.id === pkt.id)) pendingE2eeQueue.push(pkt);
          await sendSignedRaw({ id: "kreq_" + Date.now() + "_" + pkt.toTag, type: "key_req", fromTag: state.identity?.tag || "", toTag: pkt.toTag });
          return;
        }
        const enc = await encryptE2eePayload(peerJwk, { kind: pkt.type, fromName: pkt.fromName || state.identity?.nickname || "", text: pkt.text || "", ts: pkt.ts || Date.now(), ttlMs: Number(pkt.ttlMs || 0), targetPktId: pkt.targetPktId || "", fileMeta: pkt.fileMeta || null });
        await sendSignedRaw({ id: pkt.id, type: "dm_e2ee", fromTag: pkt.fromTag, toTag: pkt.toTag, fileId: pkt.fileId || "", senderEcdhJwk: state.identity.ecdhPubJwk, enc });
        return;
      }
      await sendSignedRaw(pkt);
    } catch (_) {}
  };

  const handleIncoming = async (pkt) => {
    if (!pkt || !pkt.id || pkt.netId !== NET_ID || seen.has(pkt.id)) return;
    markSeen(pkt.id);
    const myTag = normTag(state.identity?.tag || "");
    if (pkt.toTag) pkt.toTag = normTag(pkt.toTag);
    if (pkt.fromTag) pkt.fromTag = normTag(pkt.fromTag);
    if (pkt.type === "bp_anchor" || pkt.type === "bp_shard") {
      const senderPub = pkt.fromTag ? (state.peerProfiles?.[pkt.fromTag]?.nostrPubHex || "") : "";
      const unwrapped = await ingestBrokenPhonePacket(pkt, senderPub);
      if (unwrapped && unwrapped.type) { unwrapped.id = "unw_" + (pkt.ringId || Date.now()); unwrapped.netId = NET_ID; await handleIncoming(unwrapped); }
      return;
    }
    const isHistCleared = Boolean(Array.isArray(state.dismissedNotifPkts) && state.dismissedNotifPkts.includes(pkt.id));
    let changed = false;
    if (pkt.senderEcdhJwk && pkt.fromTag) { storePeerKey(pkt.fromTag, pkt.senderEcdhJwk); await flushPendingForPeer(pkt.fromTag); }
    if (pkt.type === "key_req" && pkt.toTag === myTag) { await announceSelf(); return; }
    if (pkt.type === "hello" && pkt.tag && normTag(pkt.tag) !== myTag) {
      const hTag = normTag(pkt.tag);
      state.peerProfiles = state.peerProfiles || {};
      state.peerProfiles[hTag] = { ...(state.peerProfiles[hTag] || {}), nickname: pkt.nickname || state.peerProfiles[hTag]?.nickname || hTag, avatarData: pkt.avatarData !== undefined ? pkt.avatarData : (state.peerProfiles[hTag]?.avatarData || ""), coverData: pkt.coverData !== undefined ? pkt.coverData : (state.peerProfiles[hTag]?.coverData || ""), priv: pkt.priv || state.peerProfiles[hTag]?.priv || {}, mutualTags: Array.isArray(pkt.mutualTags) ? pkt.mutualTags.map(normTag).filter(Boolean) : (state.peerProfiles[hTag]?.mutualTags || Array.of()), followingCount: (typeof pkt.followingCount === "number" || pkt.followingCount === null) ? pkt.followingCount : state.peerProfiles[hTag]?.followingCount, followersCount: (typeof pkt.followersCount === "number" || pkt.followersCount === null) ? pkt.followersCount : state.peerProfiles[hTag]?.followersCount };
      if (pkt.pinnedPostId !== undefined) applyPeerPin(hTag, pkt.pinnedPostId);
      storePeerKey(hTag, pkt.ecdhPubJwk);
      await flushPendingForPeer(hTag);
      if (saveLocalState) saveLocalState(state);
      renderApp();
      return;
    }

    if (pkt.type === "dm_e2ee" && pkt.toTag === myTag && pkt.fromTag !== myTag && pkt.enc) {
      try {
        await ensureEcdhKeys(state);
        const peerJwk = pkt.senderEcdhJwk || state.peerEcdhKeys[pkt.fromTag];
        if (!peerJwk) return;
        const inner = await decryptE2eePayload(peerJwk, pkt.enc);
        pkt = { id: pkt.id, type: inner.kind, fromTag: pkt.fromTag, fromName: inner.fromName, toTag: pkt.toTag, text: inner.text, ts: inner.ts, ttlMs: inner.ttlMs || 0, targetPktId: inner.targetPktId, fileMeta: inner.fileMeta || null };
      } catch (_) { return; }
    } else if (pkt.type === "dm" || pkt.type === "dm_delete" || pkt.type === "dm_clear" || pkt.type === "dm_fchunk") { return; }

    const BURN_TTL_MS = 50 * 86400 * 1000;
    state.burnedAccountMap = state.burnedAccountMap || {};
    const senderTag = normTag(pkt.fromTag || pkt.tag || pkt.post?.tag || "");
    if (senderTag && pkt.type !== "account_burn" && state.burnedAccountMap[senderTag] && (Date.now() - state.burnedAccountMap[senderTag] <= BURN_TTL_MS)) {
      return;
    }
    if (pkt.type === "account_burn" && pkt.fromTag) {
      const bTag = normTag(pkt.fromTag);
      if (myTag && bTag === myTag) {
        try { localStorage.clear(); sessionStorage.clear(); if (window.indexedDB?.databases) indexedDB.databases().then(dbs => dbs.forEach(d => d.name && indexedDB.deleteDatabase(d.name))); } catch (_) {}
        state.identity = null; state.onboarded = false; state.showWelcome = true;
        setTimeout(() => location.reload(), 120);
        return;
      }
      const bTs = Number(pkt.ts || Date.now());
      if (Date.now() - bTs <= BURN_TTL_MS) {
        state.burnedAccountMap[bTag] = bTs;
        state.burnedAccounts = Array.from(new Set([...(state.burnedAccounts || Array.of()), bTag]));
      }
      (state.posts || Array.of()).forEach(p => { if ((normTag(p.tag) === bTag || String(p.repostedBy || "").toUpperCase().includes(bTag)) && p.p2pMedia?.mediaHash) { deleteMediaByHash(p.p2pMedia.mediaHash).catch(() => {}); } });
      state.posts = (state.posts || Array.of()).filter(p => normTag(p.tag) !== bTag && !String(p.repostedBy || "").toUpperCase().includes(bTag));
      (state.posts || Array.of()).forEach(tp => {
        if (Array.isArray(tp.commentList)) {
          const prevLen = tp.commentList.length;
          tp.commentList = tp.commentList.filter(c => normTag(c.tag) !== bTag);
          tp.commentList.forEach(c => {
            if (Array.isArray(c.replies)) {
              const rPrev = c.replies.length;
              c.replies = c.replies.filter(r => normTag(r.tag) !== bTag);
              if (c.replies.length !== rPrev) changed = true;
            }
          });
          if (tp.commentList.length !== prevLen) changed = true;
          recalcPostComments(tp);
        }
      });
      state.followingList = (state.followingList || Array.of()).filter(u => normTag(typeof u === "string" ? u : u?.tag) !== bTag);
      state.followersList = (state.followersList || Array.of()).filter(u => normTag(typeof u === "string" ? u : u?.tag) !== bTag);
      if (state.invitedPeers) delete state.invitedPeers[bTag];
      if (state.peerProfiles) delete state.peerProfiles[bTag];
      if (state.peerEcdhKeys) delete state.peerEcdhKeys[bTag];
      if (Array.isArray(state.notifs)) state.notifs = state.notifs.filter(n => normTag(n.tag) !== bTag);
      changed = true;
    } else     if (pkt.type === "post" && pkt.post) {
      const burned = Array.isArray(state.burnedPostIds) && state.burnedPostIds.includes(pkt.post.id);
      if (!burned && !state.posts.some(p => p.id === pkt.post.id)) {
        if (!pkt.post.ts && pkt.ts) pkt.post.ts = pkt.ts;
        state.posts.unshift(pkt.post);
        const mTh = String(pkt.post.id || "").match(/^(p\d+)_(\d+)$/);
        if (mTh) {
          const pref = mTh[1] + "_";
          const siblings = state.posts.filter(x => String(x.id || "").startsWith(pref)).sort((a, b) => Number(String(a.id).slice(pref.length)) - Number(String(b.id).slice(pref.length)));
          if (siblings.length > 1) {
            const firstIdx = state.posts.findIndex(x => String(x.id || "").startsWith(pref));
            state.posts = state.posts.filter(x => !String(x.id || "").startsWith(pref));
            state.posts.splice(Math.max(0, firstIdx), 0, ...siblings);
          }
        }
        if (pkt.post.p2pMedia?.mediaHash && !state.stealthMode) {
          const pTag = normTag(pkt.post.tag);
          if (pTag && getMyMutualTags().includes(pTag)) {
            setTimeout(() => { requestP2pMedia({ ...pkt.post.p2pMedia, authorTag: pTag }); }, 400 + Math.floor(Math.random() * 1200));
          }
        }
        recalcPostComments(pkt.post);
        changed = true;
        if (Array.isArray(state.pendingPostEvents) && state.pendingPostEvents.length) {
          const rest = Array.of(), replay = Array.of();
          for (const ev of state.pendingPostEvents) {
            if (ev && ev.postId === pkt.post.id) replay.push(ev);
            else rest.push(ev);
          }
          state.pendingPostEvents = rest;
          for (const ev of replay) { seen.delete(ev.id); await handleIncoming(ev); }
        }
      }
    } else if (pkt.type === "post_strike" && pkt.postId && pkt.fromTag && normTag(pkt.fromTag) !== myTag) {
      const fromT = normTag(pkt.fromTag);
      const pid = String(pkt.postId);
      state.peerPostStrikeVotes = state.peerPostStrikeVotes || {};
      const voters = Array.isArray(state.peerPostStrikeVotes[pid]) ? state.peerPostStrikeVotes[pid] : Array.of();
      if (!voters.includes(fromT)) {
        voters.push(fromT);
        state.peerPostStrikeVotes[pid] = voters;
        changed = true;
      }
    } else if (pkt.type === "comment_burn" && pkt.fromTag && (pkt.cmtId || pkt.repId)) {
      const targetKey = pkt.repId || pkt.cmtId;
      state.burnedCommentIds = state.burnedCommentIds || Array.of();
      if (targetKey && !state.burnedCommentIds.includes(targetKey)) state.burnedCommentIds.push(targetKey);
      const beforePosts = (state.posts || Array.of()).length;
      state.posts = (state.posts || Array.of()).filter(x => x.repostOfComment !== targetKey);
      if (state.posts.length !== beforePosts) changed = true;
      (state.posts || Array.of()).forEach(tp => {
        if (!pkt.postId || tp.id === pkt.postId || tp.repostOf === pkt.postId) {
          if (!pkt.repId && pkt.cmtId && Array.isArray(tp.commentList)) {
            const bLen = tp.commentList.length;
            tp.commentList = tp.commentList.filter(c => c.id !== pkt.cmtId);
            if (tp.commentList.length !== bLen) { recalcPostComments(tp); changed = true; }
          } else if (pkt.repId && pkt.cmtId && Array.isArray(tp.commentList)) {
            const c = tp.commentList.find(item => item.id === pkt.cmtId);
            if (c && Array.isArray(c.replies)) {
              const rLen = c.replies.length;
              c.replies = c.replies.filter(r => r.id !== pkt.repId);
              if (c.replies.length !== rLen) { recalcPostComments(tp); changed = true; }
            }
          }
        }
      });
    } else if (pkt.type === "post_burn" && pkt.postId && pkt.fromTag) {
      state.burnedPostIds = state.burnedPostIds || Array.of();
      if (!state.burnedPostIds.includes(pkt.postId)) state.burnedPostIds.push(pkt.postId);
      const nextPosts = Array.of();
      for (const item of (state.posts || Array.of())) {
        if (item.id === pkt.postId && item.tag === pkt.fromTag) {
          changed = true;
          continue;
        }
        if (item.repostOf === pkt.postId) {
          if (!item.burnedByAuthor) {
            item.burnedByAuthor = true;
            item.text = "";
            item.articleTitle = "";
            item.media = "";
            changed = true;
          }
          nextPosts.push(item);
        } else {
          nextPosts.push(item);
        }
      }
      state.posts = nextPosts;
    }
    else if (pkt.type === "like" && pkt.postId && pkt.fromTag) {
      const tp = (state.posts || Array.of()).find(p => p.id === pkt.postId || p.repostOf === pkt.postId);
      if (tp) {
        tp.likedBy = Array.isArray(tp.likedBy) ? tp.likedBy : Array.of();
        const had = tp.likedBy.includes(pkt.fromTag);
        if (pkt.liked && !had) { tp.likedBy.push(pkt.fromTag); tp.likes = Math.max(tp.likedBy.length, (tp.likes || 0) + 1); changed = true; }
        else if (!pkt.liked && had) { tp.likedBy = tp.likedBy.filter(x => x !== pkt.fromTag); tp.likes = Math.max(0, (tp.likes || 1) - 1); changed = true; }
        if (pkt.fromTag === myTag && Boolean(tp.liked) !== Boolean(pkt.liked)) { tp.liked = Boolean(pkt.liked); changed = true; }
      }
      if (pkt.fromTag === myTag) { if (changed) { saveLocalState(state); renderApp(); } return; }
      const myMirLkPost = (state.mirageThreadKeys || Array.of()).some(k => k && k.threadId === pkt.postId && Date.now() < Number(k.expiresAt || 0));
      if (!isHistCleared && pkt.liked && (pkt.toTag === myTag || myMirLkPost)) {
        state.notifs = state.notifs || Array.of();
        if (!state.notifs.some(n => n.type === "like" && n.tag === pkt.fromTag && n.postId === pkt.postId)) {
          state.notifs.unshift({ id: Date.now(), pktId: pkt.id, type: "like", from: `${pkt.fromName || "User"} ${pkt.fromTag}`, tag: pkt.fromTag, postId: pkt.postId, actionKey: "likedPost", targetSnippet: String(pkt.snippet || "").slice(0, 60), time: "сейчас", unread: true });
          changed = true;
        }
      }
    } else if (pkt.type === "poll_vote" && pkt.postId) {
      if (ingestPollVote(state, pkt)) changed = true;
} else if (pkt.type === "repost" && pkt.postId && pkt.fromTag) {
      const orig = (state.posts || Array.of()).find(p => p.id === pkt.postId);
      if (orig) {
        orig.repostedByTags = Array.isArray(orig.repostedByTags) ? orig.repostedByTags : Array.of();
        const hadR = orig.repostedByTags.includes(pkt.fromTag);
        if (pkt.reposted && !hadR) { orig.repostedByTags.push(pkt.fromTag); orig.reposts = Math.max(orig.repostedByTags.length, (orig.reposts || 0) + 1); changed = true; }
        else if (!pkt.reposted && hadR) { orig.repostedByTags = orig.repostedByTags.filter(x => x !== pkt.fromTag); orig.reposts = Math.max(0, (orig.reposts || 1) - 1); changed = true; }
        if (pkt.fromTag === myTag && Boolean(orig.reposted) !== Boolean(pkt.reposted)) { orig.reposted = Boolean(pkt.reposted); changed = true; }
      }
      if (pkt.fromTag === myTag) { if (changed) { saveLocalState(state); renderApp(); } return; }
      const rpId = "net_rp_" + pkt.postId + "_" + pkt.fromTag;
      if (pkt.reposted) {
        if (orig && !state.posts.some(x => x.id === rpId)) { state.posts.unshift({ ...orig, id: rpId, repostOf: orig.id, repostedBy: `${pkt.fromName || "User"} ${pkt.fromTag}`, repostTs: pkt.ts || Date.now(), reposted: false, threadRole: "" }); changed = true; }
        if (!isHistCleared && pkt.toTag === myTag) {
          state.notifs = state.notifs || Array.of();
          if (!state.notifs.some(n => n.type === "repost" && n.tag === pkt.fromTag && n.postId === pkt.postId)) {
            state.notifs.unshift({ id: Date.now(), pktId: pkt.id, type: "repost", from: `${pkt.fromName || "User"} ${pkt.fromTag}`, tag: pkt.fromTag, postId: pkt.postId, actionKey: "reposted", targetSnippet: String(pkt.snippet || "").slice(0, 60), time: "сейчас", unread: true });
            changed = true;
          }
        }
      } else { state.posts = (state.posts || Array.of()).filter(x => x.id !== rpId); changed = true; }
    } else if (pkt.type === "comment" && pkt.postId && pkt.comment && pkt.fromTag && (pkt.fromTag === "#\u2022\u2022\u2022\u2022" || pkt.fromTag !== myTag)) {
      const targets = (state.posts || Array.of()).filter(tp => tp.id === pkt.postId || tp.repostOf === pkt.postId);
      if (!targets.length) {
        state.pendingPostEvents = state.pendingPostEvents || Array.of();
        if (!state.pendingPostEvents.some(x => x.id === pkt.id)) state.pendingPostEvents.push(pkt);
      } else {
        targets.forEach(tp => {
          tp.commentList = tp.commentList || Array.of();
          if (!(Array.isArray(state.burnedCommentIds) && state.burnedCommentIds.includes(pkt.comment.id)) && !tp.commentList.some(c => c.id === pkt.comment.id)) {
            const cCopy = JSON.parse(JSON.stringify(pkt.comment)); if (!cCopy.ts && pkt.ts) cCopy.ts = pkt.ts; tp.commentList.push(cCopy);
            recalcPostComments(tp);
            changed = true;
          }
        });
        if (Array.isArray(state.pendingPostEvents) && state.pendingPostEvents.length) {
          const rest = Array.of(), replay = Array.of();
          for (const ev of state.pendingPostEvents) {
            if (ev && ev.type === "subcomment" && ev.cmtId === pkt.comment.id) replay.push(ev);
            else rest.push(ev);
          }
          state.pendingPostEvents = rest;
          for (const ev of replay) { seen.delete(ev.id); await handleIncoming(ev); }
        }
      }
      const nowM = Date.now();
      const myMiragePost = (state.mirageThreadKeys || Array.of()).some(k => k && k.threadId === pkt.postId && nowM < Number(k.expiresAt || 0));
      if (!isHistCleared && (pkt.toTag === myTag || myMiragePost)) {
        state.notifs = state.notifs || Array.of();
        if (!state.notifs.some(n => n.type === "comment" && n.cmtId === pkt.comment.id)) {
          state.notifs.unshift({ id: Date.now(), pktId: pkt.id, cmtId: pkt.comment.id, type: "reply", isMirageThread: Boolean(myMiragePost), from: pkt.comment.isMirage ? "Мираж #••••" : `${pkt.fromName || "User"} ${pkt.fromTag}`, tag: pkt.comment.isMirage ? "#••••" : pkt.fromTag, postId: pkt.postId, actionKey: myMiragePost ? "replyMir" : "replyCmt", replyText: String(pkt.comment.text || "").slice(0, 120), time: "сейчас", unread: true });
          changed = true;
        }
      }
    } else if (pkt.type === "subcomment" && pkt.postId && pkt.cmtId && pkt.reply && pkt.fromTag && (pkt.fromTag === "#\u2022\u2022\u2022\u2022" || pkt.fromTag !== myTag)) {
      const touchedArrays = new Set();
      (state.posts || Array.of()).forEach(tp => {
        if (tp.id === pkt.postId || tp.repostOf === pkt.postId) {
          const c = (tp.commentList || Array.of()).find(x => x.id === pkt.cmtId) || ((tp.commentList || Array.of()).length === 1 ? tp.commentList[0] : null);
          if (c) {
            c.replies = c.replies || Array.of();
            if (touchedArrays.has(c.replies)) return;
            touchedArrays.add(c.replies);
            const dup = c.replies.some(r => r.id === pkt.reply.id || (r.author === pkt.reply.author && r.text === pkt.reply.text && Math.abs(Number(r.ts || 0) - Number(pkt.reply.ts || 0)) < 10000));
            if (!dup) {
              const rCopy = JSON.parse(JSON.stringify(pkt.reply)); if (!rCopy.ts && pkt.ts) rCopy.ts = pkt.ts; c.replies.push(rCopy);
              recalcPostComments(tp);
              changed = true;
            }
          } else {
            state.pendingPostEvents = state.pendingPostEvents || Array.of();
            if (!state.pendingPostEvents.some(x => x.id === pkt.id)) state.pendingPostEvents.push(pkt);
          }
        }
      });
      if (!(state.posts || Array.of()).some(tp => tp.id === pkt.postId || tp.repostOf === pkt.postId)) {
        state.pendingPostEvents = state.pendingPostEvents || Array.of();
        if (!state.pendingPostEvents.some(x => x.id === pkt.id)) state.pendingPostEvents.push(pkt);
      }
      const nowS = Date.now();
      const myMirageSub = (state.mirageThreadKeys || Array.of()).some(k => k && (k.threadId === pkt.cmtId || k.threadId === pkt.postId) && nowS < Number(k.expiresAt || 0));
      if (!isHistCleared && (pkt.toTag === myTag || myMirageSub)) {
        state.notifs = state.notifs || Array.of();
        if (!state.notifs.some(n => n.type === "comment" && n.cmtId === pkt.reply.id)) {
          state.notifs.unshift({ id: Date.now(), pktId: pkt.id, cmtId: pkt.reply.id, type: "reply", isMirageThread: Boolean(myMirageSub), from: pkt.reply.isMirage ? "\u041c\u0438\u0440\u0430\u0436 #\u2022\u2022\u2022\u2022" : `${pkt.fromName || "User"} ${pkt.fromTag}`, tag: pkt.reply.isMirage ? "#\u2022\u2022\u2022\u2022" : pkt.fromTag, postId: pkt.postId, actionKey: myMirageSub ? "replyMir" : "replyCmt", replyText: String(pkt.reply.text || "").slice(0, 120), time: "сейчас", unread: true });
          changed = true;
        }
      }
    }
    else if (pkt.type === "cmt_like" && pkt.postId && pkt.cmtId && pkt.fromTag && pkt.fromTag !== myTag) {
      (state.posts || Array.of()).forEach(tp => {
        if (tp.id === pkt.postId || tp.repostOf === pkt.postId) {
          const c = (tp.commentList || Array.of()).find(x => x.id === pkt.cmtId) || ((tp.commentList || Array.of()).length === 1 ? tp.commentList[0] : null);
          if (c) { c.likes = Math.max(0, (c.likes || 0) + (pkt.liked ? 1 : -1)); changed = true; }
        }
      });
      const myMirCmtLk = (state.mirageThreadKeys || Array.of()).some(k => k && k.threadId === pkt.cmtId && Date.now() < Number(k.expiresAt || 0));
      if (!isHistCleared && pkt.liked && (pkt.toTag === myTag || myMirCmtLk)) {
        state.notifs = state.notifs || Array.of();
        if (!state.notifs.some(n => n.type === "like" && n.tag === pkt.fromTag && n.cmtId === pkt.cmtId)) {
          state.notifs.unshift({ id: Date.now(), pktId: pkt.id, cmtId: pkt.cmtId, type: "like", from: `${pkt.fromName || "User"} ${pkt.fromTag}`, tag: pkt.fromTag, postId: pkt.postId, actionKey: "likedCmt", targetSnippet: String(pkt.snippet || "").slice(0, 60), time: "сейчас", unread: true });
          changed = true;
        }
      }
    } else if (pkt.type === "rep_like" && pkt.postId && pkt.cmtId && pkt.repId && pkt.fromTag && pkt.fromTag !== myTag) {
      (state.posts || Array.of()).forEach(tp => {
        if (tp.id === pkt.postId || tp.repostOf === pkt.postId) {
          const r = (tp.commentList || Array.of()).find(x => x.id === pkt.cmtId)?.replies?.find(y => y.id === pkt.repId);
          if (r) { r.likes = Math.max(0, (r.likes || 0) + (pkt.liked ? 1 : -1)); changed = true; }
        }
      });
      const myMirRepLk = (state.mirageThreadKeys || Array.of()).some(k => k && (k.threadId === pkt.repId || k.threadId === pkt.cmtId) && Date.now() < Number(k.expiresAt || 0));
      if (!isHistCleared && pkt.liked && (pkt.toTag === myTag || myMirRepLk)) {
        state.notifs = state.notifs || Array.of();
        if (!state.notifs.some(n => n.type === "like" && n.tag === pkt.fromTag && n.repId === pkt.repId)) {
          state.notifs.unshift({ id: Date.now(), pktId: pkt.id, repId: pkt.repId, type: "like", from: `${pkt.fromName || "User"} ${pkt.fromTag}`, tag: pkt.fromTag, postId: pkt.postId, actionKey: "likedCmt", targetSnippet: String(pkt.snippet || "").slice(0, 60), time: "сейчас", unread: true });
          changed = true;
        }
      }
    } else if ((pkt.type === "cmt_repost" || pkt.type === "rep_repost") && pkt.postId && pkt.cmtId && pkt.fromTag && pkt.fromTag !== myTag) {
      const targetKey = pkt.repId || pkt.cmtId;
      (state.posts || Array.of()).forEach(tp => {
        if (tp.id === pkt.postId || tp.repostOf === pkt.postId) {
          const c = (tp.commentList || Array.of()).find(x => x.id === pkt.cmtId) || ((tp.commentList || Array.of()).length === 1 ? tp.commentList[0] : null);
          const item = pkt.repId ? c?.replies?.find(y => y.id === pkt.repId) : c;
          if (item) { item.reposts = Math.max(0, (item.reposts || 0) + (pkt.reposted ? 1 : -1)); changed = true; }
        }
      });
      const netRpId = "net_crp_" + targetKey + "_" + pkt.fromTag;
      if (pkt.reposted) {
        if (!state.posts.some(x => x.id === netRpId)) {
          state.posts.unshift({ id: netRpId, repostOfComment: targetKey, repostedBy: `${pkt.fromName || "User"} ${pkt.fromTag}`, isMirage: Boolean(pkt.isMirage), author: pkt.authorName || "User", tag: pkt.authorTag || "#C0DE", bg: "#334155", verified: false, org: "", time: "now", text: pkt.text || "", articleTitle: "", likes: 0, reposts: 1, comments: 0, views: 1, liked: false, reposted: false, bm: false, wallets: pkt.wallets || {} });
          changed = true;
        }
        const myMirCmtRp = (state.mirageThreadKeys || Array.of()).some(k => k && (k.threadId === targetKey || k.threadId === pkt.cmtId) && Date.now() < Number(k.expiresAt || 0));
        if (!isHistCleared && (pkt.toTag === myTag || myMirCmtRp)) {
          state.notifs = state.notifs || Array.of();
          if (!state.notifs.some(n => n.type === "repost" && n.tag === pkt.fromTag && n.cmtKey === targetKey)) {
            state.notifs.unshift({ id: Date.now(), pktId: pkt.id, cmtKey: targetKey, type: "repost", from: `${pkt.fromName || "User"} ${pkt.fromTag}`, tag: pkt.fromTag, postId: pkt.postId, actionKey: "reposted", targetSnippet: String(pkt.text || "").slice(0, 60), time: "сейчас", unread: true });
            changed = true;
          }
        }
      } else {
        const before = (state.posts || Array.of()).length;
        state.posts = (state.posts || Array.of()).filter(x => x.id !== netRpId);
        if (state.posts.length !== before) changed = true;
      }
    }
    else if (pkt.type === "profile" && pkt.tag && normTag(pkt.tag) !== myTag) {
      const pTag = normTag(pkt.tag);
      state.peerProfiles = state.peerProfiles || {};
      state.peerProfiles[pTag] = { ...(state.peerProfiles[pTag] || {}), nickname: pkt.nickname || state.peerProfiles[pTag]?.nickname || pTag, avatarData: pkt.avatarData !== undefined ? pkt.avatarData : (state.peerProfiles[pTag]?.avatarData || ""), coverData: pkt.coverData !== undefined ? pkt.coverData : (state.peerProfiles[pTag]?.coverData || ""), priv: pkt.priv !== undefined ? pkt.priv : (state.peerProfiles[pTag]?.priv || {}), mutualTags: Array.isArray(pkt.mutualTags) ? pkt.mutualTags.map(normTag).filter(Boolean) : (state.peerProfiles[pTag]?.mutualTags || Array.of()) };
      changed = true;
      state.posts.forEach(p => { if (normTag(p.tag) === pTag && !p.isMirage && pkt.nickname) { p.author = pkt.nickname; changed = true; } });
      (state.followingList || []).forEach(u => { if (u.tag === pkt.tag) { u.name = pkt.nickname; changed = true; } });
      (state.followersList || []).forEach(u => { if (u.tag === pkt.tag) { u.name = pkt.nickname; changed = true; } });
      if (state.invitedPeers && state.invitedPeers[pkt.tag]) { state.invitedPeers[pkt.tag].nickname = pkt.nickname; changed = true; }
      (state.msgs || []).forEach(m => {
        if (m.tag === pkt.tag || (m.from || "").includes(pkt.tag)) {
          const oldKey = m.from, newKey = `${pkt.nickname} ${pkt.tag}`;
          m.from = newKey;
          if (state.dmThreads && oldKey !== newKey && state.dmThreads[oldKey]) { state.dmThreads[newKey] = [...(state.dmThreads[newKey] || []), ...state.dmThreads[oldKey]]; delete state.dmThreads[oldKey]; if (state.activeDmPeer === oldKey) state.activeDmPeer = newKey; }
          changed = true;
        }
      });
    } else if (pkt.type === "follow" && pkt.toTag && pkt.fromTag && normTag(pkt.toTag) !== myTag) {
      const tTo = normTag(pkt.toTag);
      state.peerProfiles = state.peerProfiles || {};
      if (typeof state.peerProfiles[tTo]?.followersCount === "number") { state.peerProfiles[tTo].followersCount += 1; changed = true; }
    } else if (pkt.type === "sync_comments_req" && Array.isArray(pkt.postIds) && pkt.fromTag && normTag(pkt.fromTag) !== myTag) {
      const reqTag = normTag(pkt.fromTag);
      const updates = [];
      for (const pid of pkt.postIds.slice(0, 15)) {
        const tp = (state.posts || []).find(x => String(x.id) === String(pid) && !x.repostOf);
        if (tp && Array.isArray(tp.commentList) && tp.commentList.length) {
          updates.push({ postId: tp.id, commentList: tp.commentList });
        }
      }
      if (updates.length) {
        setTimeout(() => { sendSignedRaw({ id: "scres_" + reqTag + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), type: "sync_comments_res", fromTag: state.identity.tag, toTag: reqTag, updates }); }, 100 + Math.floor(Math.random() * 400));
      }
    } else if (pkt.type === "sync_comments_res" && pkt.toTag === myTag && Array.isArray(pkt.updates)) {
      const burned = new Set(Array.isArray(state.burnedCommentIds) ? state.burnedCommentIds : []);
      for (const u of pkt.updates) {
        if (!u || !u.postId || !Array.isArray(u.commentList)) continue;
        (state.posts || []).forEach(tp => {
          if (String(tp.id) === String(u.postId) || String(tp.repostOf) === String(u.postId)) {
            tp.commentList = tp.commentList || [];
            let postDirty = false;
            for (const incC of u.commentList) {
              if (!incC || !incC.id || burned.has(incC.id)) continue;
              let locC = tp.commentList.find(c => c.id === incC.id);
              if (!locC) {
                tp.commentList.push(JSON.parse(JSON.stringify(incC)));
                postDirty = true;
              } else if (Array.isArray(incC.replies) && incC.replies.length) {
                locC.replies = locC.replies || [];
                for (const incR of incC.replies) {
                  if (!incR || !incR.id || burned.has(incR.id)) continue;
                  if (!locC.replies.some(r => r.id === incR.id)) {
                    locC.replies.push(JSON.parse(JSON.stringify(incR)));
                    postDirty = true;
                  }
                }
              }
            }
            if (postDirty) { recalcPostComments(tp); changed = true; }
          }
        });
      }
    } else if (pkt.type === "unfollow" && pkt.toTag && pkt.fromTag && normTag(pkt.toTag) !== myTag) {
      const tTo = normTag(pkt.toTag);
      if (typeof state.peerProfiles?.[tTo]?.followersCount === "number" && state.peerProfiles[tTo].followersCount > 0) { state.peerProfiles[tTo].followersCount -= 1; changed = true; }
    } else if (pkt.type === "follow" && pkt.toTag === myTag && pkt.fromTag && pkt.fromTag !== myTag) {
      state.followersList = state.followersList || [];
      if (!state.followersList.some(u => (typeof u === "string" ? u : u.tag) === pkt.fromTag)) {
        state.followersList.unshift({ name: pkt.fromName || pkt.fromTag, tag: pkt.fromTag, bg: "#EA3800", verified: false, circle: "Читатели" });
        changed = true;
      }
      state.invitedPeers = state.invitedPeers || {};
      state.invitedPeers[pkt.fromTag] = { ...(state.invitedPeers[pkt.fromTag] || {}), nickname: pkt.fromName || pkt.fromTag, tag: pkt.fromTag, bg: "#EA3800", verified: false };
      if (!isHistCleared) {
        state.notifs = state.notifs || [];
        if (!state.notifs.some(n => n.type === "follow" && n.tag === pkt.fromTag)) {
          state.notifs.unshift({ id: Date.now(), pktId: pkt.id, type: "follow", from: `${pkt.fromName || "User"} ${pkt.fromTag}`, tag: pkt.fromTag, text: "подписался на ваш профиль", time: "сейчас", unread: true });
          changed = true;
        }
      }
    } else if (pkt.type === "view" && pkt.postId && pkt.fromTag && normTag(pkt.fromTag) !== myTag) {
      const vTag = normTag(pkt.fromTag), pid = String(pkt.postId);
      const targets = (state.posts || []).filter(x => String(x.id) === pid || String(x.repostOf) === pid);
      if (targets.length) {
        const orig = targets.find(x => String(x.id) === pid) || targets[0];
        orig._viewedTags = Array.isArray(orig._viewedTags) ? orig._viewedTags : [];
        if (!orig._viewedTags.includes(vTag)) {
          orig._viewedTags.push(vTag);
          orig.views = Math.max((orig.views || 0) + 1, orig._viewedTags.length);
          targets.forEach(tItem => { tItem.views = orig.views; });
          changed = true;
        }
      }
    } else if (pkt.type === "media_chunk_req" && pkt.mediaHash && Array.isArray(pkt.indices) && normTag(pkt.fromTag) !== myTag) {
      const h = String(pkt.mediaHash), reqTag = normTag(pkt.fromTag), aTag = normTag(pkt.targetTag);
      const authorPriv = aTag === myTag ? (state.priv || {}) : (state.peerProfiles?.[aTag]?.priv || {});
      const mutual = aTag === myTag ? getMyMutualTags() : (state.peerProfiles?.[aTag]?.mutualTags || []);
      const inCircle = mutual.includes(reqTag);
      const allowed = !(authorPriv.hideGlobal && !inCircle) && !((authorPriv.hideBelowTrust2 || authorPriv.hideInFollowers) && !inCircle);
      if (allowed) {
        (async () => {
          const idxs = pkt.indices.slice(0, 12);
          for (let k = 0; k < idxs.length; k++) {
            const idx = Number(idxs[k]);
            const buf = await getChunk(h, idx);
            if (!buf) continue;
            const bytes = new Uint8Array(buf);
            let bin = "";
            for (let j = 0; j < bytes.length; j += 8192) bin += String.fromCharCode(...bytes.subarray(j, j + 8192));
            await new Promise((r) => setTimeout(r, (aTag === myTag ? 30 : 180) + k * 45));
            sendSignedRaw({ id: "mres_" + h.slice(0, 10) + "_" + idx + "_" + reqTag.replace("#", ""), type: "media_chunk_res", fromTag: state.identity.tag, toTag: reqTag, mediaHash: h, index: idx, b64: btoa(bin) });
          }
        })();
      }
    } else if (pkt.type === "media_chunk_res" && pkt.toTag === myTag && pkt.mediaHash && typeof pkt.b64 === "string") {
      const h = String(pkt.mediaHash), idx = Number(pkt.index);
      (async () => {
        try {
          const bin = atob(pkt.b64);
          const bytes = new Uint8Array(bin.length);
          for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
          const ok = await putVerifiedChunk(h, idx, bytes.buffer);
          if (!ok) return;
          const postObj = (state.posts || []).find((x) => x.p2pMedia?.mediaHash === h);
          const total = Number(postObj?.p2pMedia?.totalChunks || 1);
          const missing = await getMissingChunkIndices(h, total);
          const pct = Math.round(((total - missing.length) / total) * 100);
          const cb = mediaProgressCbs.get(h);
          if (!missing.length) {
            const url = await assembleMediaUrl(h, postObj?.p2pMedia?.mime || "");
            if (cb) cb(100, url);
            renderApp();
          } else {
            if (cb) cb(pct, null);
            const now = Date.now();
            if (now - (activeMediaReqs.get(h) || 0) >= 2500) {
              activeMediaReqs.set(h, now);
              sendSignedRaw({ id: "mreq_" + h.slice(0, 12) + "_" + now, type: "media_chunk_req", fromTag: state.identity.tag, targetTag: postObj?.tag || "", mediaHash: h, indices: missing.slice(0, 12) });
            }
          }
        } catch (_) {}
      })();
    } else if (pkt.type === "pin_post" && pkt.fromTag && normTag(pkt.fromTag) !== myTag) {
      applyPeerPin(pkt.fromTag, pkt.pinned ? String(pkt.postId || "") : "");
      changed = true;
    } else if (pkt.type === "sync_posts_req" && pkt.targetTag && pkt.fromTag && normTag(pkt.fromTag) !== myTag) {
      const tTag = normTag(pkt.targetTag), reqTag = normTag(pkt.fromTag);
      const isAuthor = tTag === myTag;
      const authorPriv = isAuthor ? (state.priv || {}) : (state.peerProfiles?.[tTag]?.priv || {});
      const mutual = isAuthor ? getMyMutualTags() : (state.peerProfiles?.[tTag]?.mutualTags || []);
      const inCircle = mutual.includes(reqTag) || (isAuthor && [...(state.followingList || []), ...(state.followersList || [])].some(u => normTag(typeof u === "string" ? u : u?.tag) === reqTag));
      const allowed = !(authorPriv.hideGlobal && !inCircle) && !((authorPriv.hideBelowTrust2 || authorPriv.hideInFollowers) && !inCircle);
      if (allowed) {
        const known = new Set(Array.isArray(pkt.knownIds) ? pkt.knownIds.map(String) : []);
        const candidates = (state.posts || []).filter(x => normTag(x.tag) === tTag && !x.repostOf && !x.isMirage && !known.has(String(x.id)));
        candidates.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
        const pack = candidates.slice(0, 15).map(x => ({ id: x.id, tag: x.tag, author: x.author, bg: x.bg, verified: !!x.verified, org: x.org || "", text: x.text || "", articleTitle: x.articleTitle || "", media: x.media || "", ts: x.ts || Number(x.ts || Date.now()), time: x.time || "", pinned: !!x.pinned }));
        const pinId = isAuthor ? ((state.posts || []).find(x => normTag(x.tag) === myTag && !x.repostOf && x.pinned)?.id || "") : (state.peerProfiles?.[tTag]?.pinnedPostId || "");
        if (pack.length || pinId) {
          setTimeout(() => { sendSignedRaw({ id: "spres_" + reqTag + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), type: "sync_posts_res", fromTag: state.identity.tag, toTag: reqTag, targetTag: tTag, pinnedPostId: pinId, posts: pack }); }, isAuthor ? 50 : (150 + Math.floor(Math.random() * 500)));
        }
      }
    } else if (pkt.type === "sync_posts_res" && pkt.toTag === myTag && pkt.targetTag) {
      const tTag = normTag(pkt.targetTag);
      if (tTag && tTag !== myTag && !state.mutedBook?.[tTag] && !state.strikeBook?.[tTag]) {
        const exist = new Set((state.posts || []).map(x => String(x.id)));
        for (const item of (Array.isArray(pkt.posts) ? pkt.posts : [])) {
          if (!item || !item.id || normTag(item.tag) !== tTag || exist.has(String(item.id))) continue;
          exist.add(String(item.id));
          state.posts.push({ ...item, likes: item.likes || 0, reposts: item.reposts || 0, comments: item.comments || 0, commentList: item.commentList || [] });
          changed = true;
        }
        if (pkt.pinnedPostId !== undefined) { applyPeerPin(tTag, pkt.pinnedPostId); changed = true; }
      }
    } else if (pkt.type === "unfollow" && pkt.toTag === myTag && pkt.fromTag && pkt.fromTag !== myTag) {
      const before = (state.followersList || []).length;
      state.followersList = (state.followersList || []).filter(u => (typeof u === "string" ? u : u.tag) !== pkt.fromTag);
      if (state.followersList.length !== before) changed = true;
    } else if (((pkt.type === "rtc_offer" || pkt.type === "rtc_answer") && pkt.code || pkt.type === "rtc_reject") && pkt.toTag === myTag && pkt.fromTag) {
      if (window.__phxOnRtcSignal) window.__phxOnRtcSignal(pkt);
    } else if (pkt.type === "dm_file_ack" && pkt.toTag === myTag && pkt.fileId) { Object.values(state.dmThreads || {}).forEach(arr => { if (Array.isArray(arr)) arr.forEach(m => { if (m && m.pktId === pkt.fileId && m.fileProgress) { m.fileProgress.acked = true; changed = true; } }); }); } else if (pkt.type === "dm_fchunk" && pkt.toTag === myTag && pkt.fromTag !== myTag && pkt.fileMeta) {
          if (window.__phxIngestDmChunk) window.__phxIngestDmChunk(pkt, true);
        } else if (pkt.type === "dm" && pkt.toTag === myTag && pkt.fromTag !== myTag) {
      state.msgs = state.msgs || [];
      const ex = state.msgs.find(x => x.tag === pkt.fromTag || (x.from || "").includes(pkt.fromTag));
      const threadKey = ex ? ex.from : `${pkt.fromName || "User"} ${pkt.fromTag}`;
      state.dmThreads = state.dmThreads || {};
      state.dmThreads[threadKey] = state.dmThreads[threadKey] || [];
      if (state.dmThreads[threadKey].some(m => m.pktId === pkt.id)) return;
      state.dmThreads[threadKey].push({ pktId: pkt.id, mine: false, text: pkt.text, ts: pkt.ts || Date.now(), ttlMs: Number(pkt.ttlMs || 0), time: "сейчас", e2ee: true });
      if (ex) { ex.tag = pkt.fromTag; ex.text = pkt.text; ex.time = "сейчас"; ex.unread = state.activeDmPeer !== threadKey || state.view !== "messages"; }
      else state.msgs.unshift({ id: pkt.id, from: threadKey, tag: pkt.fromTag, bg: "#EA3800", text: pkt.text, time: "сейчас", unread: true });
      playIncomingSound(state);
      changed = true;
    } else if (pkt.type === "dm_delete" && pkt.toTag === myTag && pkt.targetPktId) {
      Object.entries(state.dmThreads || {}).forEach(([k, arr]) => {
        if (Array.isArray(arr)) {
          arr.forEach((m, i) => { if (m.pktId === pkt.targetPktId) { arr[i] = { ...m, deleted: true, text: "—", file: null }; changed = true; } });
          if (changed) { const last = arr[arr.length - 1], ex = (state.msgs || []).find(x => x.from === k); if (ex) ex.text = last ? (last.deleted ? "—" : (last.text || "")) : "—"; }
        }
      });
    } else if (pkt.type === "dm_clear" && pkt.toTag === myTag && pkt.fromTag) {
      Object.entries(state.dmThreads || {}).forEach(([k]) => {
        if (k.includes(pkt.fromTag)) { state.dmThreads[k] = [{ deleted: true, mine: false, text: "—", time: "сейчас" }]; const ex = (state.msgs || []).find(x => x.from === k || x.tag === pkt.fromTag); if (ex) { ex.text = "—"; ex.unread = false; } changed = true; }
      });
    }
    if (changed) { if (typeof saveLocalState === "function") saveLocalState(state); renderApp(); }
  };

    const dmFileBuffers = new Map();
  window.__phxIngestDmChunk = (pkt, viaRelay = false) => {
    try {
      const fm = pkt.fileMeta || {};
      const fid = String(fm.fileId || pkt.fileId || "");
      const total = Math.max(1, Number(fm.total || 1));
      const idx = Number(fm.index || 0);
      if (!fid || idx < 0 || idx >= total || typeof fm.b64 !== "string") return;
      let entry = dmFileBuffers.get(fid);
      if (!entry) { entry = { parts: new Array(total), got: 0, meta: fm, fromTag: pkt.fromTag, fromName: pkt.fromName || "User", ts: pkt.ts || Date.now(), ttlMs: Number(pkt.ttlMs || 0) }; dmFileBuffers.set(fid, entry); }
      if (!entry.parts[idx]) { entry.parts[idx] = fm.b64; entry.got += 1; }
      state.msgs = state.msgs || [];
      const ex = state.msgs.find(x => x.tag === entry.fromTag || (x.from || "").includes(entry.fromTag));
      const threadKey = ex ? ex.from : `${entry.fromName} ${entry.fromTag}`;
      state.dmThreads = state.dmThreads || {};
      state.dmThreads[threadKey] = state.dmThreads[threadKey] || [];
      const summary = fm.caption || `[${fm.name || "file"}]`;
      if (entry.got < total) {
        let msg = state.dmThreads[threadKey].find(m => m.pktId === fid);
        if (!msg) {
          msg = { pktId: fid, mine: false, text: fm.caption || "", file: null, fileProgress: { got: entry.got, total, name: fm.name || "file", size: Number(fm.size || 0) }, ts: entry.ts, ttlMs: entry.ttlMs, time: "сейчас", e2ee: viaRelay };
          state.dmThreads[threadKey].push(msg);
          if (ex) { ex.tag = entry.fromTag; ex.text = summary; ex.time = "сейчас"; ex.unread = state.activeDmPeer !== threadKey || state.view !== "messages"; }
          else state.msgs.unshift({ id: fid, from: threadKey, tag: entry.fromTag, bg: "#EA3800", text: summary, time: "сейчас", unread: true });
        } else if (msg.fileProgress) { msg.fileProgress.got = entry.got; }
        renderApp(); return;
      }
      dmFileBuffers.delete(fid);
      const byteArrays = entry.parts.map(b64 => { const bin = atob(b64); const u8 = new Uint8Array(bin.length); for (let j = 0; j < bin.length; j++) u8[j] = bin.charCodeAt(j); return u8; });
      const blob = new Blob(byteArrays, { type: fm.mime || "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const fileObj = { name: fm.name || "file", size: Number(fm.size || blob.size), type: fm.mime || "application/octet-stream", data: url };
      let msg = state.dmThreads[threadKey].find(m => m.pktId === fid);
      if (msg) { msg.file = fileObj; msg.fileProgress = null; }
      else {
        state.dmThreads[threadKey].push({ pktId: fid, mine: false, text: fm.caption || "", file: fileObj, ts: entry.ts, ttlMs: entry.ttlMs, time: "сейчас", e2ee: viaRelay });
        if (ex) { ex.tag = entry.fromTag; ex.text = summary; ex.time = "сейчас"; ex.unread = state.activeDmPeer !== threadKey || state.view !== "messages"; }
        else state.msgs.unshift({ id: fid, from: threadKey, tag: entry.fromTag, bg: "#EA3800", text: summary, time: "сейчас", unread: true });
        playIncomingSound(state);
      }
      if (typeof saveLocalState === "function") saveLocalState(state);
      renderApp();
      if (viaRelay) sendSignedRaw({ id: "ack_" + fid + "_" + Date.now(), type: "dm_file_ack", fromTag: normTag(state.identity?.tag || ""), toTag: entry.fromTag, fileId: fid }).catch(() => {});
    } catch (_) {}
  };
  let bgStep = 0, hiddenSince = 0, reconnTimer = null, sleepTimer = null, pingTimer = null, pongTimer = null;
  const BG_DELAYS = Array.of(30000, 120000, 600000);
  const clearTimers = () => {
    if (reconnTimer) { clearTimeout(reconnTimer); reconnTimer = null; }
    if (sleepTimer) { clearTimeout(sleepTimer); sleepTimer = null; }
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (pongTimer) { clearTimeout(pongTimer); pongTimer = null; }
  };
  const startHeartbeat = () => {
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = setInterval(() => {
      if (document.hidden || !ws || ws.readyState !== WebSocket.OPEN) return;
      try { ws.send('{"type":"ping"}'); } catch (_) {}
      if (pongTimer) clearTimeout(pongTimer);
      pongTimer = setTimeout(() => { if (!document.hidden && ws) { try { ws.close(); } catch (_) {} } }, 9000);
    }, 25000);
  };
  const updateRelayBadge = () => {
    const el = document.getElementById("phxRelayBadge");
    if (!el || state.netSync === false) return;
    const on = Boolean(ws && ws.readyState === WebSocket.OPEN);
    el.style.color = on ? "#22C55E" : "var(--amber)";
    el.textContent = on ? "● WSS / P2P" : "● Sync...";
  };
  let lastSubJson = "";
  const syncSub = (force = false) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const tagSet = new Set();
    for (const u of (state.followingList || Array.of())) { const t = typeof u === "string" ? u : u?.tag; if (t) tagSet.add(t); }
    for (const u of (state.followersList || Array.of())) { const t = typeof u === "string" ? u : u?.tag; if (t) tagSet.add(t); }
    if (state.view === "profile" && state.viewUserTag) tagSet.add(state.viewUserTag);
    const payload = {
      type: "sub",
      myTag: String(state.identity?.tag || ""),
      tags: Array.from(tagSet),
      postId: String(state.openCmt || state.focusPostId || ""),
      live: state.feedTab !== "following"
    };
    const raw = JSON.stringify(payload);
    if (!force && raw === lastSubJson) return;
    lastSubJson = raw;
    try { ws.send(raw); } catch (_) {}
  };

  const connect = () => {
    clearTimers();
    if (document.hidden && hiddenSince && (Date.now() - hiddenSince >= 900000)) return;
    try {
      const targetUrl = resolveRelayUrl();
      ws = new WebSocket(targetUrl);
      const requestCommentsSync = () => {
        try {
          if (!state.identity?.tag) return;
          const ids = (state.posts || []).filter(x => x && !x.repostOf && !x.repostOfComment).slice(0, 15).map(x => x.id);
          if (ids.length) sendSignedRaw({ id: "screq_" + state.identity.tag + "_" + Date.now(), type: "sync_comments_req", fromTag: state.identity.tag, postIds: ids });
        } catch (_) {}
      };
      ws.onopen = () => { bgStep = 0; lastSubJson = ''; startHeartbeat(); flushOutbox(); announceSelf(); syncSub(true); updateRelayBadge(); setTimeout(requestCommentsSync, 400); };
      ws.onmessage = (ev) => { if (pongTimer) { clearTimeout(pongTimer); pongTimer = null; } try { const d = JSON.parse(ev.data); if (d && d.type === 'pong') return; handleIncoming(d); } catch (_) {} };
      ws.onclose = () => {
        updateRelayBadge();
        if (document.hidden && hiddenSince && (Date.now() - hiddenSince >= 900000)) return;
        const delay = document.hidden ? BG_DELAYS[Math.min(bgStep++, BG_DELAYS.length - 1)] : 3000;
        reconnTimer = setTimeout(connect, delay);
      };
      ws.onerror = () => {};
    } catch (_) {}
  };
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        hiddenSince = Date.now();
        bgStep = 0;
        sleepTimer = setTimeout(() => { if (document.hidden && ws) { try { ws.close(); } catch (_) {} } }, 900000);
      } else {
        hiddenSince = 0;
        bgStep = 0;
        clearTimers();
        if (!ws || ws.readyState !== WebSocket.OPEN) { if (ws) { try { ws.close(); } catch (_) {} } connect(); } else { startHeartbeat(); try { ws.send('{"type":"ping"}'); } catch (_) {} const ids = (state.posts || []).filter(x => x && !x.repostOf && !x.repostOfComment).slice(0, 15).map(x => x.id); if (ids.length && state.identity?.tag) sendSignedRaw({ id: "screq_" + state.identity.tag + "_" + Date.now(), type: "sync_comments_req", fromTag: state.identity.tag, postIds: ids }); }
      }
    });
  }

  ensureEcdhKeys(state).then(connect, connect);
  window.__phxRelayBridge = { sendPacket, announceSelf, syncSub, requestMissingAvatars, requestPeerPosts, requestP2pMedia, isConnected: () => Boolean(ws && ws.readyState === WebSocket.OPEN), setRelayUrl: (u) => { if (/^wss?:\/\//i.test(u)) { localStorage.setItem("phx_relay_url", u); if (ws) ws.close(); } } };
  return window.__phxRelayBridge;
}
