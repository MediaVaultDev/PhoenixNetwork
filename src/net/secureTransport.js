import { getSecpPubHex, secpSharedX, nip59Wrap, nip59Unwrap } from "../core/nip44_59.js?v=100";
import { createBrokenPhoneRing, closeBrokenPhoneRing } from "../core/brokenPhone.js?v=100";
const seenShards = new Set(), pendingAnchors = new Map(), pendingShards = new Map();
function getMySecpPriv() { try { return window.__phxNostrPrivHex || sessionStorage.getItem("phx_npriv") || ""; } catch { return ""; } }
export function shouldUseBrokenPhone(pkt, state) {
  if (!pkt || !pkt.type) return false;
  const priv = state?.priv || {};
  if (pkt.type === "dm" || pkt.type === "dm_burn" || pkt.type === "dm_clear" || pkt.type === "p2p_signal") return true;
  if (pkt.type === "poll_vote" && pkt.hiddenVoter) return true;
  if (pkt.type === "post" && (pkt.mirage || priv.hideGlobal)) return true;
  return false;
}
export async function dispatchBrokenPhonePacket(pkt, peerSecpPubHex, sendRawFn, opts = {}) {
  const myPriv = getMySecpPriv();
  if (!myPriv || !peerSecpPubHex) return false;
  const shared = secpSharedX(myPriv, peerSecpPubHex);
  const wrap = await nip59Wrap(myPriv, peerSecpPubHex, JSON.stringify(pkt));
  const { anchor, shards, decoys } = await createBrokenPhoneRing(wrap, shared, opts);
  sendRawFn({ ...anchor, toPubHex: peerSecpPubHex, ts: Date.now() });
  const all = [...shards, ...decoys];
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  for (const item of all) sendRawFn({ ...item, toPubHex: peerSecpPubHex });
  return true;
}
export async function ingestBrokenPhonePacket(pkt, peerSecpPubHex) {
  const myPriv = getMySecpPriv();
  if (!myPriv || !pkt) return null;
  const myPub = getSecpPubHex(myPriv);
  if (pkt.toPubHex && pkt.toPubHex !== myPub) return null;
  if (pkt.type === "bp_anchor" && pkt.ringId) {
    pendingAnchors.set(pkt.ringId, { anchor: pkt, peerPub: peerSecpPubHex || "" });
  } else if (pkt.type === "bp_shard" && pkt.ringId) {
    if (pkt.ttl <= 0) return null;
    const arr = pendingShards.get(pkt.ringId) || [];
    arr.push(pkt);
    pendingShards.set(pkt.ringId, arr);
  } else { return null; }
  const rec = pendingAnchors.get(pkt.ringId);
  const list = pendingShards.get(pkt.ringId);
  if (!rec || !list || list.length < Number(rec.anchor.k || 3)) return null;
  const senderPub = rec.peerPub || peerSecpPubHex;
  if (!senderPub) return null;
  const shared = secpSharedX(myPriv, senderPub);
  const wrap = await closeBrokenPhoneRing(rec.anchor, list, shared, seenShards);
  if (!wrap) return null;
  pendingAnchors.delete(pkt.ringId); pendingShards.delete(pkt.ringId);
  const opened = await nip59Unwrap(myPriv, wrap);
  return JSON.parse(opened.rumor.content);
}
export async function sendNostrGiftWrap(recipientPubHex, text, publishFn) {
  const myPriv = getMySecpPriv();
  if (!myPriv) throw new Error("NO_NOSTR_KEY");
  const wrap = await nip59Wrap(myPriv, recipientPubHex, text);
  return publishFn(wrap);
}
export async function receiveNostrGiftWrap(wrapEvent) {
  const myPriv = getMySecpPriv();
  if (!myPriv || wrapEvent?.kind !== 1059) return null;
  try { return await nip59Unwrap(myPriv, wrapEvent); } catch { return null; }
}
