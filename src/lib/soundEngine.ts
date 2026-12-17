import { VisualPreset } from '../types/reel';

interface GrooveProfile {
  bpm: number;
  notes: number[];
  wave: OscillatorType;
  bassFreq: number;
}

const GROOVES: Record<VisualPreset, GrooveProfile> = {
  'tokyo-rain': { bpm: 84, notes: [261.63, 311.13, 392.0, 466.16], wave: 'sine', bassFreq: 130.81 },
  'espresso-craft': { bpm: 92, notes: [293.66, 349.23, 440.0, 523.25], wave: 'triangle', bassFreq: 146.83 },
  'skate-golden': { bpm: 112, notes: [329.63, 392.0, 493.88, 587.33], wave: 'sawtooth', bassFreq: 164.81 },
  'synth-studio': { bpm: 118, notes: [220.0, 261.63, 329.63, 440.0], wave: 'sawtooth', bassFreq: 110.0 },
  'alpine-trail': { bpm: 78, notes: [246.94, 293.66, 369.99, 493.88], wave: 'sine', bassFreq: 123.47 },
  'pottery-wheel': { bpm: 86, notes: [261.63, 329.63, 392.0, 493.88], wave: 'triangle', bassFreq: 130.81 },
  'noir-motion': { bpm: 96, notes: [233.08, 277.18, 349.23, 466.16], wave: 'sine', bassFreq: 116.54 },
  'amber-pulse': { bpm: 105, notes: [293.66, 369.99, 440.0, 554.37], wave: 'triangle', bassFreq: 146.83 },
  'cobalt-drift': { bpm: 100, notes: [246.94, 311.13, 369.99, 493.88], wave: 'sine', bassFreq: 123.47 },
};

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private step = 0;
  private activePreset: VisualPreset | null = null;

  public start(preset: VisualPreset) {
    if (this.activePreset === preset && this.timer !== null) return;
    this.stop();
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.activePreset = preset;
    this.step = 0;
    const profile = GROOVES[preset] || GROOVES['tokyo-rain'];
    const intervalMs = Math.round((60 / profile.bpm / 2) * 1000);

    const tick = () => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const note = profile.notes[this.step % profile.notes.length];

      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = profile.wave;
      osc.frequency.setValueAtTime(note, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(profile.wave === 'sawtooth' ? 920 : 1400, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);

      if (this.step % 4 === 0) {
        const bass = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(profile.bassFreq, now);
        bassGain.gain.setValueAtTime(0.0001, now);
        bassGain.gain.exponentialRampToValueAtTime(0.06, now + 0.02);
        bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        bass.connect(bassGain);
        bassGain.connect(this.ctx.destination);
        bass.start(now);
        bass.stop(now + 0.47);
      }

      this.step += 1;
    };

    tick();
    this.timer = window.setInterval(tick, intervalMs);
  }

  public stop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.activePreset = null;
  }
}

export const soundEngine = new AmbientSoundEngine();
