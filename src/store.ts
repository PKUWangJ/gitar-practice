import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  AppState,
  Baseline,
  DEFAULT_SETTINGS,
  ExerciseState,
  PracticeLog,
  Profile,
  Settings,
} from './types';
import { getExercise } from './data/curriculum';
import {
  applyCleanTake,
  applyCompletion,
  applyEarRound,
  applyFailTake,
  emptyExerciseState,
  TakeOutcome,
} from './lib/progression';
import { scheduleEntry } from './lib/repetition';
import { todayStr } from './lib/date';

export const STORAGE_KEY = 'gitar-practice:v1';

export const INITIAL_STATE: AppState = {
  version: 1,
  profile: null,
  exerciseStates: {},
  logs: [],
  practiceDays: [],
  repertoire: {},
  settings: { ...DEFAULT_SETTINGS },
};

export interface CleanTakeResult {
  outcome: TakeOutcome;
  bpmIndex: number;
  streak: number;
  mastered: boolean;
  bpm: number;
}

export interface MasteryResult {
  mastered: boolean;
  newlyMastered: boolean;
}

interface AppStore extends AppState {
  completeOnboarding: (baseline: Baseline) => void;
  recordCleanTake: (exerciseId: string, today: string) => CleanTakeResult;
  recordFailTake: (exerciseId: string, today: string) => void;
  recordEarRound: (exerciseId: string, correct: number, total: number, today: string) => MasteryResult;
  recordCompletion: (exerciseId: string, today: string) => MasteryResult;
  finishSession: (log: PracticeLog) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  markTabGuideSeen: () => void;
  importState: (data: AppState) => void;
  resetAll: () => void;
}

/** 只保留 AppState 的数据字段（供导出 / 持久化使用） */
export function pickAppState(state: AppState): AppState {
  return {
    version: state.version,
    profile: state.profile,
    exerciseStates: state.exerciseStates,
    logs: state.logs,
    practiceDays: state.practiceDays,
    repertoire: state.repertoire,
    settings: state.settings,
  };
}

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      ...INITIAL_STATE,

      completeOnboarding: (baseline) => {
        const today = todayStr();
        const profile: Profile = { startedAt: today, baseline };
        const exerciseStates: Record<string, ExerciseState> = {};
        // 拨片经验丰富 → P1.1 / P1.2 初始档位 +1
        if (baseline.pick === 'often') {
          for (const id of ['P1.1', 'P1.2']) {
            exerciseStates[id] = { ...emptyExerciseState(), bpmIndex: 1 };
          }
        }
        set({ profile, exerciseStates });
      },

      recordCleanTake: (exerciseId, today) => {
        const ex = getExercise(exerciseId);
        const ladder = ex?.bpmLadder ?? [];
        const cur = get().exerciseStates[exerciseId] ?? emptyExerciseState();
        const { state: next, outcome } = applyCleanTake(cur, ladder, today);
        set((s) => ({ exerciseStates: { ...s.exerciseStates, [exerciseId]: next } }));
        return {
          outcome,
          bpmIndex: next.bpmIndex,
          streak: next.cleanStreak,
          mastered: next.mastered,
          bpm: ladder[Math.min(next.bpmIndex, Math.max(ladder.length - 1, 0))] ?? 0,
        };
      },

      recordFailTake: (exerciseId, today) => {
        const ex = getExercise(exerciseId);
        const cur = get().exerciseStates[exerciseId] ?? emptyExerciseState();
        const next = applyFailTake(cur, ex?.bpmLadder ?? [], today);
        set((s) => ({ exerciseStates: { ...s.exerciseStates, [exerciseId]: next } }));
      },

      recordEarRound: (exerciseId, correct, total, today) => {
        const cur = get().exerciseStates[exerciseId] ?? emptyExerciseState();
        const next = applyEarRound(cur, correct, total, today);
        set((s) => ({ exerciseStates: { ...s.exerciseStates, [exerciseId]: next } }));
        return { mastered: next.mastered, newlyMastered: next.mastered && !cur.mastered };
      },

      recordCompletion: (exerciseId, today) => {
        const cur = get().exerciseStates[exerciseId] ?? emptyExerciseState();
        const next = applyCompletion(cur, today);
        set((s) => ({ exerciseStates: { ...s.exerciseStates, [exerciseId]: next } }));
        return { mastered: next.mastered, newlyMastered: next.mastered && !cur.mastered };
      },

      finishSession: (log) => {
        const s = get();
        const repertoire = { ...s.repertoire };
        for (const le of log.exercises) {
          const ex = getExercise(le.exerciseId);
          if (ex?.category === 'repertoire') {
            const success = le.cleanTakes > 0;
            repertoire[ex.id] = scheduleEntry(repertoire[ex.id], success, log.date);
          }
        }
        const practiceDays = s.practiceDays.includes(log.date) ? s.practiceDays : [...s.practiceDays, log.date];
        set({ logs: [...s.logs, log], practiceDays, repertoire });
      },

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      markTabGuideSeen: () => set((s) => ({ settings: { ...s.settings, tabGuideSeen: true } })),

      importState: (data) =>
        set({
          version: data.version,
          profile: data.profile,
          exerciseStates: data.exerciseStates,
          logs: data.logs,
          practiceDays: data.practiceDays,
          repertoire: data.repertoire,
          settings: { ...DEFAULT_SETTINGS, ...data.settings },
        }),

      resetAll: () => set({ ...INITIAL_STATE, settings: { ...DEFAULT_SETTINGS } }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        version: s.version,
        profile: s.profile,
        exerciseStates: s.exerciseStates,
        logs: s.logs,
        practiceDays: s.practiceDays,
        repertoire: s.repertoire,
        settings: s.settings,
      }),
    },
  ),
);