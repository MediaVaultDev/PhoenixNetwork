const http = require("http");
const crypto = require("crypto");
const { subtle } = crypto.webcrypto;

const HOST = "127.0.0.1";
const PORT = 8787;
const NET_ID = "phoenix-alpha-test-v2";
const MAX_FRAME_BYTES = 1024 * 1024;
const MAX_CLIENTS = 10000;
const MAX_CACHE = 5000;
const RATE_LIMIT_PER_MIN = 180;
const MAX_CONNS_PER_IP = 12;
const MAX_META_PER_MIN = 30;
const ipConns = new Map();
const WINDOW_MS = 14 * 86400 * 1000;
const BURN_WINDOW_MS = 50 * 86400 * 1000;
const FILE_CHUNK_WINDOW_MS = 48 * 3600 * 1000;
function getPacketTtl(pkt) { if (!pkt) return WINDOW_MS; if (pkt.type === "account_burn") return BURN_WINDOW_MS; if (pkt.fileId || pkt.type === "dm_file_ack") return FILE_CHUNK_WINDOW_MS; return WINDOW_MS; }

const clients = new Set();
const cache = [];
const seenIds = new Map();
const tagKeys = new Map();

function wsFrame(str) {
  const buf = Buffer.from(str, "utf8");
  const len = buf.length;
  if (len < 126) return Buffer.concat([Buffer.from([0x81, len]), buf]);
  if (len < 65536) {
    const h = Buffer.alloc(4);
    h[0] = 0x81; h[1] = 126; h.writeUInt16BE(len, 2);
    return Buffer.concat([h, buf]);
  }
  const h = Buffer.alloc(10);
  h[0] = 0x81; h[1] = 127; h.writeBigUInt64BE(BigInt(len), 2);
  return Buffer.concat([h, buf]);
}

function parseFrames(buf, onMsg) {
  let off = 0;
  while (off + 2 <= buf.length) {
    const op = buf[off] & 0x0f;
    const masked = (buf[off + 1] & 0x80) !== 0;
    let len = buf[off + 1] & 0x7f;
    let pos = off + 2;
    if (len === 126) { if (pos + 2 > buf.length) break; len = buf.readUInt16BE(pos); pos += 2; }
    else if (len === 127) { if (pos + 8 > buf.length) break; len = Number(buf.readBigUInt64BE(pos)); pos += 8; }
    if (len > MAX_FRAME_BYTES) return null;
    const maskLen = masked ? 4 : 0;
    if (pos + maskLen + len > buf.length) break;
    const payload = Buffer.alloc(len);
    if (masked) {
      const mask = buf.subarray(pos, pos + 4);
      const data = buf.subarray(pos + 4, pos + 4 + len);
      for (let i = 0; i < len; i++) payload[i] = data[i] ^ mask[i % 4];
    } else {
      buf.copy(payload, 0, pos, pos + len);
    }
    off = pos + maskLen + len;
    if (op === 8) return null;
    if (op === 1) onMsg(payload.toString("utf8"));
  }
  return buf.subarray(off);
}

function verifyPowHex(seed, nonce, bits) {
  const hash = crypto.createHash("sha256").update(`${seed}:${nonce}`).digest();
  let zeroBits = 0;
  for (const byte of hash) {
    if (byte === 0) { zeroBits += 8; continue; }
    zeroBits += Math.clz32(byte) - 24;
    break;
  }
  return zeroBits >= bits;
}

async function verifyEcdsaPacket(pkt) {
  if (!pkt.sig || !pkt.pubJwk || !pkt.pubJwk.x || !pkt.pubJwk.y) return false;
  try {
    const rawTag = String(pkt.fromTag || pkt.tag || "").trim().toUpperCase();
    const fp = `${pkt.pubJwk.x}:${pkt.pubJwk.y}`;
    if (rawTag && rawTag !== "#••••" && /^#[0-9A-F]{4}$/.test(rawTag)) {
      const boundFp = tagKeys.get(rawTag);
      if (boundFp && boundFp !== fp) return false;
    }
    const key = await subtle.importKey("jwk", pkt.pubJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const sigBytes = Buffer.from(pkt.sig, "hex");
    const canonical = JSON.stringify({ id: pkt.id, type: pkt.type, fromTag: pkt.fromTag || pkt.tag || "", ts: pkt.ts || 0 });
    const ok = await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sigBytes, Buffer.from(canonical, "utf8"));
    if (ok && rawTag && rawTag !== "#••••" && /^#[0-9A-F]{4}$/.test(rawTag) && !tagKeys.has(rawTag)) {
      tagKeys.set(rawTag, fp);
      if (tagKeys.size > 100000) tagKeys.delete(tagKeys.keys().next().value);
    }
    return ok;
  } catch {
    return false;
  }
}

async function validatePacket(pkt) {
  if (!pkt || typeof pkt !== "object" || typeof pkt.id !== "string" || typeof pkt.type !== "string") return false;
  if (pkt.netId !== NET_ID) return false;
  if (pkt.id.length > 128 || pkt.type.length > 32) return false;
  const now = Date.now();
  if (seenIds.has(pkt.id)) return false;
  if (!pkt.ts || Math.abs(now - Number(pkt.ts)) > 86400000) return false;
  if (pkt.type === "post" && pkt.post && pkt.post.pow && typeof pkt.post.pow.nonce === "number") {
    const seed = `${pkt.post.pubkeyHex || ""}:${pkt.post.text || ""}:${pkt.post.id || ""}`;
    if (!verifyPowHex(seed, pkt.post.pow.nonce, 10)) return false;
  }
  if (!(await verifyEcdsaPacket(pkt))) return false;
  seenIds.set(pkt.id, now);
  if (seenIds.size > 100000) {
    const oldest = seenIds.keys().next().value;
    seenIds.delete(oldest);
  }
  return true;
}

function matchesSub(meta, pkt) {
  const s = meta.sub;
  if (!s) return true;
  const t = pkt.type;
  if (t === "dm" || t === "dm_e2ee" || t === "dm_delete" || t === "dm_clear" || t === "sync_posts_res" || t === "media_chunk_res") {
    return Boolean(s.myTag && pkt.toTag === s.myTag);
  }
  return true;
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: true, netId: NET_ID, clients: clients.size, cached: cache.length }));
});

server.on("upgrade", (req, socket) => {
  if (clients.size >= MAX_CLIENTS) { socket.destroy(); return; }
  const clientIp = String((req.headers["x-forwarded-for"] || "").split(",")[0] || socket.remoteAddress || "unknown").trim();
  const curIpConns = ipConns.get(clientIp) || 0;
  if (curIpConns >= MAX_CONNS_PER_IP) { socket.destroy(); return; }
  ipConns.set(clientIp, curIpConns + 1);
  const key = req.headers["sec-websocket-key"];
  if (!key) { socket.destroy(); return; }
  const accept = crypto.createHash("sha1").update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
  socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n");

  socket.setTimeout(180000);
  socket.on("timeout", () => { try { socket.destroy(); } catch (_) {} });
  const meta = { socket, count: 0, resetAt: Date.now() + 60000, sub: null };
  clients.add(meta);

  let acc = Buffer.alloc(0);
  socket.on("data", (chunk) => {
    acc = Buffer.concat([acc, chunk]);
    if (acc.length > MAX_FRAME_BYTES * 2) { socket.destroy(); return; }
    const next = parseFrames(acc, async (raw) => {
      const now = Date.now();
      try {
        const pkt = JSON.parse(raw);
        if (pkt && pkt.type === "ping") { if (!socket.destroyed) socket.write(wsFrame('{"type":"pong"}')); return; }
        if (now > meta.resetAt) { meta.count = 0; meta.metaCount = 0; meta.resetAt = now + 60000; }
        const maxRate = pkt && pkt.fileId ? 600 : RATE_LIMIT_PER_MIN;
        if (++meta.count > maxRate) return;
        if (pkt && pkt.type === "sub") {
          const tags = new Set(Array.isArray(pkt.tags) ? pkt.tags.slice(0, 2000).map(x => String(x)) : []);
          meta.sub = { myTag: String(pkt.myTag || ""), tags, postId: String(pkt.postId || ""), live: Boolean(pkt.live) };
          for (let i = cache.length - 1; i >= 0; i--) {
            const ttlMs = getPacketTtl(cache[i].pkt);
            if (now - cache[i].ts <= ttlMs && matchesSub(meta, cache[i].pkt) && !socket.destroyed) {
              socket.write(wsFrame(cache[i].raw));
            }
          }
          return;
        }
        if ((pkt.type === "key_req" || pkt.type === "hello") && ++meta.metaCount > MAX_META_PER_MIN) return;
        if (!(await validatePacket(pkt))) return;
        const cleanRaw = JSON.stringify(pkt);
        if (pkt.type === "account_burn" && pkt.fromTag) {
          const bTag = String(pkt.fromTag).trim().toUpperCase();
          for (let j = cache.length - 1; j >= 0; j--) {
            const cp = cache[j].pkt || {};
            const cFrom = String(cp.fromTag || cp.tag || cp.post?.tag || "").trim().toUpperCase();
            if (cFrom === bTag && cp.type !== "account_burn") cache.splice(j, 1);
          }
        }
        if (pkt.type === "dm_file_ack" && pkt.fileId) {
          const fid = String(pkt.fileId);
          for (let j = cache.length - 1; j >= 0; j--) { if (String(cache[j].pkt?.fileId || "") === fid) cache.splice(j, 1); }
          cache.unshift({ ts: now, id: pkt.id, pkt, raw: cleanRaw });
        } else if (pkt.type !== "media_chunk_req" && pkt.type !== "media_chunk_res") { cache.unshift({ ts: now, id: pkt.id, pkt, raw: cleanRaw }); }
        if (cache.length > MAX_CACHE) cache.pop();
        const frame = wsFrame(cleanRaw);
        for (const c of clients) {
          if (c.socket !== socket && !c.socket.destroyed && matchesSub(c, pkt)) {
            c.socket.write(frame);
          }
        }
      } catch {}
    });
    if (next === null) { socket.destroy(); return; }
    acc = next;
  });
  let dropped = false; const drop = () => { if (dropped) return; dropped = true; clients.delete(meta); const c = (ipConns.get(clientIp) || 1) - 1; if (c <= 0) ipConns.delete(clientIp); else ipConns.set(clientIp, c); };
  socket.on("close", drop);
  socket.on("error", drop);
});

server.listen(PORT, HOST, () => {
  console.log(`Phoenix Stealth Relay [${NET_ID}] active on ws://${HOST}:${PORT}`);
});
