// 効果音・BGM（Web Audio API でその場で合成。音声ファイルは使用していません）

type Sfx = 'click' | 'confirm' | 'cancel' | 'success' | 'warn' | 'move' | 'text' | 'check' | 'fanfare';

const PREF_KEY = 'fukushi-yougu-monogatari.sound';

class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmNext = 0;
  private lastText = 0;
  enabled = true;

  constructor() {
    try {
      this.enabled = localStorage.getItem(PREF_KEY) !== 'off';
    } catch {
      this.enabled = true;
    }
  }

  /** ユーザー操作の中で一度呼ぶ（ブラウザの自動再生制限対策） */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.5 : 0;
    this.master.connect(this.ctx.destination);
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    try {
      localStorage.setItem(PREF_KEY, on ? 'on' : 'off');
    } catch {
      /* noop */
    }
    if (this.master) this.master.gain.value = on ? 0.5 : 0;
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number): void {
    if (!this.ctx || !this.master) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(vol, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  play(s: Sfx): void {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    switch (s) {
      case 'click':
        this.tone(880, t, 0.05, 'square', 0.08);
        break;
      case 'text': {
        if (t - this.lastText < 0.05) return;
        this.lastText = t;
        this.tone(620, t, 0.025, 'square', 0.03);
        break;
      }
      case 'confirm':
        this.tone(660, t, 0.07, 'square', 0.08);
        this.tone(990, t + 0.07, 0.1, 'square', 0.08);
        break;
      case 'cancel':
        this.tone(440, t, 0.07, 'square', 0.07);
        this.tone(330, t + 0.07, 0.1, 'square', 0.07);
        break;
      case 'check':
        this.tone(784, t, 0.06, 'triangle', 0.12);
        this.tone(1175, t + 0.06, 0.12, 'triangle', 0.12);
        break;
      case 'move':
        [523, 587, 659].forEach((f, i) => this.tone(f, t + i * 0.08, 0.09, 'triangle', 0.1));
        break;
      case 'warn':
        this.tone(196, t, 0.18, 'sawtooth', 0.06);
        this.tone(185, t + 0.2, 0.22, 'sawtooth', 0.06);
        break;
      case 'success':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.09, 0.16, 'square', 0.07));
        break;
      case 'fanfare':
        [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.12, i === 7 ? 0.6 : 0.14, 'square', 0.07));
        [262, 330, 392, 523].forEach((f, i) => this.tone(f, t + i * 0.24, 0.3, 'triangle', 0.1));
        break;
    }
  }

  /** やさしいループBGM（Cメジャーの簡単なフレーズ） */
  startBgm(): void {
    if (!this.ctx || this.bgmTimer !== null) return;
    const melody = [659, 0, 587, 523, 587, 659, 659, 0, 587, 587, 659, 587, 523, 0, 0, 0, 523, 587, 659, 784, 659, 587, 523, 0, 440, 523, 587, 523, 494, 523, 0, 0];
    const bass = [131, 131, 175, 175, 196, 196, 131, 131];
    const beat = 0.26;
    this.bgmNext = this.ctx.currentTime + 0.1;
    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx) return;
      while (this.bgmNext < this.ctx.currentTime + 0.4) {
        if (this.enabled) {
          const m = melody[this.bgmStep % melody.length];
          if (m) this.tone(m, this.bgmNext, beat * 0.9, 'triangle', 0.045);
          if (this.bgmStep % 4 === 0) this.tone(bass[Math.floor(this.bgmStep / 4) % bass.length], this.bgmNext, beat * 3.5, 'sine', 0.06);
        }
        this.bgmStep++;
        this.bgmNext += beat;
      }
    }, 100);
  }

  stopBgm(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const audio = new AudioManager();
