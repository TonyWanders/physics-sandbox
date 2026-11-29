// Tiny synthesised sounds, made with WebAudio at run time. No audio files,
// so the game stays fully offline. Everything is guarded: no sound, no crash.
let ctx = null;
let muted = false;

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  } catch {
    // Sound is garnish; a failure never stops the game.
  }
}

function noise(dur, vol, lowpass) {
  const ac = audio();
  if (!ac) return;
  try {
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start();
  } catch {
    // Sound is garnish; a failure never stops the game.
  }
}

/** A dull thud, scaled by impact strength. */
export function thud(strength) {
  const v = Math.min(0.5, 0.08 + strength * 0.02);
  tone(90 + Math.min(60, strength * 2), 0.12, 'sine', v, 55);
  noise(0.08, v * 0.5, 400);
}

/** A soft pop when a part spawns. */
export function pop() {
  tone(520, 0.09, 'triangle', 0.18, 880);
}

/** A click for buttons and tools. */
export function click() {
  tone(720, 0.05, 'square', 0.08, 640);
}

/** A wooden crack when a beam snaps. */
export function crack() {
  noise(0.16, 0.35, 1800);
  tone(180, 0.1, 'sawtooth', 0.12, 70);
}

/** A boom for the blast tool. */
export function boom() {
  noise(0.5, 0.5, 900);
  tone(70, 0.45, 'sine', 0.4, 32);
}

/** A little fanfare when a challenge is finished. */
export function fanfare() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => {
    setTimeout(() => tone(n, 0.22, 'triangle', 0.2), i * 110);
  });
}
