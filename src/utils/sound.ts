let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  return audioCtx;
}

export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

export function playTick(progress = 0): void {
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  // Pitch rises subtly as the rolling slows toward winner lock
  const baseFreq = 520 + Math.min(1, Math.max(0, progress)) * 340;
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(baseFreq, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.042);

  gain.gain.setValueAtTime(0.085, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.05);
}

export function playWinnerFanfare(): void {
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  // Bright major arpeggio + held chord (C5 -> E5 -> G5 -> C6)
  const notes = [
    { freq: 523.25, start: 0, dur: 0.22, vol: 0.14 },
    { freq: 659.25, start: 0.09, dur: 0.22, vol: 0.14 },
    { freq: 783.99, start: 0.18, dur: 0.28, vol: 0.15 },
    { freq: 1046.5, start: 0.28, dur: 0.75, vol: 0.17 },
    // Harmony bed
    { freq: 523.25, start: 0.28, dur: 0.75, vol: 0.09 },
    { freq: 659.25, start: 0.28, dur: 0.75, vol: 0.09 },
    { freq: 783.99, start: 0.28, dur: 0.75, vol: 0.09 },
    // Sparkle overtone
    { freq: 1318.5, start: 0.42, dur: 0.55, vol: 0.08 },
    { freq: 1567.98, start: 0.52, dur: 0.65, vol: 0.07 },
  ];

  notes.forEach(({ freq, start, dur, vol }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = start >= 0.42 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now + start);

    gain.gain.setValueAtTime(0.001, now + start);
    gain.gain.linearRampToValueAtTime(vol, now + start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + start);
    osc.stop(now + start + dur + 0.02);
  });
}

export function playRedrawSound(): void {
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const tones = [
    { freq: 440, start: 0, dur: 0.12 },
    { freq: 330, start: 0.1, dur: 0.18 },
  ];

  tones.forEach(({ freq, start, dur }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + start);
    gain.gain.setValueAtTime(0.08, now + start);
    gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + start);
    osc.stop(now + start + dur + 0.02);
  });
}
