import { signNostrEvent } from "./crypto.js?v=3830";
const SECP_P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
const SECP_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const SECP_GX = 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n;
const SECP_GY = 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n;
const enc = new TextEncoder(), dec = new TextDecoder();
function modS(a) { const r = a % SECP_P; return r >= 0n ? r : r + SECP_P; }
function invS(a, m) { let t = 0n, nt = 1n, r = m, nr = ((a % m) + m) % m; while (nr !== 0n) { const q = r / nr; [t, nt] = [nt, t - q * nt]; [r, nr] = [nr, r - q * nr]; } return t < 0n ? t + m : t; }
function modPow(b, e, m) { let r = 1n, x = modS(b); while (e > 0n) { if (e & 1n) r = (r * x) % m; x = (x * x) % m; e >>= 1n; } return r; }
export function secpAdd(p1, p2) { if (!p1) return p2; if (!p2) return p1; const [x1, y1] = p1, [x2, y2] = p2; if (x1 === x2 && modS(y1 + y2) === 0n) return null; const lam = (x1 === x2 && y1 === y2) ? modS((3n * x1 * x1) * invS(2n * y1, SECP_P)) : modS((y2 - y1) * invS(x2 - x1, SECP_P)); const x3 = modS(lam * lam - x1 - x2); return [x3, modS(lam * (x1 - x3) - y1)]; }
export function secpMul(k, pt = [SECP_GX, SECP_GY]) { let res = null, addend = pt, n = ((k % SECP_N) + SECP_N) % SECP_N; while (n > 0n) { if (n & 1n) res = secpAdd(res, addend); addend = secpAdd(addend, addend); n >>= 1n; } return res; }
export function hexToBytes(hex) { const c = String(hex || "").trim(); const u = new Uint8Array(c.length / 2); for (let i = 0; i < u.length; i++) u[i] = parseInt(c.slice(i * 2, i * 2 + 2), 16); return u; }
export function bytesToHex(u8) { return Array.from(u8).map(b => b.toString(16).padStart(2, "0")).join(""); }
function liftX(xHex) { const x = BigInt("0x" + xHex); if (x <= 0n || x >= SECP_P) throw new Error("BAD_PUBKEY"); const c = modS(x * x * x + 7n); const y = modPow(c, (SECP_P + 1n) / 4n, SECP_P); if (modS(y * y) !== c) throw new Error("NOT_ON_CURVE"); return [x, (y & 1n) === 0n ? y : SECP_P - y]; }
export function getSecpPubHex(privHex) { const pt = secpMul(BigInt("0x" + privHex)); return pt[0].toString(16).padStart(64, "0"); }
export function secpSharedX(privHex, peerPubHex) { const d = BigInt("0x" + privHex); if (d <= 0n || d >= SECP_N) throw new Error("BAD_PRIVKEY"); const pt = secpMul(d, liftX(peerPubHex)); if (!pt) throw new Error("INF_POINT"); return hexToBytes(pt[0].toString(16).padStart(64, "0")); }
export async function hmacSha256(keyBytes, ...chunks) { const k = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); let len = 0; for (const c of chunks) len += c.length; const merged = new Uint8Array(len); let off = 0; for (const c of chunks) { merged.set(c, off); off += c.length; } return new Uint8Array(await crypto.subtle.sign("HMAC", k, merged)); }
export async function hkdfExtract(salt, ikm) { return hmacSha256(salt, ikm); }
export async function hkdfExpand(prk, info, outLen) { let prev = new Uint8Array(0), out = new Uint8Array(outLen), off = 0, ctr = 1; while (off < outLen) { prev = await hmacSha256(prk, prev, info, new Uint8Array([ctr++])); const take = Math.min(prev.length, outLen - off); out.set(prev.subarray(0, take), off); off += take; } return out; }
function rotl(v, n) { return ((v << n) | (v >>> (32 - n))) >>> 0; }
function qr(s, a, b, c, d) { s[a]=(s[a]+s[b])>>>0; s[d]=rotl(s[d]^s[a],16); s[c]=(s[c]+s[d])>>>0; s[b]=rotl(s[b]^s[c],12); s[a]=(s[a]+s[b])>>>0; s[d]=rotl(s[d]^s[a],8); s[c]=(s[c]+s[d])>>>0; s[b]=rotl(s[b]^s[c],7); }
export function chacha20Xor(key32, nonce12, data, counter = 0) { const st = new Uint32Array(16), w = new Uint32Array(16), out = new Uint8Array(data.length); const kv = new DataView(key32.buffer, key32.byteOffset, 32), nv = new DataView(nonce12.buffer, nonce12.byteOffset, 12); st[0]=0x61707865; st[1]=0x3320646e; st[2]=0x79622d32; st[3]=0x6b206574; for (let i=0;i<8;i++) st[4+i]=kv.getUint32(i*4,true); st[12]=counter>>>0; for (let i=0;i<3;i++) st[13+i]=nv.getUint32(i*4,true); const blk = new Uint8Array(w.buffer); for (let pos=0; pos<data.length; pos+=64) { w.set(st); for (let r=0;r<10;r++) { qr(w,0,4,8,12); qr(w,1,5,9,13); qr(w,2,6,10,14); qr(w,3,7,11,15); qr(w,0,5,10,15); qr(w,1,6,11,12); qr(w,2,7,8,13); qr(w,3,4,9,14); } for (let i=0;i<16;i++) w[i]=(w[i]+st[i])>>>0; const n = Math.min(64, data.length - pos); for (let i=0;i<n;i++) out[pos+i] = data[pos+i] ^ blk[i]; st[12]=(st[12]+1)>>>0; } return out; }

function b64Enc(u8) { let s = ""; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); }
function b64Dec(str) { const s = atob(str), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
export function nip44CalcPaddedLen(unpaddedLen) {
  if (unpaddedLen <= 32) return 32;
  const nextPow = 1 << (32 - Math.clz32(unpaddedLen - 1));
  const chunk = nextPow <= 256 ? 32 : nextPow / 8;
  return chunk * (Math.floor((unpaddedLen - 1) / chunk) + 1);
}
export function nip44Pad(plaintext) {
  const raw = plaintext instanceof Uint8Array ? plaintext : enc.encode(String(plaintext));
  if (raw.length < 1 || raw.length > 65535) throw new Error("NIP44_LEN");
  const out = new Uint8Array(2 + nip44CalcPaddedLen(raw.length));
  new DataView(out.buffer).setUint16(0, raw.length, false);
  out.set(raw, 2);
  return out;
}
export function nip44Unpad(padded) {
  const len = new DataView(padded.buffer, padded.byteOffset, padded.byteLength).getUint16(0, false);
  if (len < 1 || padded.length !== 2 + nip44CalcPaddedLen(len)) throw new Error("NIP44_BAD_PAD");
  return dec.decode(padded.subarray(2, 2 + len));
}
export async function nip44GetConversationKey(privHex, peerPubHex) {
  const sharedX = secpSharedX(privHex, peerPubHex);
  return hkdfExtract(enc.encode("nip44-v2"), sharedX);
}
export async function nip44GetMessageKeys(convKey32, nonce32) {
  const okm = await hkdfExpand(convKey32, nonce32, 76);
  return { chachaKey: okm.subarray(0, 32), chachaNonce: okm.subarray(32, 44), hmacKey: okm.subarray(44, 76) };
}
export async function nip44Encrypt(plaintext, convKey32, customNonce32 = null) {
  const nonce = customNonce32 || crypto.getRandomValues(new Uint8Array(32));
  const { chachaKey, chachaNonce, hmacKey } = await nip44GetMessageKeys(convKey32, nonce);
  const ct = chacha20Xor(chachaKey, chachaNonce, nip44Pad(plaintext));
  const mac = await hmacSha256(hmacKey, nonce, ct);
  const out = new Uint8Array(1 + 32 + ct.length + 32);
  out[0] = 2; out.set(nonce, 1); out.set(ct, 33); out.set(mac, 33 + ct.length);
  return b64Enc(out);
}
export async function nip44Decrypt(payloadB64, convKey32) {
  if (!payloadB64 || payloadB64[0] === "#") throw new Error("NIP44_UNSUPPORTED_VER");
  const raw = b64Dec(payloadB64);
  if (raw.length < 99 || raw[0] !== 2) throw new Error("NIP44_BAD_VERSION");
  const nonce = raw.subarray(1, 33), ct = raw.subarray(33, raw.length - 32), mac = raw.subarray(raw.length - 32);
  const { chachaKey, chachaNonce, hmacKey } = await nip44GetMessageKeys(convKey32, nonce);
  const calcMac = await hmacSha256(hmacKey, nonce, ct);
  let diff = 0; for (let i = 0; i < 32; i++) diff |= mac[i] ^ calcMac[i];
  if (diff !== 0) throw new Error("NIP44_INVALID_MAC");
  return nip44Unpad(chacha20Xor(chachaKey, chachaNonce, ct));
}

function randomSecpPrivHex() {
  while (true) {
    const b = crypto.getRandomValues(new Uint8Array(32));
    const k = BigInt("0x" + bytesToHex(b));
    if (k > 1n && k < SECP_N - 1n) return bytesToHex(b);
  }
}
function fuzzyTimestamp(nowSec = Math.floor(Date.now() / 1000)) {
  const r = new Uint32Array(1); crypto.getRandomValues(r);
  const offset = (r[0] % 172800) - 86400;
  return nowSec + offset;
}
export async function computeNostrEventId(ev) {
  const ser = JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags || [], ev.content || ""]);
  return bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(ser))));
}
export async function nip59CreateRumor(senderPubHex, kind, content, tags = []) {
  const rumor = { pubkey: senderPubHex, created_at: Math.floor(Date.now() / 1000), kind, tags, content };
  rumor.id = await computeNostrEventId(rumor);
  return rumor;
}
export async function nip59Wrap(senderPrivHex, recipientPubHex, rumorOrText, extraTags = []) {
  const senderPubHex = getSecpPubHex(senderPrivHex);
  const rumor = typeof rumorOrText === "string" ? await nip59CreateRumor(senderPubHex, 14, rumorOrText, [["p", recipientPubHex], ...extraTags]) : rumorOrText;
  const convKey = await nip44GetConversationKey(senderPrivHex, recipientPubHex);
  const sealedContent = await nip44Encrypt(JSON.stringify(rumor), convKey);
  const seal = await signNostrEvent({ kind: 13, created_at: fuzzyTimestamp(), tags: [], content: sealedContent }, senderPrivHex);
  let ephPriv = randomSecpPrivHex();
  const wrapConvKey = await nip44GetConversationKey(ephPriv, recipientPubHex);
  const wrappedContent = await nip44Encrypt(JSON.stringify(seal), wrapConvKey);
  const wrap = await signNostrEvent({ kind: 1059, created_at: fuzzyTimestamp(), tags: [["p", recipientPubHex]], content: wrappedContent }, ephPriv);
  ephPriv = "0".repeat(64);
  return wrap;
}
export async function nip59Unwrap(recipientPrivHex, wrapEvent) {
  if (!wrapEvent || wrapEvent.kind !== 1059) throw new Error("NOT_GIFT_WRAP");
  const wrapConvKey = await nip44GetConversationKey(recipientPrivHex, wrapEvent.pubkey);
  const sealJson = await nip44Decrypt(wrapEvent.content, wrapConvKey);
  const seal = JSON.parse(sealJson);
  if (!seal || seal.kind !== 13 || !seal.pubkey) throw new Error("INVALID_SEAL");
  const convKey = await nip44GetConversationKey(recipientPrivHex, seal.pubkey);
  const rumorJson = await nip44Decrypt(seal.content, convKey);
  const rumor = JSON.parse(rumorJson);
  if (rumor.pubkey !== seal.pubkey) throw new Error("SEAL_RUMOR_MISMATCH");
  return { rumor, sealPubkey: seal.pubkey, wrapPubkey: wrapEvent.pubkey };
}
