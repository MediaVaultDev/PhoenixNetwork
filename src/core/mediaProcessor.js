export async function getGifLoopDurationMs(blob) {
  try {
    const buf = new Uint8Array(await blob.arrayBuffer());
    let totalCs = 0, frames = 0;
    for (let i = 13; i < buf.length - 6; i++) {
      if (buf[i] === 0x21 && buf[i + 1] === 0xF9 && buf[i + 2] === 0x04) {
        const delayCs = buf[i + 4] | (buf[i + 5] << 8);
        totalCs += (delayCs < 2 ? 10 : delayCs);
        frames++;
        i += 7;
      }
    }
    if (!frames) return 3000;
    return Math.min(Math.max(totalCs * 10, 1500), 15000);
  } catch (_) { return 3000; }
}

const MAX_VIDEO_SEC = 60;
const FAST_VIDEO_BYTES = 12 * 1024 * 1024;
const MAX_HEAVY_GIF_BYTES = 15 * 1024 * 1024;

export async function stripGifMetadataBlob(file) {
  const raw = await file.arrayBuffer();
  const buf = new Uint8Array(raw);
  if (buf.length < 13 || buf[0] !== 0x47 || buf[1] !== 0x49 || buf[2] !== 0x46) return file;
  let hasMeta = false;
  for (let k = 13; k < buf.length - 2; k++) {
    if (buf[k] === 0x21 && (buf[k + 1] === 0xFE || buf[k + 1] === 0xFF)) { hasMeta = true; break; }
  }
  if (!hasMeta) return new Blob([raw], { type: "image/gif" });
  const parts = [];
  const skipSub = (pos) => { while (pos < buf.length) { const sz = buf[pos++]; if (!sz) break; pos += sz; } return pos; };
  const copySub = (pos) => { const st = pos; while (pos < buf.length) { const sz = buf[pos++]; if (!sz) break; pos += sz; } parts.push(buf.subarray(st, pos)); return pos; };
  const packed = buf[10], gctLen = (packed & 0x80) ? 3 * (1 << ((packed & 0x07) + 1)) : 0;
  let i = Math.min(13 + gctLen, buf.length);
  parts.push(buf.subarray(0, i));
  while (i < buf.length) {
    const b = buf[i];
    if (b === 0x3B) { parts.push(buf.subarray(i, i + 1)); break; }
    if (b === 0x2C) {
      const st = i;
      const lp = i + 9 < buf.length ? buf[i + 9] : 0;
      const lctLen = (lp & 0x80) ? 3 * (1 << ((lp & 0x07) + 1)) : 0;
      i = Math.min(i + 11 + lctLen, buf.length);
      parts.push(buf.subarray(st, i));
      i = copySub(i);
    } else if (b === 0x21 && i + 1 < buf.length) {
      const lbl = buf[i + 1];
      if (lbl === 0xFE) { i = skipSub(i + 2); }
      else if (lbl === 0xFF) {
        const isNetscape = i + 14 <= buf.length && String.fromCharCode(...buf.slice(i + 3, i + 14)) === "NETSCAPE2.0";
        if (isNetscape) { parts.push(buf.subarray(i, i + 2)); i = copySub(i + 2); }
        else { i = skipSub(i + 2); }
      } else { parts.push(buf.subarray(i, i + 2)); i = copySub(i + 2); }
    } else { parts.push(buf.subarray(i, i + 1)); i++; }
  }
  return new Blob(parts, { type: "image/gif" });
}

function stripMp4MetadataBoxes(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  if (bytes.length < 16) return arrayBuffer;
  const view = new DataView(arrayBuffer);
  const readType = (o) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  if (readType(4) !== "ftyp") return arrayBuffer;
  const filterRange = (start, end) => {
    const chunks = [];
    let pos = start;
    while (pos + 8 <= end) {
      let sz = view.getUint32(pos), hdr = 8;
      if (sz === 1 && pos + 16 <= end) { sz = Number(view.getBigUint64(pos + 8)); hdr = 16; }
      else if (sz === 0) { sz = end - pos; }
      if (sz < hdr || pos + sz > end) return [bytes.subarray(start, end)];
      const type = readType(pos + 4);
      if (type === "udta" || type === "meta") { pos += sz; continue; }
      if (type === "moov" || type === "trak" || type === "mdia" || type === "minf" || type === "stbl") {
        const inner = filterRange(pos + hdr, pos + sz);
        const innerLen = inner.reduce((a, b) => a + b.length, 0);
        const newBox = new Uint8Array(8 + innerLen);
        new DataView(newBox.buffer).setUint32(0, 8 + innerLen);
        newBox.set(bytes.subarray(pos + 4, pos + 8), 4);
        let w = 8;
        for (const c of inner) { newBox.set(c, w); w += c.length; }
        chunks.push(newBox);
      } else { chunks.push(bytes.subarray(pos, pos + sz)); }
      pos += sz;
    }
    return chunks;
  };
  try {
    const cleaned = filterRange(0, bytes.length);
    const out = new Uint8Array(cleaned.reduce((a, b) => a + b.length, 0));
    let off = 0;
    for (const c of cleaned) { out.set(c, off); off += c.length; }
    return out.buffer;
  } catch (_) { return arrayBuffer; }
}

function scoreCanvasSharpness(ctx, w, h) {
  const data = ctx.getImageData(0, 0, w, h).data;
  const gray = new Float32Array(w * h);
  let sum = 0;
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    gray[i] = lum;
    sum += lum;
  }
  const mean = sum / gray.length;
  if (mean < 18 || mean > 242) return -1;
  let lapVar = 0, count = 0;
  for (let y = 1; y < h - 1; y += 2) {
    for (let x = 1; x < w - 1; x += 2) {
      const idx = y * w + x;
      const lap = 4 * gray[idx] - gray[idx - 1] - gray[idx + 1] - gray[idx - w] - gray[idx + w];
      lapVar += lap * lap;
      count++;
    }
  }
  return count ? (lapVar / count) : 0;
}

export async function extractBestPosterDataUrl(videoBlob, maxSide = 640) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(videoBlob);
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    const cleanup = (res) => { try { URL.revokeObjectURL(url); } catch (_) {} resolve(res); };
    v.onerror = () => cleanup("");
    v.onloadedmetadata = async () => {
      const dur = Math.min(Number(v.duration) || 1, MAX_VIDEO_SEC);
      const scale = Math.min(1, maxSide / Math.max(v.videoWidth || 640, v.videoHeight || 360));
      const cw = Math.max(16, Math.round((v.videoWidth || 640) * scale));
      const ch = Math.max(16, Math.round((v.videoHeight || 360) * scale));
      const canvas = document.createElement("canvas");
      canvas.width = cw; canvas.height = ch;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const ratios = dur > 1.5 ? [0.12, 0.28, 0.45, 0.62, 0.78] : [0.2];
      let bestScore = -2, bestUrl = "";
      for (const r of ratios) {
        const targetTime = Math.min(Math.max(0.05, dur * r), Math.max(0.05, dur - 0.05));
        await new Promise((seekRes) => {
          const to = setTimeout(seekRes, 450);
          v.onseeked = () => { clearTimeout(to); seekRes(); };
          try { v.currentTime = targetTime; } catch (_) { clearTimeout(to); seekRes(); }
        });
        try {
          ctx.drawImage(v, 0, 0, cw, ch);
          const sc = scoreCanvasSharpness(ctx, cw, ch);
          if (sc > bestScore || !bestUrl) { bestScore = sc; bestUrl = canvas.toDataURL("image/jpeg", 0.78); }
        } catch (_) {}
      }
      cleanup(bestUrl);
    };
  });
}

export async function extractGifPosterDataUrl(gifBlob, maxSide = 640) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(gifBlob);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width || 480, img.height || 360));
      const c = document.createElement("canvas");
      c.width = Math.max(16, Math.round(img.width * scale));
      c.height = Math.max(16, Math.round(img.height * scale));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL("image/jpeg", 0.78);
      URL.revokeObjectURL(url);
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(""); };
    img.src = url;
  });
}

async function transcodeAndTrimVideo(file, onProgress) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.playsInline = true; v.preload = "auto"; v.src = url;
    v.onerror = () => { URL.revokeObjectURL(url); reject(new Error("video_load_error")); };
    v.onloadedmetadata = async () => {
      const origDur = Number(v.duration) || 1;
      const targetDur = Math.min(origDur, MAX_VIDEO_SEC);
      const scale = Math.min(1, 720 / Math.max(v.videoWidth || 720, v.videoHeight || 720));
      const w = Math.max(16, Math.round((v.videoWidth || 720) * scale) & ~1);
      const h = Math.max(16, Math.round((v.videoHeight || 720) * scale) & ~1);
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d");
      const stream = canvas.captureStream(30);
      try {
        const vStream = v.captureStream ? v.captureStream() : (v.mozCaptureStream ? v.mozCaptureStream() : null);
        if (vStream) vStream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
      } catch (_) {}
      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus") ? "video/webm;codecs=vp9,opus" : (MediaRecorder.isTypeSupported("video/webm") ? "video/webm" : "video/mp4");
      const chunks = [];
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1200000 });
      rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
      rec.onstop = () => { URL.revokeObjectURL(url); resolve({ blob: new Blob(chunks, { type: mime.split(";")[0] }), durationSec: Math.round(targetDur) }); };
      let rafId = 0;
      const drawLoop = () => {
        if (v.paused || v.ended || v.currentTime >= targetDur) return;
        ctx.drawImage(v, 0, 0, w, h);
        if (onProgress) onProgress(Math.min(99, Math.round((v.currentTime / targetDur) * 100)));
        rafId = requestAnimationFrame(drawLoop);
      };
      v.currentTime = 0;
      rec.start(250);
      await v.play();
      drawLoop();
      const stopTimer = setInterval(() => {
        if (v.ended || v.currentTime >= targetDur) {
          clearInterval(stopTimer); cancelAnimationFrame(rafId); v.pause();
          if (rec.state !== "inactive") rec.stop();
        }
      }, 120);
    };
  });
}

export async function prepareMediaForPost(file, onProgress = null) {
  if (file.type === "image/gif") {
    if (file.size > MAX_HEAVY_GIF_BYTES) throw new Error("gif_too_large");
    const cleanBlob = await stripGifMetadataBlob(file);
    if (cleanBlob.size <= 700 * 1024) {
      const dataUrl = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(cleanBlob); });
      return { mode: "inline", dataUrl, mime: "image/gif" };
    }
    const poster = await extractGifPosterDataUrl(cleanBlob);
    const loopMs = await getGifLoopDurationMs(cleanBlob);
    return { mode: "p2p", blob: cleanBlob, mime: "image/gif", poster, durationSec: 0, loopMs };
  }
  if (file.type.startsWith("video/")) {
    const meta = await new Promise((res, rej) => {
      const u = URL.createObjectURL(file);
      const v = document.createElement("video");
      v.preload = "metadata"; v.src = u;
      v.onloadedmetadata = () => { const d = Number(v.duration) || 0; URL.revokeObjectURL(u); res({ duration: d }); };
      v.onerror = () => { URL.revokeObjectURL(u); rej(new Error("bad_video")); };
    });
    if (file.size <= FAST_VIDEO_BYTES && meta.duration > 0 && meta.duration <= MAX_VIDEO_SEC) {
      const cleanBuf = stripMp4MetadataBoxes(await file.arrayBuffer());
      const cleanBlob = new Blob([cleanBuf], { type: file.type || "video/mp4" });
      const poster = await extractBestPosterDataUrl(cleanBlob);
      if (onProgress) onProgress(100);
      return { mode: "p2p", blob: cleanBlob, mime: cleanBlob.type, poster, durationSec: Math.round(meta.duration) };
    }
    const { blob, durationSec } = await transcodeAndTrimVideo(file, onProgress);
    const poster = await extractBestPosterDataUrl(blob);
    if (onProgress) onProgress(100);
    return { mode: "p2p", blob, mime: blob.type, poster, durationSec };
  }
  return null;
}
