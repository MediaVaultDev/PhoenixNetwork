export const RELEASE_PUB_JWKS = [
  {"key_ops":["verify"],"ext":true,"kty":"EC","x":"jFawlY_hhtyyai1t3784iGZ8Uy6t--LMQq0T9dFSgnA","y":"EdEUmGaCdA_-K7-1Y1Ck-MVRJ2CWIHqLCa7F9YUYgaY","crv":"P-256"}
];

function canonicalManifestBytes(m) {
  const txt = JSON.stringify({
    app: m.app,
    version: m.version,
    file: m.file,
    sizeBytes: m.sizeBytes,
    sha256: m.sha256,
    builtAt: m.builtAt
  });
  return new TextEncoder().encode(txt);
}

function b64ToU8(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function sha256Hex(u8) {
  const dig = await crypto.subtle.digest("SHA-256", u8);
  return Array.from(new Uint8Array(dig)).map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyReleaseBundle(manifest, fileBytes) {
  if (!manifest || !manifest.sha256 || !fileBytes) {
    return { ok: false, reason: "manifest_missing" };
  }
  const actualHash = await sha256Hex(fileBytes);
  if (actualHash !== String(manifest.sha256).toLowerCase()) {
    return { ok: false, reason: "hash_mismatch", actualHash };
  }
  if (!manifest.sigB64 || !manifest.pubKeyJwk) {
    return { ok: true, signed: false, version: manifest.version, sha256: actualHash };
  }
  const pinnedList = Array.isArray(RELEASE_PUB_JWKS) && RELEASE_PUB_JWKS.length ? RELEASE_PUB_JWKS : [manifest.pubKeyJwk];
  const matchedKey = pinnedList.find(k => k && k.x === manifest.pubKeyJwk.x && k.y === manifest.pubKeyJwk.y);
  if (!matchedKey) {
    return { ok: false, reason: "untrusted_signer_key", actualHash };
  }
  const key = await crypto.subtle.importKey("jwk", matchedKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  const sigBytes = b64ToU8(manifest.sigB64);
  const valid = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sigBytes, canonicalManifestBytes(manifest));
  if (!valid) {
    return { ok: false, reason: "invalid_signature", actualHash };
  }
  return { ok: true, signed: true, version: manifest.version, sha256: actualHash };
}
