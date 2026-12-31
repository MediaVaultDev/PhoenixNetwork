const DB_NAME = "phx_p2p_media_v1";
const DB_VER = 1;
const CHUNK_SIZE = 256 * 1024;
const MAX_TRANSIT_BYTES = 150 * 1024 * 1024;

let dbPromise = null;

function openMediaDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("manifests")) {
        const ms = db.createObjectStore("manifests", { keyPath: "mediaHash" });
        ms.createIndex("lastAccess", "lastAccess", { unique: false });
      }
      if (!db.objectStoreNames.contains("chunks")) {
        db.createObjectStore("chunks", { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export async function sha256Hex(buffer) {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function putMediaBlob(blob, { own = true, mime = "" } = {}) {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const mediaHash = await sha256Hex(buf);
  const totalChunks = Math.max(1, Math.ceil(bytes.length / CHUNK_SIZE));
  const chunkHashes = [];
  const db = await openMediaDb();

  for (let i = 0; i < totalChunks; i++) {
    const slice = bytes.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
    const cHash = await sha256Hex(slice.buffer);
    chunkHashes.push(cHash);
    await new Promise((res, rej) => {
      const tx = db.transaction("chunks", "readwrite");
      tx.objectStore("chunks").put({ key: `${mediaHash}:${i}`, mediaHash, index: i, data: slice.buffer });
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
  }

  const manifest = {
    mediaHash,
    mime: mime || blob.type || "application/octet-stream",
    size: bytes.length,
    totalChunks,
    chunkHashes,
    own: Boolean(own),
    lastAccess: Date.now()
  };

  await new Promise((res, rej) => {
    const tx = db.transaction("manifests", "readwrite");
    tx.objectStore("manifests").put(manifest);
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });

  if (!own) await enforceLruQuota();
  return manifest;
}

export async function registerRemoteManifest(manifest) {
  if (!manifest || !manifest.mediaHash || !Array.isArray(manifest.chunkHashes)) return;
  const db = await openMediaDb();
  const existing = await getManifest(manifest.mediaHash);
  if (existing) return existing;
  const rec = {
    mediaHash: String(manifest.mediaHash),
    mime: String(manifest.mime || "application/octet-stream"),
    size: Number(manifest.size || 0),
    totalChunks: Number(manifest.totalChunks || manifest.chunkHashes.length),
    chunkHashes: manifest.chunkHashes.slice(0, 256),
    own: false,
    lastAccess: Date.now()
  };
  await new Promise((res, rej) => {
    const tx = db.transaction("manifests", "readwrite");
    tx.objectStore("manifests").put(rec);
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
  return rec;
}

export async function getManifest(mediaHash) {
  const db = await openMediaDb();
  return new Promise((resolve) => {
    const tx = db.transaction("manifests", "readonly");
    const req = tx.objectStore("manifests").get(String(mediaHash));
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => resolve(null);
  });
}

export async function putVerifiedChunk(mediaHash, index, arrayBuffer, expectedHash = "") {
  const actualHash = await sha256Hex(arrayBuffer);
  if (expectedHash && actualHash !== expectedHash) return false;
  const manifest = await getManifest(mediaHash);
  if (manifest?.chunkHashes?.[index] && manifest.chunkHashes[index] !== actualHash) return false;

  const db = await openMediaDb();
  await new Promise((res, rej) => {
    const tx = db.transaction("chunks", "readwrite");
    tx.objectStore("chunks").put({ key: `${mediaHash}:${index}`, mediaHash, index, data: arrayBuffer });
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
  if (manifest) {
    manifest.lastAccess = Date.now();
    const tx2 = db.transaction("manifests", "readwrite");
    tx2.objectStore("manifests").put(manifest);
  }
  await enforceLruQuota();
  return true;
}

export async function getChunk(mediaHash, index) {
  const db = await openMediaDb();
  return new Promise((resolve) => {
    const tx = db.transaction("chunks", "readonly");
    const req = tx.objectStore("chunks").get(`${mediaHash}:${index}`);
    req.onsuccess = () => resolve(req.result?.data || null);
    req.onerror = () => resolve(null);
  });
}

export async function getMissingChunkIndices(mediaHash, totalChunks) {
  const missing = [];
  for (let i = 0; i < totalChunks; i++) {
    const c = await getChunk(mediaHash, i);
    if (!c) missing.push(i);
  }
  return missing;
}

export async function assembleMediaUrl(mediaHash, mime = "") {
  const manifest = await getManifest(mediaHash);
  if (!manifest) return null;
  const parts = [];
  for (let i = 0; i < manifest.totalChunks; i++) {
    const c = await getChunk(mediaHash, i);
    if (!c) return null;
    parts.push(c);
  }
  const db = await openMediaDb();
  manifest.lastAccess = Date.now();
  try {
    const tx = db.transaction("manifests", "readwrite");
    tx.objectStore("manifests").put(manifest);
  } catch (_) {}
  const blob = new Blob(parts, { type: mime || manifest.mime });
  return URL.createObjectURL(blob);
}

export async function deleteMediaByHash(mediaHash) {
  const db = await openMediaDb();
  const m = await getManifest(mediaHash);
  const count = m ? m.totalChunks : 256;
  await new Promise((res) => {
    const tx = db.transaction(["manifests", "chunks"], "readwrite");
    tx.objectStore("manifests").delete(String(mediaHash));
    const cs = tx.objectStore("chunks");
    for (let i = 0; i < count; i++) cs.delete(`${mediaHash}:${i}`);
    tx.oncomplete = res;
    tx.onerror = res;
  });
}

export async function enforceLruQuota(maxBytes = MAX_TRANSIT_BYTES) {
  const db = await openMediaDb();
  const all = await new Promise((resolve) => {
    const tx = db.transaction("manifests", "readonly");
    const req = tx.objectStore("manifests").getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => resolve([]);
  });
  const transit = all.filter((m) => !m.own).sort((a, b) => (a.lastAccess || 0) - (b.lastAccess || 0));
  let total = transit.reduce((sum, m) => sum + (m.size || 0), 0);
  while (total > maxBytes && transit.length > 0) {
    const oldest = transit.shift();
    total -= oldest.size || 0;
    await deleteMediaByHash(oldest.mediaHash);
  }
}

export async function purgeAllP2pMedia() {
  try {
    if (dbPromise) {
      const db = await dbPromise;
      db.close();
      dbPromise = null;
    }
    await new Promise((res) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = res;
      req.onerror = res;
      req.onblocked = res;
    });
  } catch (_) {}
}

export async function getTransitCacheStats() {
  try {
    const db = await openMediaDb();
    const all = await new Promise((resolve) => {
      const tx = db.transaction("manifests", "readonly");
      const req = tx.objectStore("manifests").getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
    const transit = all.filter((m) => !m.own);
    const bytes = transit.reduce((sum, m) => sum + (m.size || 0), 0);
    return { count: transit.length, bytes };
  } catch (_) { return { count: 0, bytes: 0 }; }
}

export async function clearTransitCache() {
  try {
    const db = await openMediaDb();
    const all = await new Promise((resolve) => {
      const tx = db.transaction("manifests", "readonly");
      const req = tx.objectStore("manifests").getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
    for (const m of all) { if (!m.own) await deleteMediaByHash(m.mediaHash); }
  } catch (_) {}
}
