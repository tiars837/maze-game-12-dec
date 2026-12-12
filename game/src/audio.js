// Emberwick's sound: every noise is synthesised in WebAudio — footsteps on
// stone, a brass key's jingle, the gilded door's creak, a warden's sting —
// so the game ships no audio files and loads nothing from the network.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientNodes = null;
  }

  // Browsers only let audio start from a gesture; call this on first input.
  wake() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.noiseBuffer = this.makeNoise();
  }

  makeNoise() {
    const len = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type, gain, slideTo, delay) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain || 0.15, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, gain, filterFreq, delay) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = filterFreq || 600;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain || 0.1, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(env).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  step(sprinting) {
    this.noise(0.07, sprinting ? 0.055 : 0.032, sprinting ? 900 : 620);
  }

  bump() {
    this.noise(0.09, 0.07, 240);
    this.tone(74, 0.1, "sine", 0.08, 52);
  }

  chalk() {
    this.noise(0.12, 0.05, 2600);
  }

  key() {
    this.tone(1568, 0.16, "triangle", 0.12);
    this.tone(2093, 0.22, "triangle", 0.1, null, 0.07);
    this.tone(2637, 0.3, "sine", 0.07, null, 0.14);
  }

  gate() {
    this.noise(0.35, 0.12, 420);
    this.tone(98, 0.4, "sawtooth", 0.05, 65);
    this.tone(587, 0.25, "triangle", 0.09, null, 0.18);
  }

  locked() {
    this.tone(196, 0.12, "square", 0.05);
    this.noise(0.06, 0.06, 1200);
  }

  gem() {
    this.tone(1319, 0.18, "sine", 0.1);
    this.tone(1760, 0.24, "sine", 0.09, null, 0.06);
    this.tone(2349, 0.34, "sine", 0.07, null, 0.12);
  }

  oil() {
    this.tone(392, 0.16, "sine", 0.1, 523);
    this.tone(659, 0.22, "sine", 0.08, null, 0.09);
    this.noise(0.14, 0.03, 1800);
  }

  compass() {
    this.tone(880, 0.5, "sine", 0.06, 1320);
    this.tone(440, 0.5, "triangle", 0.04, 660);
  }

  alert() {
    this.tone(1175, 0.16, "sawtooth", 0.07, 1568);
    this.tone(1568, 0.2, "sawtooth", 0.06, 1175, 0.13);
  }

  caught() {
    this.noise(0.3, 0.16, 300);
    this.tone(146, 0.45, "sawtooth", 0.1, 73);
    this.tone(110, 0.6, "triangle", 0.09, 55, 0.08);
  }

  post() {
    this.tone(523, 0.3, "triangle", 0.09);
    this.tone(784, 0.4, "triangle", 0.08, null, 0.1);
    this.noise(0.25, 0.03, 2400);
  }

  door() {
    this.noise(0.7, 0.08, 500);
    this.tone(82, 0.8, "sawtooth", 0.05, 123);
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.5, "triangle", 0.1, null, 0.25 + i * 0.13));
  }

  ui() {
    this.tone(740, 0.09, "triangle", 0.07);
  }

  // A low stone-room drone with a slow breathing filter; quiet enough to
  // forget, present enough that silence feels like a held breath.
  startAmbient() {
    if (!this.ctx || this.ambientNodes) return;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = 55;
    const osc2 = this.ctx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.value = 82.5;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 220;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.035;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 70;
    lfo.connect(lfoGain).connect(filter.frequency);
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain).connect(this.master);
    osc.start();
    osc2.start();
    lfo.start();
    this.ambientNodes = [osc, osc2, lfo, gain];
  }
}
