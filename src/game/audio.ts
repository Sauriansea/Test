class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private lastPlayed: Record<string, number> = {};
  private activeVoices = 0;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private canPlay(tag: string, minGapMs: number): boolean {
    const now = performance.now();
    if (this.lastPlayed[tag] && now - this.lastPlayed[tag] < minGapMs) return false;
    this.lastPlayed[tag] = now;
    return true;
  }

  playTone(freq: number, freqEnd: number, duration: number, type: OscillatorType, gainVal: number) {
    if (this.activeVoices >= 10) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    this.activeVoices++;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // already disconnected
      }
    };
    osc.start(now);
    osc.stop(now + duration);
  }

  select() {
    if (!this.canPlay('select', 70)) return;
    this.playTone(580, 740, 0.06, 'square', 0.05);
  }

  order() {
    if (!this.canPlay('order', 80)) return;
    this.playTone(420, 620, 0.08, 'triangle', 0.06);
  }

  buildStart() {
    this.playTone(320, 480, 0.09, 'square', 0.05);
  }

  unitReady() {
    if (!this.canPlay('ready', 300)) return;
    this.playTone(523, 784, 0.14, 'square', 0.06);
  }

  buildingPlaced() {
    this.playTone(180, 110, 0.16, 'sawtooth', 0.08);
  }

  lowPower() {
    if (!this.canPlay('lowpower', 4000)) return;
    this.playTone(260, 140, 0.25, 'sawtooth', 0.07);
  }

  shot(kind: string) {
    if (!this.canPlay(`shot_${kind}`, 75)) return;
    if (kind === 'bullet' || kind === 'autocannon') {
      this.playTone(380, 140, 0.05, 'square', 0.035);
    } else if (kind === 'cannon' || kind === 'mortar' || kind === 'flak') {
      this.playTone(150, 45, 0.14, 'sawtooth', 0.07);
    } else if (kind === 'prism') {
      this.playTone(960, 320, 0.14, 'sine', 0.06);
    } else if (kind === 'tesla') {
      this.playTone(620, 190, 0.15, 'sawtooth', 0.06);
    } else if (kind === 'railgun') {
      this.playTone(1100, 120, 0.16, 'triangle', 0.07);
    } else if (kind === 'acid') {
      this.playTone(260, 95, 0.12, 'sawtooth', 0.05);
    } else if (kind === 'rocket') {
      this.playTone(310, 170, 0.11, 'triangle', 0.05);
    }
  }

  explosion() {
    if (!this.canPlay('exp', 90)) return;
    this.playTone(110, 32, 0.22, 'sawtooth', 0.09);
  }

  victory() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 1.02, 0.18, 'square', 0.07), idx * 120);
    });
  }

  defeat() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    [330, 294, 247, 196].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 0.96, 0.22, 'sawtooth', 0.07), idx * 150);
    });
  }
}

export const sound = new SoundEngine();
