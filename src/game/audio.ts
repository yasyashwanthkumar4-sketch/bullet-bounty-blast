let ctx: AudioContext | null = null;
let muted = false;

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setMuted(m: boolean) {
  muted = m;
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType = "square",
  vol = 0.12,
  slideTo?: number,
  delay = 0,
) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur: number, vol = 0.15) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(g).connect(c.destination);
  src.start();
}

export const sfx = {
  unlockAudio: () => ac(),
  click: () => tone(660, 0.06, "square", 0.06),
  fire: () => {
    tone(880, 0.18, "sawtooth", 0.12, 160);
    noise(0.12, 0.08);
  },
  bounce: () => tone(420 + Math.random() * 220, 0.05, "square", 0.07),
  portal: () => tone(300, 0.25, "sine", 0.12, 1200),
  hit: () => {
    tone(200, 0.22, "sawtooth", 0.16, 60);
    noise(0.25, 0.18);
  },
  win: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "triangle", 0.12, undefined, i * 0.1));
  },
  lose: () => {
    [330, 262, 196].forEach((f, i) => tone(f, 0.25, "sawtooth", 0.1, undefined, i * 0.12));
  },
  coin: () => {
    tone(988, 0.08, "square", 0.1);
    tone(1319, 0.12, "square", 0.1, undefined, 0.08);
  },
};
