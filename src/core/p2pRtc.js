const peers = new Map();
function getRtcCfg() {
  try {
    const raw = (typeof window !== "undefined" && window.__phxRelayBridge?.getUrl?.()) || localStorage.getItem("phx_relay_url_v1") || "wss://phoenix-alpha.duckdns.org/ws";
    const host = new URL(raw).hostname || "phoenix-alpha.duckdns.org";
    return { iceServers: [{ urls: "stun:" + host + ":3478" }] };
  } catch (_) {
    return { iceServers: [{ urls: "stun:phoenix-alpha.duckdns.org:3478" }] };
  }
}

function waitIce(pc) {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === "complete") return resolve();
    const t = setTimeout(() => resolve(), 2200);
    pc.onicegatheringstatechange = () => {
      if (pc.iceGatheringState === "complete") { clearTimeout(t); resolve(); }
    };
  });
}

export function isPeerConnected(peerId) {
  const entry = peers.get(peerId);
  return Boolean(entry && entry.dc && entry.dc.readyState === "open");
}

export function isPeerConnecting(peerId) {
  const entry = peers.get(peerId);
  return Boolean(entry && entry.pc && (entry.pc.connectionState === "connecting" || entry.pc.signalingState === "have-local-offer"));
}

export async function createP2POffer(peerId, onMessage, onState) {
  const old = peers.get(peerId);
  if (old && old.pc) { try { old.pc.close(); } catch {} }
  const pc = new RTCPeerConnection(getRtcCfg());
  const dc = pc.createDataChannel("phoenix-p2p", { ordered: true });
  dc.onopen = () => onState && onState(true);
  dc.onclose = () => onState && onState(false);
  dc.onmessage = (ev) => { try { onMessage && onMessage(JSON.parse(ev.data)); } catch {} };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "failed" || pc.connectionState === "closed") onState && onState(false);
  };
  peers.set(peerId, { pc, dc });
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await waitIce(pc);
  return btoa(unescape(encodeURIComponent(JSON.stringify(pc.localDescription))));
}

export async function acceptP2PCode(peerId, codeStr, onMessage, onState) {
  const desc = JSON.parse(decodeURIComponent(escape(atob(codeStr.trim()))));
  let entry = peers.get(peerId);
  if (desc.type === "answer" && entry && entry.pc) {
    if (entry.pc.signalingState === "have-local-offer") {
      await entry.pc.setRemoteDescription(desc);
    }
    return "";
  }
  if (entry && entry.pc) { try { entry.pc.close(); } catch {} }
  const pc = new RTCPeerConnection(getRtcCfg());
  pc.ondatachannel = (ev) => {
    const dc = ev.channel;
    dc.onopen = () => onState && onState(true);
    dc.onclose = () => onState && onState(false);
    dc.onmessage = (m) => { try { onMessage && onMessage(JSON.parse(m.data)); } catch {} };
    peers.set(peerId, { pc, dc });
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "failed" || pc.connectionState === "closed") onState && onState(false);
  };
  peers.set(peerId, { pc, dc: null });
  await pc.setRemoteDescription(desc);
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  await waitIce(pc);
  return btoa(unescape(encodeURIComponent(JSON.stringify(pc.localDescription))));
}

export function sendP2PPacket(peerId, packetObj) {
  const entry = peers.get(peerId);
  if (!entry || !entry.dc || entry.dc.readyState !== "open") return false;
  entry.dc.send(JSON.stringify(packetObj));
  return true;
}

export function closePeer(peerId) {
  const cur = peers.get(peerId);
  if (!cur) return;
  try { cur.dc && cur.dc.close(); } catch (_) {}
  try { cur.pc && cur.pc.close(); } catch (_) {}
  peers.delete(peerId);
}
