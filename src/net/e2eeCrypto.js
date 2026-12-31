import { padBytes, unpadBytes } from "../core/trafficPad.js";
import { saveCryptoKeySlot, loadCryptoKeySlot } from "../core/storage.js?v=200";
function b64Enc(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function b64Dec(str) {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function ensureEcdhKeys(state) {
  if (window.__phxEcdhPrivKey && state.identity?.ecdhPubJwk) return;
  const s = await loadCryptoKeySlot("ecdh");
  if (s?.privKey && s?.pubJwk) { window.__phxEcdhPrivKey = s.privKey; if (state.identity) state.identity.ecdhPubJwk = s.pubJwk; return; }
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, Array.of("deriveKey"));
  window.__phxEcdhPrivKey = kp.privateKey;
  const pubJwk = await crypto.subtle.exportKey("jwk", kp.publicKey);
  if (state.identity) state.identity.ecdhPubJwk = pubJwk;
  await saveCryptoKeySlot("ecdh", kp.privateKey, pubJwk);
}

async function deriveAesKey(peerPubJwk) {
  const pubKey = await crypto.subtle.importKey("jwk", peerPubJwk, { name: "ECDH", namedCurve: "P-256" }, false, []);
  return crypto.subtle.deriveKey(
    { name: "ECDH", public: pubKey },
    window.__phxEcdhPrivKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptE2eePayload(peerPubJwk, obj) {
  const aesKey = await deriveAesKey(peerPubJwk);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = padBytes(new TextEncoder().encode(JSON.stringify(obj)));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, plain);
  return { iv: b64Enc(iv), ct: b64Enc(new Uint8Array(ct)) };
}

export async function decryptE2eePayload(peerPubJwk, box) {
  const aesKey = await deriveAesKey(peerPubJwk);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64Dec(box.iv) }, aesKey, b64Dec(box.ct));
  return JSON.parse(new TextDecoder().decode(unpadBytes(new Uint8Array(plain))));
}
