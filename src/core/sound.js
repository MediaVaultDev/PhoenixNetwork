let _ctx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!_ctx) _ctx = new AC();
  if (_ctx.state === 'suspended') {
    try { _ctx.resume(); } catch (_) {}
  }
  return _ctx;
}

export function playRetroChime() {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Классический звонкий пейджер-перезвон конца 90-х (G5 -> C6 -> G6)
    const tones = [
      { freq: 783.99, start: 0.00, dur: 0.065, peak: 0.13 },
      { freq: 1046.50, start: 0.075, dur: 0.065, peak: 0.15 },
      { freq: 1567.98, start: 0.15, dur: 0.14, peak: 0.16 }
    ];
    tones.forEach(({ freq, start, dur, peak }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(peak, now + start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.01);
    });
  } catch (_) {}
}

export function playIncomingSound(state) {
  if (!state || state.dmSound === false) return;
  playRetroChime();
}
