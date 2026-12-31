const ALLOWED_HOSTS = ["youtube.com", "https://youtube.com", "https://youtube.com", "x.com", "https://x.com", "twitter.com", "https://twitter.com", "t.me", "telegram.me", "tiktok.com", "https://tiktok.com", "https://tiktok.com", "github.com", "https://github.com", "substack.com", "https://substack.com"];
const WAVES = [{ max: 48, div: 3.7 }, { max: 43, div: 3.4 }, { max: 29, div: 4.2 }, { max: 53, div: 3.9 }, { max: 37, div: 3.1 }, { max: 31, div: 4.6 }];

function randInt(min, max) {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return min + (arr[0] % (max - min + 1));
}

export function normalizeAnchorUrl(type, rawUrl) {
  let u = String(rawUrl || "").trim();
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  try {
    const p = new URL(u);
    const h = p.hostname.toLowerCase();
    if (!h || h === "localhost" || h === "127.0.0.1" || h.endsWith(".local")) return null;
    if (type === "domain") return "https://" + h + "/.well-known/phoenix.json";
    if (!ALLOWED_HOSTS.includes(h) && !h.endsWith(".substack.com")) return null;
    return p.origin + p.pathname.replace(/\/+$/, "");
  } catch { return null; }
}

export async function buildProofArtifact(type, identity, cleanUrl) {
  const tag = identity?.tag || "#0000";
  const pub = identity?.pubkeyHex || tag;
  if (type === "domain") {
    return JSON.stringify({ protocol: "phoenix-network-v1", tag, pubkeyHex: pub, signPubJwk: identity?.signPubJwk || null, domain: cleanUrl.replace(/^https?:\/\//, "").split("/")[0] });
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("phoenix-anchor-v1:" + pub + ":" + cleanUrl));
  const hex = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return "phx:" + tag + "-" + hex.slice(0, 6);
}

export function initDomainWaveState(now = Date.now()) {
  return { waveIdx: 0, intervalDays: 13, nextCheckMs: now + 13 * 86400000, failCount: 0, lockUntilMs: 0, pendingRetryAfterLock: false };
}

export function advanceDomainWaveSuccess(wState, now = Date.now()) {
  const w = Object.assign(initDomainWaveState(now), wState || {});
  const cur = WAVES[w.waveIdx % WAVES.length];
  let nextDays = w.intervalDays + randInt(1, 9);
  let nextIdx = w.waveIdx;
  if (nextDays >= cur.max) {
    nextDays = Math.max(5, Number((nextDays / cur.div).toFixed(4)));
    nextIdx = (w.waveIdx + randInt(1, WAVES.length - 1)) % WAVES.length;
  }
  return { waveIdx: nextIdx, intervalDays: nextDays, nextCheckMs: now + Math.round(nextDays * 1440) * 60000, failCount: 0, lockUntilMs: 0, pendingRetryAfterLock: false };
}

export function recordCircuitAttemptFail(cbState, isDomain = false, now = Date.now()) {
  const s = Object.assign({ failCount: 0, lockUntilMs: 0, pendingRetryAfterLock: false }, cbState || {});
  s.failCount += 1;
  if (s.failCount >= 5) {
    const pauseSec = 900 + randInt(0, Math.floor(2700 / 14)) * 14;
    s.lockUntilMs = now + pauseSec * 1000;
    s.failCount = 0;
    s.pendingRetryAfterLock = Boolean(isDomain);
  }
  return s;
}

export function getCircuitRemainingMin(cbState, now = Date.now()) {
  if (!cbState || !cbState.lockUntilMs || cbState.lockUntilMs <= now) return 0;
  return Math.max(1, Math.ceil((cbState.lockUntilMs - now) / 60000));
}
