// Tiny WebAudio synth: no audio files, every cue is a shaped oscillator.
// The context is created on the first user gesture, as browsers require.

let audioContext = null;
let masterGain = null;

export function ensureAudio() {
  if (audioContext) {
    if (audioContext.state === 'suspended') audioContext.resume();
    return audioContext;
  }
  const Factory = window.AudioContext || window.webkitAudioContext;
  if (!Factory) return null;
  audioContext = new Factory();
  masterGain = audioContext.createGain();
  masterGain.gain.value = 0.16;
  masterGain.connect(audioContext.destination);
  return audioContext;
}

function tone({ frequency, endFrequency, seconds, type = 'sine', volume = 1, delay = 0 }) {
  if (!audioContext || !masterGain) return;
  const start = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain).connect(masterGain);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.05);
}

const CUES = {
  step() { tone({ frequency: 180, endFrequency: 120, seconds: 0.07, type: 'triangle', volume: 0.25 }); },
  bump() { tone({ frequency: 90, seconds: 0.09, type: 'square', volume: 0.18 }); },
  click() { tone({ frequency: 660, seconds: 0.05, type: 'triangle', volume: 0.3 }); },
  key() {
    tone({ frequency: 880, seconds: 0.12, type: 'triangle', volume: 0.6 });
    tone({ frequency: 1320, seconds: 0.18, type: 'triangle', volume: 0.6, delay: 0.09 });
  },
  gate() {
    tone({ frequency: 140, endFrequency: 70, seconds: 0.4, type: 'sawtooth', volume: 0.35 });
    tone({ frequency: 523, seconds: 0.25, type: 'triangle', volume: 0.5, delay: 0.22 });
  },
  locked() { tone({ frequency: 220, endFrequency: 160, seconds: 0.14, type: 'square', volume: 0.3 }); },
  trap() {
    tone({ frequency: 1200, endFrequency: 300, seconds: 0.22, type: 'sawtooth', volume: 0.45 });
    tone({ frequency: 110, seconds: 0.25, type: 'square', volume: 0.4, delay: 0.03 });
  },
  flask() { tone({ frequency: 420, endFrequency: 760, seconds: 0.22, type: 'sine', volume: 0.55 }); },
  shard() {
    tone({ frequency: 1046, seconds: 0.14, type: 'sine', volume: 0.55 });
    tone({ frequency: 1568, seconds: 0.2, type: 'sine', volume: 0.45, delay: 0.07 });
  },
  chalk() { tone({ frequency: 900, endFrequency: 500, seconds: 0.08, type: 'triangle', volume: 0.35 }); },
  flare() { tone({ frequency: 300, endFrequency: 1400, seconds: 0.35, type: 'sawtooth', volume: 0.22 }); },
  rope() { tone({ frequency: 700, endFrequency: 240, seconds: 0.3, type: 'triangle', volume: 0.45 }); },
  compass() {
    tone({ frequency: 740, seconds: 0.12, type: 'sine', volume: 0.5 });
    tone({ frequency: 988, seconds: 0.16, type: 'sine', volume: 0.5, delay: 0.1 });
  },
  win() {
    [523, 659, 784, 1046].forEach((frequency, index) => {
      tone({ frequency, seconds: 0.32, type: 'triangle', volume: 0.6, delay: index * 0.13 });
    });
  },
  fail() {
    tone({ frequency: 330, endFrequency: 110, seconds: 0.7, type: 'triangle', volume: 0.55 });
  },
};

export function playCues(state) {
  if (state.muted) {
    state.events = [];
    return;
  }
  for (const cue of state.events) {
    if (CUES[cue]) CUES[cue]();
  }
  state.events = [];
}
