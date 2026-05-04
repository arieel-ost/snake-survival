interface WebkitAudioWindow extends Window {
  webkitAudioContext?: typeof AudioContext;
}

const AudioCtx = window.AudioContext ?? (window as WebkitAudioWindow).webkitAudioContext;
let audioCtx: AudioContext;

function beep(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.12) {
  if (!AudioCtx) return;
  if (!audioCtx) audioCtx = new AudioCtx();
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.value = vol;
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  o.connect(g);
  g.connect(audioCtx.destination);
  o.start();
  o.stop(audioCtx.currentTime + dur);
}

export const eatSound = () => { beep(600, 0.08); setTimeout(() => beep(900, 0.1), 60); };
export const bonusSound = () => { beep(800, 0.08); setTimeout(() => beep(1000, 0.08), 60); setTimeout(() => beep(1200, 0.12), 120); };
export const buffSound = () => { beep(700, 0.06); setTimeout(() => beep(1100, 0.1), 50); setTimeout(() => beep(1400, 0.08), 100); };
export const debuffSound = () => { beep(300, 0.12, 'sawtooth', 0.1); setTimeout(() => beep(180, 0.15, 'sawtooth', 0.08), 80); };
export const dieSound = () => { beep(200, 0.3, 'sawtooth', 0.15); setTimeout(() => beep(120, 0.4, 'sawtooth', 0.1), 150); };
export const waveSound = () => { beep(400, 0.1); setTimeout(() => beep(600, 0.1), 100); setTimeout(() => beep(800, 0.15), 200); };
export const winSound = () => { [0, 100, 200, 300, 400].forEach((d, i) => setTimeout(() => beep(500 + i * 150, 0.15, 'square', 0.1), d)); };
export const bombTickSound = () => { beep(100, 0.05, 'sine', 0.06); };
export const shootSound = () => { beep(1200, 0.04, 'sine', 0.06); };
export const hitSound = () => { beep(400, 0.06, 'triangle', 0.08); };
export const killSound = () => { beep(500, 0.06); setTimeout(() => beep(800, 0.08), 40); };
export const weaponSound = () => { beep(600, 0.06); setTimeout(() => beep(900, 0.06), 50); setTimeout(() => beep(1200, 0.08), 100); };
export const healSound = () => { beep(500, 0.08, 'sine', 0.1); setTimeout(() => beep(700, 0.1, 'sine', 0.08), 80); setTimeout(() => beep(900, 0.12, 'sine', 0.06), 160); };
export const enemyShootSound = () => { beep(250, 0.06, 'sawtooth', 0.05); };
