const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 285 : 0); }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a, b) => (a && b) ? EXP[LOG[a] + LOG[b]] : 0;

function rsGen(deg) {
  let p = Uint8Array.of(1);
  for (let i = 0; i < deg; i++) {
    const q = Uint8Array.of(1, EXP[i]), r = new Uint8Array(p.length + 1);
    for (let a = 0; a < p.length; a++) for (let b = 0; b < 2; b++) r[a + b] ^= mul(p[a], q[b]);
    p = r;
  }
  return p;
}

function rsRem(data, ecLen) {
  const gen = rsGen(ecLen), res = new Uint8Array(data.length + ecLen);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const c = res[i];
    if (c) for (let j = 0; j < gen.length; j++) res[i + j] ^= mul(gen[j], c);
  }
  return res.slice(data.length);
}

const DATA_CW = Uint16Array.from("0,19,34,55,80,108,136,156,194,232,274,324,370,428,461,523,589,647,721".split(",").map(Number));
const EC  = Uint8Array.from("0,7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30".split(",").map(Number));
const BLK = Uint8Array.from("0,1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6".split(",").map(Number));
const ALN = "||6,18|6,22|6,26|6,30|6,34|6,22,38|6,24,42|6,26,46|6,28,50|6,30,54|6,32,58|6,34,62|6,26,46,66|6,26,48,70|6,26,50,74|6,30,54,78|6,30,56,82".split("|").map(s => s ? s.split(",").map(Number) : Array.of());

export function buildQrSvg(text, size = 210) {
  const raw = new TextEncoder().encode(text);
  let ver = 1;
  while (ver < 18 && (DATA_CW[ver] - (ver >= 10 ? 3 : 2)) < raw.length) ver++;
  const maxB = DATA_CW[ver];
  const hdrBytes = ver >= 10 ? 3 : 2;
  const src = raw.slice(0, maxB - hdrBytes);
  const bits = Array.of(0, 1, 0, 0);
  const lenBits = ver >= 10 ? 16 : 8;
  for (let i = lenBits - 1; i >= 0; i--) bits.push((src.length >> i) & 1);
  for (const b of src) for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1);
  for (let i = 0; i < 4 && bits.length < maxB * 8; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const cw = new Uint8Array(maxB);
  for (let i = 0; i < bits.length / 8; i++) {
    let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | bits[i * 8 + j];
    cw[i] = v;
  }
  for (let i = bits.length / 8, k = 0; i < maxB; i++, k++) cw[i] = (k % 2 === 0) ? 0xEC : 0x11;

  const blocks = BLK[ver], ecPer = EC[ver];
  const baseLen = Math.floor(maxB / blocks), extraBlocks = maxB % blocks, shortBlocks = blocks - extraBlocks;
  const dB = Array.of(), eB = Array.of();
  let off = 0;
  for (let b = 0; b < blocks; b++) {
    const len = baseLen + (b >= shortBlocks ? 1 : 0);
    const sl = cw.slice(off, off + len);
    off += len;
    dB.push(sl); eB.push(rsRem(sl, ecPer));
  }
  const stream = Array.of();
  for (let i = 0; i < baseLen + 1; i++) {
    for (let b = 0; b < blocks; b++) if (i < dB[b].length) stream.push(dB[b][i]);
  }
  for (let i = 0; i < ecPer; i++) for (let b = 0; b < blocks; b++) stream.push(eB[b][i]);

  const n = 17 + ver * 4;
  const mat = Array.from({ length: n }, () => new Uint8Array(n));
  const res = Array.from({ length: n }, () => new Uint8Array(n));
  const setM = (r, c, v) => { if (r >= 0 && r < n && c >= 0 && c < n) { mat[r][c] = v ? 1 : 0; res[r][c] = 1; } };

  const finder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      const on = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
      setM(r0 + r, c0 + c, on);
    }
  };
  finder(0, 0); finder(0, n - 7); finder(n - 7, 0);

  for (const r of ALN[ver]) for (const c of ALN[ver]) {
    if (res[r][c]) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++)
      setM(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
  }
  for (let i = 8; i < n - 8; i++) { setM(6, i, i % 2 === 0); setM(i, 6, i % 2 === 0); }
  setM(n - 8, 8, 1);

  if (ver >= 7) {
    let vBits = ver << 12, rem = vBits;
    for (let i = 17; i >= 12; i--) if ((rem >> i) & 1) rem ^= (0x1F25 << (i - 12));
    vBits |= rem;
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >> i) & 1;
      const a = Math.floor(i / 3), b = n - 11 + (i % 3);
      setM(a, b, bit); setM(b, a, bit);
    }
  }

  const fmt = 0x77C4;
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >> (14 - i)) & 1;
    if (i < 6) setM(8, i, bit); else if (i === 6) setM(8, 7, bit); else if (i === 7) setM(8, 8, bit); else if (i === 8) setM(7, 8, bit); else setM(14 - i, 8, bit);
    if (i < 7) setM(n - 1 - i, 8, bit); else setM(8, n - 15 + i, bit);
  }

  let bi = 0, up = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < n; step++) {
      const r = up ? n - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (res[r][c]) continue;
        const bit = bi < stream.length * 8 ? (stream[bi >> 3] >> (7 - (bi & 7))) & 1 : 0;
        bi++;
        mat[r][c] = ((r + c) % 2 === 0) ? (bit ^ 1) : bit;
      }
    }
    up = !up;
  }

  let rects = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (mat[r][c]) rects += '<rect x="' + (c + 4) + '" y="' + (r + 4) + '" width="1" height="1"/>';
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + (n + 8) + ' ' + (n + 8) + '" shape-rendering="crispEdges" style="background:#FFFFFF;border-radius:8px;padding:4px;display:block"><g fill="#0B0F19">' + rects + '</g></svg>';
}
