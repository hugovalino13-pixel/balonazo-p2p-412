export type SoundEventType =
  | 'jump'
  | 'kick_light'
  | 'kick_heavy'
  | 'powerShot'
  | 'comeback'
  | 'post'
  | 'collision'
  | 'bounce'
  | 'whistle'
  | 'goal'
  | 'victory';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private captureQueue: SoundEventType[] | null = null;

  public startCapture() {
    this.captureQueue = [];
  }

  public stopCapture(): SoundEventType[] {
    const out = this.captureQueue ?? [];
    this.captureQueue = null;
    return out;
  }

  private recordEvent(event: SoundEventType) {
    if (this.captureQueue && this.captureQueue.length < 16) {
      this.captureQueue.push(event);
    }
  }

  public playEvent(event: SoundEventType) {
    switch (event) {
      case 'jump':
        this.playJump();
        break;
      case 'kick_light':
        this.playKick(0.85);
        break;
      case 'kick_heavy':
        this.playKick(1.25);
        break;
      case 'powerShot':
        this.playPowerShot();
        break;
      case 'comeback':
        this.playComebackUnlock();
        break;
      case 'post':
        this.playPostClang();
        break;
      case 'collision':
        this.playCollision();
        break;
      case 'bounce':
        this.playBounce();
        break;
      case 'whistle':
        this.playWhistle();
        break;
      case 'goal':
        this.playGoal();
        break;
      case 'victory':
        this.playVictory();
        break;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (enabled) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick() {
    this.playTone(520, 740, 0.06, 'square', 0.06);
  }

  public playJump() {
    this.recordEvent('jump');
    this.playTone(190, 440, 0.12, 'square', 0.07);
  }

  public playKick(intensity = 1) {
    this.recordEvent(intensity >= 1.1 ? 'kick_heavy' : 'kick_light');
    const vol = Math.min(0.18, 0.08 + intensity * 0.06);
    this.playTone(165, 55, 0.1, 'triangle', vol);
    this.playTone(300, 110, 0.06, 'square', vol * 0.45);
  }

  public playPowerShot() {
    this.recordEvent('powerShot');
    if (!this.sfxEnabled) return;
    this.playTone(140, 45, 0.28, 'sawtooth', 0.18);
    this.playTone(520, 1280, 0.22, 'square', 0.12);
    this.playTone(880, 220, 0.26, 'triangle', 0.11, 0.04);
  }

  public playComebackUnlock() {
    this.recordEvent('comeback');
    if (!this.sfxEnabled) return;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.14, 'square', 0.09, idx * 0.07);
    });
  }

  public playPostClang() {
    this.recordEvent('post');
    this.playTone(720, 680, 0.18, 'square', 0.1);
    this.playTone(1120, 990, 0.14, 'triangle', 0.08, 0.01);
  }

  public playCollision() {
    this.recordEvent('collision');
    this.playTone(115, 48, 0.09, 'sawtooth', 0.08);
  }

  public playCrowdCheer() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const bufferSize = Math.floor(ctx.sampleRate * 0.55);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 920;
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.56);
  }

  public playBounce() {
    this.recordEvent('bounce');
    this.playTone(130, 80, 0.06, 'sine', 0.05);
  }

  public playWhistle() {
    this.recordEvent('whistle');
    if (!this.sfxEnabled) return;
    this.playTone(1750, 1820, 0.18, 'sine', 0.07);
    this.playTone(1820, 1700, 0.16, 'sine', 0.07, 0.2);
  }

  public playGoal() {
    this.recordEvent('goal');
    if (!this.sfxEnabled) return;
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((freq, i) => {
      this.playTone(freq, freq, 0.16, 'square', 0.1, i * 0.085);
    });
    this.playTone(1046.5, 1046.5, 0.35, 'triangle', 0.12, 0.36);
    this.playCrowdCheer();
  }

  public playVictory() {
    this.recordEvent('victory');
    if (!this.sfxEnabled) return;
    const melody = [523.25, 659.25, 783.99, 659.25, 783.99, 1046.5];
    melody.forEach((freq, i) => {
      this.playTone(freq, freq, i === melody.length - 1 ? 0.45 : 0.14, 'square', 0.1, i * 0.11);
    });
    this.playCrowdCheer();
  }

  public playUnlock() {
    if (!this.sfxEnabled) return;
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq, 0.18, 'triangle', 0.1, i * 0.09);
    });
  }

  private startMusicLoop() {
    if (this.musicTimer !== null) return;
    const bassPattern = [130.81, 130.81, 164.81, 196.0, 146.83, 146.83, 174.61, 196.0];
    const leadPattern = [523.25, 0, 659.25, 587.33, 523.25, 783.99, 659.25, 0];

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const step = this.musicStep % bassPattern.length;
      this.musicStep += 1;

      const now = ctx.currentTime;
      const bassFreq = bassPattern[step];
      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(bassFreq, now);
      bGain.gain.setValueAtTime(0.032, now);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      bOsc.connect(bGain);
      bGain.connect(ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.2);

      const leadFreq = leadPattern[step];
      if (leadFreq > 0) {
        const lOsc = ctx.createOscillator();
        const lGain = ctx.createGain();
        lOsc.type = 'square';
        lOsc.frequency.setValueAtTime(leadFreq, now);
        lGain.gain.setValueAtTime(0.018, now);
        lGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        lOsc.connect(lGain);
        lGain.connect(ctx.destination);
        lOsc.start(now);
        lOsc.stop(now + 0.16);
      }
    }, 210);
  }

  private stopMusicLoop() {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
