// Tiny WebAudio bleeps, synthesized on the spot — no audio files, no
// network. Created lazily on the first user gesture; silent until then,
// and silent in headless screenshot runs where no gesture ever happens.
export function makeAudio() {
  return { ctx: null, muted: false };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
    return audio.ctx;
  } catch {
    return null;
  }
}

export function unlockAudio(audio) {
  const ctx = ensure(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function blip(audio, freq, seconds, type, gain) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain || 0.06, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

export function soundPickup(audio) {
  blip(audio, 660, 0.12, 'triangle', 0.05);
  setTimeout(() => blip(audio, 880, 0.1, 'triangle', 0.04), 70);
}

export function soundDeliver(audio) {
  blip(audio, 520, 0.1, 'sine', 0.05);
  setTimeout(() => blip(audio, 780, 0.14, 'sine', 0.05), 90);
}

export function soundFind(audio) {
  blip(audio, 440, 0.16, 'sine', 0.06);
  setTimeout(() => blip(audio, 660, 0.16, 'sine', 0.05), 120);
  setTimeout(() => blip(audio, 880, 0.22, 'sine', 0.05), 240);
}

export function soundAlarm(audio) {
  blip(audio, 220, 0.25, 'square', 0.035);
  setTimeout(() => blip(audio, 185, 0.3, 'square', 0.035), 200);
}

export function soundScan(audio) {
  blip(audio, 980, 0.3, 'sine', 0.03);
}
