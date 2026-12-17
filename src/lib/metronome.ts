import { ClickSound } from '../types';
import { getAudioContext } from './audio';

export const MIN_BPM = 40;
export const MAX_BPM = 200;

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.1;
const BEATS_PER_BAR = 4;

export function clampBpm(bpm: number): number {
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));
}

export interface MetronomeStartOptions {
  bpm: number;
  /** 预备拍数量（0 或 4） */
  countIn: number;
  sound: ClickSound;
}

/**
 * Web Audio 节拍器：lookahead 25ms + 提前 100ms 调度，避免 setInterval 漂移。
 * 4/4 拍，第 1 拍重音；可带 4 拍预备拍。
 */
export class MetronomeEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private nextNoteTime = 0;
  private beatInBar = 0;
  private countInBeats = 0;
  private countInLeft = 0;
  private bpm = 80;
  private sound: ClickSound = 'click';
  private runningFlag = false;
  private beatTimers = new Set<number>();

  /** 节拍回调：beat 为小节内拍序号（0-3，0 为重音），isCountIn 表示是否预备拍 */
  onBeat?: (beat: number, isCountIn: boolean) => void;

  get isRunning(): boolean {
    return this.runningFlag;
  }

  get currentBpm(): number {
    return this.bpm;
  }

  start(opts: MetronomeStartOptions): void {
    this.stop();
    const ctx = getAudioContext();
    this.ctx = ctx;
    this.bpm = clampBpm(opts.bpm);
    this.sound = opts.sound;
    this.beatInBar = 0;
    this.countInBeats = Math.max(0, Math.floor(opts.countIn));
    this.countInLeft = this.countInBeats;
    this.nextNoteTime = ctx.currentTime + 0.08;
    this.runningFlag = true;
    this.timer = window.setInterval(this.tick, LOOKAHEAD_MS);
    this.tick();
  }

  stop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.beatTimers.forEach((id) => window.clearTimeout(id));
    this.beatTimers.clear();
    this.runningFlag = false;
    this.countInLeft = 0;
  }

  setBpm(bpm: number): void {
    this.bpm = clampBpm(bpm);
  }

  setSound(sound: ClickSound): void {
    this.sound = sound;
  }

  private tick = (): void => {
    const ctx = this.ctx;
    if (!ctx || !this.runningFlag) return;
    while (this.nextNoteTime < ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      let beat = 0;
      let isCountIn = false;
      if (this.countInLeft > 0) {
        isCountIn = true;
        beat = (this.countInBeats - this.countInLeft) % BEATS_PER_BAR;
        this.countInLeft -= 1;
      } else {
        beat = this.beatInBar;
        this.beatInBar = (this.beatInBar + 1) % BEATS_PER_BAR;
      }
      this.playClick(this.nextNoteTime, beat === 0);
      this.fireBeat(this.nextNoteTime, beat, isCountIn);
      this.nextNoteTime += 60 / this.bpm;
    }
  };

  private fireBeat(time: number, beat: number, isCountIn: boolean): void {
    const cb = this.onBeat;
    if (!cb) return;
    const ctx = this.ctx;
    if (!ctx) return;
    const delay = Math.max(0, (time - ctx.currentTime) * 1000);
    const id = window.setTimeout(() => {
      this.beatTimers.delete(id);
      if (this.runningFlag) cb(beat, isCountIn);
    }, delay);
    this.beatTimers.add(id);
  }

  private playClick(time: number, accent: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (this.sound === 'click') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(accent ? 1200 : 800, time);
      gain.gain.setValueAtTime(accent ? 0.32 : 0.2, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.03);
      osc.connect(gain).connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.05);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(accent ? 640 : 480, time);
      osc.frequency.exponentialRampToValueAtTime(accent ? 320 : 240, time + 0.05);
      gain.gain.setValueAtTime(accent ? 0.5 : 0.32, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
      osc.connect(gain).connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.09);
    }
  }
}