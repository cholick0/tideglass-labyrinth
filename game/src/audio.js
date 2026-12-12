// audio.js — procedural WebAudio sounds for Tideglass Labyrinth.
// No audio files: every sound is a few oscillators and a noise buffer,
// shaped to feel like water, glass, brass and dawn gulls.

export class TideglassAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.ambientNodes = null;
  }

  ensureStarted() {
    if (this.context) {
      if (this.context.state === "suspended") this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.context.destination);
    this.startAmbientWaves();
  }

  startAmbientWaves() {
    // Slow filtered noise = the sea breathing under the glass.
    const ctx = this.context;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    lfo.start();
    this.ambientNodes = { source, lfo };
  }

  tone({ freq, endFreq, type = "sine", seconds = 0.15, gain = 0.2, delay = 0 }) {
    if (!this.context) return;
    const ctx = this.context;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + seconds);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp);
    amp.connect(this.master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  splashStep() {
    // A soft watery tick each time the courier crosses into a new cell.
    this.tone({ freq: 300 + Math.random() * 160, endFreq: 140, type: "sine", seconds: 0.09, gain: 0.05 });
  }

  bumpGlass() {
    // Knocking into a glass wall: a dull crystalline thock.
    this.tone({ freq: 1180, endFreq: 760, type: "triangle", seconds: 0.08, gain: 0.06 });
    this.tone({ freq: 590, endFreq: 420, type: "sine", seconds: 0.1, gain: 0.05 });
  }

  pickUpGem() {
    this.tone({ freq: 1320, type: "sine", seconds: 0.14, gain: 0.12 });
    this.tone({ freq: 1980, type: "sine", seconds: 0.2, gain: 0.1, delay: 0.06 });
  }

  pickUpKey() {
    this.tone({ freq: 880, type: "square", seconds: 0.07, gain: 0.05 });
    this.tone({ freq: 1174, type: "square", seconds: 0.07, gain: 0.05, delay: 0.08 });
    this.tone({ freq: 1568, type: "square", seconds: 0.12, gain: 0.05, delay: 0.16 });
  }

  unlockDoor() {
    this.tone({ freq: 196, endFreq: 98, type: "triangle", seconds: 0.35, gain: 0.16 });
    this.tone({ freq: 784, type: "sine", seconds: 0.25, gain: 0.1, delay: 0.12 });
    this.tone({ freq: 1046, type: "sine", seconds: 0.3, gain: 0.1, delay: 0.2 });
  }

  lockedRattle() {
    for (let i = 0; i < 3; i++) {
      this.tone({ freq: 240 + i * 30, type: "square", seconds: 0.05, gain: 0.05, delay: i * 0.07 });
    }
  }

  compassPulse() {
    this.tone({ freq: 520, endFreq: 1560, type: "sine", seconds: 0.45, gain: 0.1 });
  }

  chalkMark() {
    this.tone({ freq: 2100, endFreq: 1500, type: "triangle", seconds: 0.06, gain: 0.05 });
  }

  tideWarning() {
    this.tone({ freq: 392, type: "sine", seconds: 0.22, gain: 0.09 });
    this.tone({ freq: 392, type: "sine", seconds: 0.22, gain: 0.09, delay: 0.28 });
  }

  winLevel() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((freq, i) =>
      this.tone({ freq, type: "triangle", seconds: 0.4, gain: 0.13, delay: i * 0.11 })
    );
  }

  loseLevel() {
    const notes = [392, 330, 262, 196];
    notes.forEach((freq, i) =>
      this.tone({ freq, type: "sine", seconds: 0.45, gain: 0.12, delay: i * 0.16 })
    );
  }
}
