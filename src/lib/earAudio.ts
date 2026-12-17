import { getAudioContext, midiToFreq } from './audio';

/** 播放一个单音（triangle + 包络） */
export function playNote(midi: number, duration = 0.9, delaySec = 0, gainPeak = 0.28): void {
  const ctx = getAudioContext();
  const t0 = ctx.currentTime + 0.03 + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(midiToFreq(midi), t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(duration, 0.1));
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

/** 三音叠加（带极轻微的扫弦错开，听感更像吉他和弦） */
export function playChord(midis: number[], duration = 1.4): void {
  midis.forEach((m, i) => playNote(m, duration, i * 0.015, 0.2));
}

/** 先后播放两个音（上行音程） */
export function playIntervalSeq(rootMidi: number, topMidi: number): void {
  playNote(rootMidi, 0.7, 0, 0.28);
  playNote(topMidi, 0.9, 0.75, 0.28);
}