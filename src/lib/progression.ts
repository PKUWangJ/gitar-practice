import { ExerciseState } from '../types';

export const METRONOME_MIN = 40;
export const METRONOME_MAX = 200;

/** 慢练档位：当前档位的约 75%，四舍五入到 5 的倍数，并限制在节拍器范围内 */
export function slowPracticeBpm(targetBpm: number): number {
  const raw = Math.round((targetBpm * 0.75) / 5) * 5;
  return Math.min(METRONOME_MAX, Math.max(METRONOME_MIN, raw));
}

export type TakeOutcome = 'counted' | 'advance' | 'mastered';

export function emptyExerciseState(): ExerciseState {
  return { bpmIndex: 0, cleanStreak: 0, mastered: false, history: [] };
}

/**
 * 记录一次「干净」：连续 3 次 → 进阶到下一档 BPM；
 * 若已在最高档再连续 3 次 → 标记已掌握。
 */
export function applyCleanTake(
  state: ExerciseState,
  ladder: number[],
  today: string,
): { state: ExerciseState; outcome: TakeOutcome } {
  if (ladder.length === 0) {
    return { state, outcome: 'counted' };
  }
  const idx = Math.min(Math.max(state.bpmIndex, 0), ladder.length - 1);
  const playedBpm = ladder[idx];
  const history = [...state.history, { date: today, bpm: playedBpm, clean: true }];
  const streak = state.cleanStreak + 1;

  if (streak < 3) {
    return {
      state: { ...state, bpmIndex: idx, cleanStreak: streak, history },
      outcome: 'counted',
    };
  }
  if (idx < ladder.length - 1) {
    return {
      state: { ...state, bpmIndex: idx + 1, cleanStreak: 0, history },
      outcome: 'advance',
    };
  }
  if (!state.mastered) {
    return {
      state: { ...state, bpmIndex: idx, cleanStreak: 0, mastered: true, masteredAt: today, history },
      outcome: 'mastered',
    };
  }
  // 已掌握后继续巩固：满 3 次清零连击，不再改变进度
  return {
    state: { ...state, bpmIndex: idx, cleanStreak: 0, history },
    outcome: 'counted',
  };
}

/** 记录一次「未通过」：连击清零，不降档 */
export function applyFailTake(state: ExerciseState, ladder: number[], today: string): ExerciseState {
  if (ladder.length === 0) {
    return { ...state, cleanStreak: 0 };
  }
  const idx = Math.min(Math.max(state.bpmIndex, 0), ladder.length - 1);
  return {
    ...state,
    bpmIndex: idx,
    cleanStreak: 0,
    history: [...state.history, { date: today, bpm: ladder[idx], clean: false }],
  };
}

/** 无 BPM 阶梯的练习（如 G3）：累计完成 3 次即掌握 */
export function applyCompletion(state: ExerciseState, today: string): ExerciseState {
  const completions = (state.completions ?? 0) + 1;
  if (completions >= 3 && !state.mastered) {
    return { ...state, completions, mastered: true, masteredAt: today };
  }
  return { ...state, completions };
}

/** 耳训：完成一组 10 题，正确率 ≥ 80%（≥ 8 题）即掌握 */
export function applyEarRound(
  state: ExerciseState,
  correct: number,
  total: number,
  today: string,
): ExerciseState {
  const completions = (state.completions ?? 0) + 1;
  const passed = total > 0 && correct / total >= 0.8;
  if (passed && !state.mastered) {
    return { ...state, completions, mastered: true, masteredAt: today };
  }
  return { ...state, completions };
}