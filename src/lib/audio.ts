type SoundKind =
  | 'click'
  | 'pickup'
  | 'bank'
  | 'dash'
  | 'pulse'
  | 'hit'
  | 'word'
  | 'victory'
  | 'like'
  | 'notify';

let audioCtx: AudioContext | null = null;
let muted = false;

export function isSoundMuted(): boolean {
  return muted;
}

export function setSoundMuted(next: boolean): void {
  muted = next;
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || muted) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainVal = 0.08,
  slideTo?: number,
  delay = 0
): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  }
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSound(kind: SoundKind): void {
  if (muted) return;
  switch (kind) {
    case 'click':
      tone(520, 0.05, 'triangle', 0.05, 620);
      break;
    case 'pickup':
      tone(660, 0.09, 'sine', 0.08, 990);
      break;
    case 'bank':
      tone(523, 0.1, 'triangle', 0.09, 659, 0);
      tone(784, 0.16, 'triangle', 0.09, 1046, 0.07);
      break;
    case 'dash':
      tone(320, 0.11, 'sawtooth', 0.05, 140);
      break;
    case 'pulse':
      tone(220, 0.22, 'sine', 0.1, 85);
      break;
    case 'hit':
      tone(140, 0.16, 'square', 0.07, 65);
      break;
    case 'word':
      tone(587, 0.08, 'triangle', 0.08, 880, 0);
      tone(880, 0.14, 'sine', 0.08, 1174, 0.06);
      break;
    case 'like':
      tone(740, 0.08, 'sine', 0.07, 987, 0);
      tone(1108, 0.15, 'sine', 0.07, 1318, 0.07);
      break;
    case 'notify':
      tone(620, 0.09, 'sine', 0.06, 780, 0);
      tone(780, 0.12, 'sine', 0.06, 932, 0.08);
      break;
    case 'victory':
      tone(523, 0.12, 'triangle', 0.09, undefined, 0);
      tone(659, 0.12, 'triangle', 0.09, undefined, 0.1);
      tone(784, 0.14, 'triangle', 0.09, undefined, 0.2);
      tone(1046, 0.28, 'triangle', 0.11, undefined, 0.31);
      break;
  }
}
