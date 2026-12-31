const MAGIC_0 = 0x50;
const MAGIC_1 = 0x48;
const HEADER_LEN = 6;

function pickBucketSize(totalNeeded) {
  if (totalNeeded <= 512) return 512;
  if (totalNeeded <= 2048) return 2048;
  if (totalNeeded <= 8192) return 8192;
  return Math.ceil(totalNeeded / 8192) * 8192;
}

export function padBytes(plainU8) {
  const src = plainU8 instanceof Uint8Array ? plainU8 : new Uint8Array(plainU8 || 0);
  const bucket = pickBucketSize(HEADER_LEN + src.length);
  const out = new Uint8Array(bucket);
  out[0] = MAGIC_0;
  out[1] = MAGIC_1;
  const view = new DataView(out.buffer);
  view.setUint32(2, src.length, false);
  out.set(src, HEADER_LEN);
  const padLen = bucket - HEADER_LEN - src.length;
  if (padLen > 0) {
    crypto.getRandomValues(out.subarray(HEADER_LEN + src.length));
  }
  return out;
}

export function unpadBytes(decU8) {
  const buf = decU8 instanceof Uint8Array ? decU8 : new Uint8Array(decU8 || 0);
  if (buf.length >= HEADER_LEN && buf[0] === MAGIC_0 && buf[1] === MAGIC_1) {
    const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const len = view.getUint32(2, false);
    if (HEADER_LEN + len <= buf.length) {
      return buf.subarray(HEADER_LEN, HEADER_LEN + len);
    }
  }
  return buf;
}
