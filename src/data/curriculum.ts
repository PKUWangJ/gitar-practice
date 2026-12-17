import { Exercise, ExerciseState } from '../types';
import { EXERCISES, EXERCISE_MAP } from './exercises';

export { EXERCISES, EXERCISE_MAP };

export const WARMUP_IDS = ['W1', 'W2', 'W3'];

export const TECHNIQUE_ORDER = [
  'P1.1',
  'P1.2',
  'P1.3',
  'P1.4',
  'P2.1',
  'P2.2',
  'P2.3',
  'P2.4',
  'P3.1',
  'P3.2',
  'P3.3',
  'P3.4',
  'P4.1',
  'P4.2',
  'P4.3',
  'P4.4',
];

export const RHYTHM_ORDER = ['R1', 'R2', 'R3', 'R4', 'R5'];

export const EAR_ORDER = ['E1', 'E2', 'E3'];

export const REPERTOIRE_ORDER = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'];

export const ELECTRIC_ORDER = ['G1', 'G2', 'G3'];

export function getExercise(id: string): Exercise | undefined {
  return EXERCISE_MAP[id];
}

export function requireExercise(id: string): Exercise {
  const ex = EXERCISE_MAP[id];
  if (!ex) throw new Error(`未知练习：${id}`);
  return ex;
}

/** 前置练习全部掌握后解锁；无 unlockAfter 的练习默认解锁 */
export function isUnlocked(ex: Exercise, states: Record<string, ExerciseState>): boolean {
  if (!ex.unlockAfter || ex.unlockAfter.length === 0) return true;
  return ex.unlockAfter.every((id) => !!states[id]?.mastered);
}

/**
 * 线性课程链：取第一个已解锁且未掌握的练习；
 * 若全部已掌握，则按 dayIndex 在已解锁项中轮换（保持巩固）。
 */
export function nextInChain(ids: string[], states: Record<string, ExerciseState>, dayIndex: number): string {
  const all = ids.map(requireExercise);
  const unlocked = all.filter((ex) => isUnlocked(ex, states));
  const fresh = unlocked.find((ex) => !states[ex.id]?.mastered);
  if (fresh) return fresh.id;
  const pool = unlocked.length > 0 ? unlocked : all;
  return pool[Math.abs(dayIndex) % pool.length].id;
}

/** 电吉他预备：返回第一个已解锁且未掌握的练习；未解锁或全部掌握时返回 null */
export function nextElectric(states: Record<string, ExerciseState>): string | null {
  const unlocked = ELECTRIC_ORDER.map(requireExercise).filter((ex) => isUnlocked(ex, states));
  const fresh = unlocked.find((ex) => !states[ex.id]?.mastered);
  return fresh ? fresh.id : null;
}