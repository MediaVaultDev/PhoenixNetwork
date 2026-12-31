const DEMO_POST_IDS = new Set(["th1", "th2", "th3", "th4", "th5", "p1", "p2"]);
function stripDemoPosts(obj) {
  if (obj && Array.isArray(obj.posts)) obj.posts = obj.posts.filter(p => p && !DEMO_POST_IDS.has(String(p.id)));
  return obj;
}
const DB_NAME = "phoenix_local_db", STORE_NAME = "kv_store", KEY_STORE = "crypto_keys", STATE_KEY = "phoenix_state_v4", LEGACY_KEY = "phoenix_local_state_v3";

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
      if (!db.objectStoreNames.contains(KEY_STORE)) db.createObjectStore(KEY_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCryptoKeySlot(slot, privKey, pubJwk) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(KEY_STORE, "readwrite");
      tx.objectStore(KEY_STORE).put({ privKey, pubJwk }, slot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (_) {}
}

export async function loadCryptoKeySlot(slot) {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(KEY_STORE, "readonly");
      const req = tx.objectStore(KEY_STORE).get(slot);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch { return null; }
}

const MAX_CACHE_BYTES = 50 * 1024 * 1024;

function enforceCacheQuota(clone) {
  if (!clone || !Array.isArray(clone.posts)) return clone;
  const myTag = clone.identity?.tag || "";
  let serialized = JSON.stringify(clone);
  while (serialized.length * 2 > MAX_CACHE_BYTES && clone.posts.length > 40) {
    let dropIdx = -1;
    for (let i = clone.posts.length - 1; i >= 0; i--) {
      const p = clone.posts[i];
      if (p && !p.bm && !p.pinned && p.tag !== myTag) { dropIdx = i; break; }
    }
    if (dropIdx === -1) break;
    clone.posts.splice(dropIdx, 1);
    serialized = JSON.stringify(clone);
  }
  return clone;
}

function sanitizeStateForDisk(state) {
  const clone = JSON.parse(JSON.stringify(state));
  if (clone && clone.identity) delete clone.identity.seedWords;
  delete clone.dmDraftFile;
  delete clone.draftMedia;
  return enforceCacheQuota(clone);
}

export async function loadLocalState() {
  try {
    const db = await openDb();
    const val = await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
    if (val) { if (val.identity && val.identity.seedWords) delete val.identity.seedWords; return stripDemoPosts(val); }
    const legacyRaw = localStorage.getItem(LEGACY_KEY);
    if (legacyRaw) {
      const clean = sanitizeStateForDisk(JSON.parse(legacyRaw));
      await saveLocalState(clean);
      localStorage.removeItem(LEGACY_KEY);
      return clean;
    }
    return null;
  } catch { return null; }
}

export async function saveLocalState(state) {
  try {
    const clean = sanitizeStateForDisk(state);
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(clean, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) { console.warn("IndexedDB save warning", e); }
}
