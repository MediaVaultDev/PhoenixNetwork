import { padBytes, unpadBytes } from "./trafficPad.js";
import { hkdfExpand, hmacSha256, bytesToHex } from "./nip44_59.js";
const enc = new TextEncoder(), dec = new TextDecoder();
const GF_EXP = new Uint8Array(512), GF_LOG = new Uint8Array(256);
(() => { let x = 1; for (let i = 0; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x ^= (x << 1) ^ (x & 0x80 ? 0x11b : 0); } for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]; })();
function gfMul(a, b) { if (a === 0 || b === 0) return 0; if (a === 1) return b; if (b === 1) return a; return GF_EXP[GF_LOG[a] + GF_LOG[b]]; }
function gfDiv(a, b) { if (b === 0) throw new Error("GF_DIV_ZERO"); return a === 0 ? 0 : GF_EXP[(GF_LOG[a] + 255 - GF_LOG[b]) % 255]; }
export function shamirSplitBytes(secretU8, k = 3, m = 5) {
  if (k < 2 || m < k || m > 250) throw new Error("BAD_SHAMIR_PARAMS");
  const len = secretU8.length;
  const shares = Array.from({ length: m }, (_, idx) => ({ x: idx + 1, y: new Uint8Array(len) }));
  const coeffs = new Uint8Array(k - 1);
  for (let b = 0; b < len; b++) {
    crypto.getRandomValues(coeffs);
    for (let s = 0; s < m; s++) {
      const x = shares[s].x;
      let acc = secretU8[b], xPow = 1;
      for (let c = 0; c < coeffs.length; c++) { xPow = gfMul(xPow, x); acc ^= gfMul(coeffs[c], xPow); }
      shares[s].y[b] = acc;
    }
  }
  coeffs.fill(0);
  return shares;
}
export function shamirCombineBytes(shares) {
  if (!Array.isArray(shares) || shares.length < 2) throw new Error("NOT_ENOUGH_SHARES");
  const len = shares[0].y.length, out = new Uint8Array(len);
  const basis = shares.map((si, i) => {
    let num = 1, den = 1;
    for (let j = 0; j < shares.length; j++) {
      if (i === j) continue;
      const xj = shares[j].x;
      num = gfMul(num, xj);
      den = gfMul(den, si.x ^ xj);
    }
    return gfDiv(num, den);
  });
  for (let b = 0; b < len; b++) {
    let acc = 0;
    for (let i = 0; i < shares.length; i++) acc ^= gfMul(shares[i].y[b], basis[i]);
    out[b] = acc;
  }
  return out;
}

function b64E(u8) { let s = ""; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); }
function b64D(str) { const s = atob(str), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
function xorBytes(a, b) { const out = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) out[i] = a[i] ^ b[i % b.length]; return out; }
export async function deriveRingRoot(sharedSecretBytes, seedBytes) {
  return hkdfExpand(sharedSecretBytes, seedBytes, 32);
}
export async function deriveDeadDropSlot(sharedSecretBytes, epochBucket = Math.floor(Date.now() / 600000)) {
  const slot = await hkdfExpand(sharedSecretBytes, enc.encode("bp-deaddrop:" + epochBucket), 16);
  return bytesToHex(slot);
}
export async function blindHopTransform(shardBytes, ringRoot32, branchIdx, hopIdx) {
  const mask = await hkdfExpand(ringRoot32, enc.encode("bp-hop:" + branchIdx + ":" + hopIdx), shardBytes.length);
  const distorted = xorBytes(shardBytes, mask);
  mask.fill(0);
  return distorted;
}
export async function createBrokenPhoneRing(plaintextObj, sharedSecretBytes, opts = {}) {
  const k = opts.k || 3, m = opts.m || 5, hopsPerBranch = opts.hops || 3, decoyCount = opts.decoys ?? 4;
  const seed = crypto.getRandomValues(new Uint8Array(32));
  const ringRoot = await deriveRingRoot(sharedSecretBytes, seed);
  const raw = padBytes(enc.encode(JSON.stringify(plaintextObj)));
  const originMask = await hkdfExpand(ringRoot, enc.encode("bp-origin"), raw.length);
  const c0 = xorBytes(raw, originMask);
  const shares = shamirSplitBytes(c0, k, m);
  const ringId = bytesToHex(await hkdfExpand(ringRoot, enc.encode("bp-id"), 12));
  const shards = [];
  for (let b = 0; b < m; b++) {
    let cur = shares[b].y;
    const path = [];
    for (let h = 1; h <= hopsPerBranch; h++) { cur = await blindHopTransform(cur, ringRoot, b + 1, h); path.push(h); }
    const macFull = await hmacSha256(ringRoot, enc.encode(ringId + ":" + shares[b].x + ":" + path.join(",")), cur);
    shards.push({ type: "bp_shard", ringId, branch: b + 1, x: shares[b].x, hops: path, mac: bytesToHex(macFull.subarray(0, 16)), data: b64E(cur), ttl: hopsPerBranch });
  }
  const decoys = [];
  const sampleLen = shares[0].y.length;
  for (let d = 0; d < decoyCount; d++) {
    const fakeData = crypto.getRandomValues(new Uint8Array(sampleLen));
    const fakeId = bytesToHex(crypto.getRandomValues(new Uint8Array(12)));
    const fakeMac = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
    const ttlRnd = new Uint8Array(1); crypto.getRandomValues(ttlRnd);
    decoys.push({ type: "bp_shard", ringId: fakeId, branch: (d % m) + 1, x: (d % m) + 1, hops: Array.of(1, 2), mac: fakeMac, data: b64E(fakeData), ttl: 1 + (ttlRnd[0] % 3) });
  }
  const deadDropSlot = await deriveDeadDropSlot(sharedSecretBytes);
  const anchor = { type: "bp_anchor", slot: deadDropSlot, ringId, seed: b64E(seed), k, m };
  originMask.fill(0); ringRoot.fill(0); seed.fill(0);
  return { anchor, shards, decoys };
}

export async function closeBrokenPhoneRing(anchor, incomingShards, sharedSecretBytes, seenCache = null) {
  if (!anchor || !anchor.seed || !Array.isArray(incomingShards)) throw new Error("BAD_RING_INPUT");
  const k = Number(anchor.k || 3);
  const seed = b64D(anchor.seed);
  const ringRoot = await deriveRingRoot(sharedSecretBytes, seed);
  const expId = bytesToHex(await hkdfExpand(ringRoot, enc.encode("bp-id"), 12));
  if (anchor.ringId && anchor.ringId !== expId) { ringRoot.fill(0); seed.fill(0); throw new Error("RING_ID_MISMATCH"); }
  const validShares = [], usedX = new Set();
  for (const sh of incomingShards) {
    if (!sh || sh.ringId !== expId || usedX.has(sh.x)) continue;
    const replayKey = expId + ":" + sh.x;
    if (seenCache && seenCache.has(replayKey)) continue;
    let cur = b64D(sh.data);
    const path = Array.isArray(sh.hops) ? sh.hops : [];
    const macFull = await hmacSha256(ringRoot, enc.encode(expId + ":" + sh.x + ":" + path.join(",")), cur);
    const expMac = bytesToHex(macFull.subarray(0, 16));
    if (expMac !== sh.mac) continue;
    for (let i = path.length - 1; i >= 0; i--) { cur = await blindHopTransform(cur, ringRoot, sh.branch, path[i]); }
    usedX.add(sh.x);
    if (seenCache) seenCache.add(replayKey);
    validShares.push({ x: sh.x, y: cur });
    if (validShares.length >= k) break;
  }
  if (validShares.length < k) { ringRoot.fill(0); seed.fill(0); return null; }
  const c0 = shamirCombineBytes(validShares);
  const originMask = await hkdfExpand(ringRoot, enc.encode("bp-origin"), c0.length);
  const raw = xorBytes(c0, originMask);
  originMask.fill(0); ringRoot.fill(0); seed.fill(0);
  return JSON.parse(dec.decode(unpadBytes(raw)));
}
