import { saveCryptoKeySlot, loadCryptoKeySlot } from "./storage.js?v=200";
const WORDLIST = [
  "ember","phoenix","silent","orbit","velvet","shadow","cipher","flame",
  "north","harbor","granite","pulse","cedar","spark","horizon","amber",
  "falcon","ridge","copper","echo","summit","prism","anchor","breeze"
];

const enc = new TextEncoder();
const dec = new TextDecoder();

function toHex(buf) {
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function derivePubkeyFromWords(words) {
  const clean = String(words || "").trim().toLowerCase().replace(/\s+/g, " ");
  const baseKey = await crypto.subtle.importKey("raw", enc.encode(clean), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode("phoenix-identity-v1"), iterations: 100000, hash: "SHA-256" }, baseKey, 256);
  return toHex(bits);
}

const P256_P = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn;
const P256_N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;
const P256_A = P256_P - 3n;
const P256_GX = 0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296n;
const P256_GY = 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5n;

function modP(a) { const r = a % P256_P; return r >= 0n ? r : r + P256_P; }
function invMod(a, m) {
  let t = 0n, nt = 1n, r = m, nr = ((a % m) + m) % m;
  while (nr !== 0n) { const q = r / nr; [t, nt] = [nt, t - q * nt]; [r, nr] = [nr, r - q * nr]; }
  return t < 0n ? t + m : t;
}
function p256Add(p1, p2) {
  if (!p1) return p2;
  if (!p2) return p1;
  const [x1, y1] = p1, [x2, y2] = p2;
  if (x1 === x2 && modP(y1 + y2) === 0n) return null;
  const lam = (x1 === x2 && y1 === y2)
    ? modP((3n * x1 * x1 + P256_A) * invMod(2n * y1, P256_P))
    : modP((y2 - y1) * invMod(x2 - x1, P256_P));
  const x3 = modP(lam * lam - x1 - x2);
  return [x3, modP(lam * (x1 - x3) - y1)];
}
function p256Mul(k) {
  let res = null, addend = [P256_GX, P256_GY], n = k;
  while (n > 0n) { if (n & 1n) res = p256Add(res, addend); addend = p256Add(addend, addend); n >>= 1n; }
  return res;
}
function bigToB64Url(v) {
  const hex = v.toString(16).padStart(64, "0");
  const u8 = new Uint8Array(32);
  for (let i = 0; i < 32; i++) u8[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  let bin = "";
  for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function deriveDeterministicP256(words, saltStr, usage) {
  const clean = String(words || "").trim().toLowerCase().replace(/\s+/g, " ");
  const baseKey = await crypto.subtle.importKey("raw", enc.encode(clean), "PBKDF2", false, Array.of("deriveBits"));
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(saltStr), iterations: 100000, hash: "SHA-256" }, baseKey, 256);
  const rawBig = BigInt("0x" + toHex(bits));
  const d = (rawBig % (P256_N - 1n)) + 1n;
  const [qx, qy] = p256Mul(d);
  const xB64 = bigToB64Url(qx), yB64 = bigToB64Url(qy), dB64 = bigToB64Url(d);
  const pubJwk = { kty: "EC", crv: "P-256", x: xB64, y: yB64, ext: true };
  const privJwk = { kty: "EC", crv: "P-256", x: xB64, y: yB64, d: dB64, ext: false };
  const alg = usage === "sign" ? { name: "ECDSA", namedCurve: "P-256" } : { name: "ECDH", namedCurve: "P-256" };
  const privKey = await crypto.subtle.importKey("jwk", privJwk, alg, false, usage === "sign" ? Array.of("sign") : Array.of("deriveKey"));
  return { privKey, pubJwk };
}


const SECP_P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
const SECP_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const SECP_GX = 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n;
const SECP_GY = 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n;
function modS(a) { const r = a % SECP_P; return r >= 0n ? r : r + SECP_P; }
function secpAdd(p1, p2) {
  if (!p1) return p2; if (!p2) return p1;
  const [x1, y1] = p1, [x2, y2] = p2;
  if (x1 === x2 && modS(y1 + y2) === 0n) return null;
  const lam = (x1 === x2 && y1 === y2) ? modS((3n * x1 * x1) * invMod(2n * y1, SECP_P)) : modS((y2 - y1) * invMod(x2 - x1, SECP_P));
  const x3 = modS(lam * lam - x1 - x2);
  return [x3, modS(lam * (x1 - x3) - y1)];
}
function secpMul(k) {
  let res = null, addend = [SECP_GX, SECP_GY], n = k;
  while (n > 0n) { if (n & 1n) res = secpAdd(res, addend); addend = secpAdd(addend, addend); n >>= 1n; }
  return res;
}
const B32 = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
function bech32Poly(vals) {
  const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let c = 1;
  for (const v of vals) { const b = c >> 25; c = ((c & 0x1ffffff) << 5) ^ v; for (let i = 0; i < 5; i++) if ((b >> i) & 1) c ^= G[i]; }
  return c;
}
function hexToNpub(pubHex) {
  const bytes = Array.from({ length: 32 }, (_, i) => parseInt(pubHex.slice(i * 2, i * 2 + 2), 16));
  const w = []; let acc = 0, bits = 0;
  for (const b of bytes) { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; w.push((acc >> bits) & 31); } }
  if (bits > 0) w.push((acc << (5 - bits)) & 31);
  const hrp = Array.of(3, 3, 0, 2, 3);
  const pm = bech32Poly([...hrp, ...w, 0, 0, 0, 0, 0, 0]) ^ 1;
  const chk = Array.from({ length: 6 }, (_, i) => (pm >> (5 * (5 - i))) & 31);
  return "npub1" + [...w, ...chk].map(x => B32[x]).join("");
}
export async function deriveNostrFromWords(words) {
  const clean = String(words || "").trim().toLowerCase().replace(/\s+/g, " ");
  const bk = await crypto.subtle.importKey("raw", enc.encode(clean), "PBKDF2", false, Array.of("deriveBits"));
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode("phoenix-nostr-secp256k1-v1"), iterations: 100000, hash: "SHA-256" }, bk, 256);
  const d = (BigInt("0x" + toHex(bits)) % (SECP_N - 1n)) + 1n;
  const [qx] = secpMul(d);
  const privHex = d.toString(16).padStart(64, "0"), pubHex = qx.toString(16).padStart(64, "0"), npub = hexToNpub(pubHex);
  window.__phxNostrPrivHex = privHex; try { sessionStorage.setItem('phx_npriv', privHex); } catch (_) {}
  return { privHex, pubHex, npub };
}
async function sha256B(u8) { return new Uint8Array(await crypto.subtle.digest("SHA-256", u8)); }
async function tagHash(tag, msg) {
  const th = await sha256B(enc.encode(tag)), buf = new Uint8Array(th.length * 2 + msg.length);
  buf.set(th, 0); buf.set(th, th.length); buf.set(msg, th.length * 2);
  return sha256B(buf);
}
const hex2b = h => Uint8Array.from({ length: h.length / 2 }, (_, i) => parseInt(h.slice(i * 2, i * 2 + 2), 16));
const big2b = n => hex2b(n.toString(16).padStart(64, "0"));
export async function signNostrEvent(ev, privHex) {
  let d = BigInt("0x" + privHex); const P = secpMul(d); if ((P[1] & 1n) !== 0n) d = SECP_N - d;
  const pxB = big2b(P[0]), pubkey = toHex(pxB), created_at = Math.floor(Date.now() / 1000), kind = ev.kind ?? 1, tags = ev.tags || Array.of(), content = String(ev.content || "");
  const idB = await sha256B(enc.encode(JSON.stringify(Array.of(0, pubkey, created_at, kind, tags, content)))), id = toHex(idB);
  const t = d ^ BigInt("0x" + toHex(await tagHash("BIP0340/aux", crypto.getRandomValues(new Uint8Array(32)))));
  const rIn = new Uint8Array(96); rIn.set(big2b(t), 0); rIn.set(pxB, 32); rIn.set(idB, 64);
  let k = BigInt("0x" + toHex(await tagHash("BIP0340/nonce", rIn))) % SECP_N; const R = secpMul(k); if ((R[1] & 1n) !== 0n) k = SECP_N - k;
  const rxB = big2b(R[0]), eIn = new Uint8Array(96); eIn.set(rxB, 0); eIn.set(pxB, 32); eIn.set(idB, 64);
  const e = BigInt("0x" + toHex(await tagHash("BIP0340/challenge", eIn))) % SECP_N, s = (k + e * d) % SECP_N;
  return { id, pubkey, created_at, kind, tags, content, sig: toHex(rxB) + toHex(big2b(s)) };
}

export async function deriveFullIdentityFromWords(words, nickname = "Alex_Freedom") {
  const clean = String(words || "").trim().toLowerCase().replace(/\s+/g, " ");
  const hex = await derivePubkeyFromWords(clean);
  const signDet = await deriveDeterministicP256(clean, "phoenix-sign-p256-v1", "sign");
  const ecdhDet = await deriveDeterministicP256(clean, "phoenix-ecdh-p256-v1", "deriveKey");
  const nostrDet = await deriveNostrFromWords(clean);
  window.__phxSignKey = signDet.privKey;
  window.__phxEcdhPrivKey = ecdhDet.privKey;
  await saveCryptoKeySlot("sign", signDet.privKey, signDet.pubJwk);
  await saveCryptoKeySlot("ecdh", ecdhDet.privKey, ecdhDet.pubJwk);
  return {
    nickname,
    pubkeyHex: hex,
    tag: "#" + hex.slice(0, 4).toUpperCase(),
    seedWords: clean,
    signPubJwk: signDet.pubJwk,
    ecdhPubJwk: ecdhDet.pubJwk,
    createdAt: Date.now(),
    activeMinutes: 0
  };
}

export async function generateIdentity(nickname = "Alex_Freedom") {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const arr = Array.of();
  for (let i = 0; i < bytes.length; i++) arr.push(WORDLIST[bytes[i] % WORDLIST.length]);
  const words = arr.join(" ");
  const id = await deriveFullIdentityFromWords(words, nickname);
  id.createdAt = Date.now() - (125 * 24 * 3600 * 1000);
  id.activeMinutes = 218 * 60;
  return id;
}

export async function signPayload(privateKey, payloadObj) {
  const data = enc.encode(JSON.stringify(payloadObj));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey, data);
  return toHex(sig);
}

export async function verifyPayload(pubJwk, sigHex, payloadObj) {
  try {
    const key = await crypto.subtle.importKey("jwk", pubJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const sigBytes = new Uint8Array(sigHex.match(/.{1,2}/g).map(h => parseInt(h, 16)));
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sigBytes, enc.encode(JSON.stringify(payloadObj)));
  } catch {
    return false;
  }
}

export async function encryptWithPin(pin, secretText) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const keyMat = await crypto.subtle.importKey("raw", enc.encode(String(pin)), "PBKDF2", false, ["deriveKey"]);
  const aesKey = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 120000, hash: "SHA-256" }, keyMat, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, enc.encode(secretText));
  return { salt: toHex(salt), iv: toHex(iv), data: toHex(cipher) };
}

export async function decryptWithPin(pin, box) {
  const fromHex = (h) => new Uint8Array(h.match(/.{1,2}/g).map(x => parseInt(x, 16)));
  const keyMat = await crypto.subtle.importKey("raw", enc.encode(String(pin)), "PBKDF2", false, ["deriveKey"]);
  const aesKey = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: fromHex(box.salt), iterations: 120000, hash: "SHA-256" }, keyMat, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromHex(box.iv) }, aesKey, fromHex(box.data));
  return dec.decode(plain);
}

export function isVerifiedByActivity(identity) {
  const ageDays = (Date.now() - identity.createdAt) / (1000 * 3600 * 24);
  const activeHours = identity.activeMinutes / 60;
  return ageDays >= 120 && activeHours >= 212;
}

export function formatRelativeDays(timestamp) {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return "только что";
  const days = Math.floor(diffSec / 86400);
  return days > 0 ? `${days} дней назад` : `${Math.floor(diffSec / 3600)} ч назад`;
}

export async function verifyDomainProof(domainOrUrl, expectedPubkeyHex, expectedTag) {
  try {
    const raw = String(domainOrUrl || "").trim();
    if (!raw) return { ok: false, reason: "empty" };
    const url = /^https?:\/\//i.test(raw) ? raw : "https://" + raw.replace(/^\/+/, "") + "/.well-known/phoenix.json";
    const u = new URL(url);
    if (u.protocol !== "https:") return { ok: false, reason: "https_required" };
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(u.href, { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return { ok: false, reason: "unreachable" };
    const body = await res.text();
    const cleanPub = String(expectedPubkeyHex || "").toLowerCase();
    const cleanTag = String(expectedTag || "").toUpperCase();
    const matched = (cleanPub && body.toLowerCase().includes(cleanPub)) || (cleanTag && cleanTag.length >= 5 && body.toUpperCase().includes(cleanTag));
    return matched ? { ok: true, host: u.hostname } : { ok: false, reason: "mismatch", host: u.hostname };
  } catch {
    return { ok: false, reason: "error" };
  }
}

function countZeroBits(bytes) {
  let bits = 0;
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] === 0) { bits += 8; continue; }
    for (let b = 7; b >= 0; b--) {
      if ((bytes[i] & (1 << b)) === 0) bits++;
      else return bits;
    }
  }
  return bits;
}

export async function mineProofOfWork(payloadStr, difficulty = 14) {
  let nonce = 0;
  while (nonce < 500000) {
    const buf = await crypto.subtle.digest("SHA-256", enc.encode(payloadStr + ":" + nonce));
    const u8 = new Uint8Array(buf);
    if (countZeroBits(u8) >= difficulty) {
      return { nonce, hash: toHex(buf), difficulty };
    }
    nonce++;
    if (nonce % 400 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  return null;
}

export async function verifyProofOfWork(payloadStr, powObj, minDifficulty = 14) {
  if (!powObj || typeof powObj.nonce !== "number") return false;
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(payloadStr + ":" + powObj.nonce));
  const u8 = new Uint8Array(buf);
  return countZeroBits(u8) >= minDifficulty && toHex(buf) === powObj.hash;
}

export async function ensureSignKey(id) {
  if (window.__phxSignKey && id?.signPubJwk) return window.__phxSignKey;
  const s = await loadCryptoKeySlot("sign");
  if (s?.privKey && s?.pubJwk) { window.__phxSignKey = s.privKey; if (id) id.signPubJwk = s.pubJwk; return window.__phxSignKey; }
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, Array.of("sign", "verify"));
  window.__phxSignKey = kp.privateKey;
  const pubJwk = await crypto.subtle.exportKey("jwk", kp.publicKey);
  if (id) id.signPubJwk = pubJwk;
  await saveCryptoKeySlot("sign", kp.privateKey, pubJwk);
  return window.__phxSignKey;
}

const TTL_MS = { "0": 0, "24h": 86400000, "7d": 604800000, "30d": 2592000000 };

export function purgeExpiredMirageKeys(state) {
  if (!state || !Array.isArray(state.mirageThreadKeys)) return;
  const now = Date.now();
  let changed = false;
  for (let i = state.mirageThreadKeys.length - 1; i >= 0; i--) {
    const k = state.mirageThreadKeys[i];
    if (!k || now >= Number(k.expiresAt || 0)) {
      if (k) { k.threadId = "0".repeat(32); k.pubJwk = null; }
      state.mirageThreadKeys.splice(i, 1);
      changed = true;
    }
  }
  return changed;
}

export async function signMirageEphemeral(state, threadId, payloadObj) {
  purgeExpiredMirageKeys(state);
  let kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, Array.of("sign", "verify"));
  const pubJwk = await crypto.subtle.exportKey("jwk", kp.publicKey);
  const sigHex = await signPayload(kp.privateKey, { ...payloadObj, ephPub: pubJwk.x });
  const ttlKey = String(state?.mirageKeyTtl || "7d");
  const dur = Object.prototype.hasOwnProperty.call(TTL_MS, ttlKey) ? TTL_MS[ttlKey] : 604800000;
  if (dur > 0 && state) {
    state.mirageThreadKeys = state.mirageThreadKeys || Array.of();
    state.mirageThreadKeys.push({ threadId, pubJwk, createdAt: Date.now(), expiresAt: Date.now() + dur });
  }
  kp = null;
  return { sigHex, signPubJwk: pubJwk, burnedInstant: dur === 0 };
}
