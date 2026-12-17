export type Category = 'warmup' | 'technique' | 'rhythm' | 'ear' | 'repertoire' | 'electric';

export type Stroke = 'down' | 'up';

export interface TabEvent {
  /** 起始拍（小节内，从 0 开始） */
  t: number;
  /** 时值（拍）：4 全音符 / 2 二分 / 1 四分 / 0.5 八分 / 0.25 十六分 / 1/3 三连音八分 */
  d: number;
  /** 6 位，顺序同 tuning（低音弦在前）；null 表示不弹 */
  frets: (number | null)[];
  stroke?: Stroke;
  label?: string;
}

export interface TabMeasure {
  beats: number;
  events: TabEvent[];
}

export interface TabScore {
  tuning: string[];
  measures: TabMeasure[];
}

export interface EarGameSpec {
  type: 'note' | 'chord' | 'interval';
}

export interface Exercise {
  id: string;
  category: Category;
  title: string;
  level: 1 | 2 | 3 | 4;
  /** 本练习针对的能力点（如曲目的「交替拨弦 · 换弦」），用于在卡片上显示“针对”标签 */
  focus?: string;
  /** 目标（练什么） */
  goal: string;
  /** 动作要点（怎么做） */
  instructions: string[];
  /** 常见错误（避免什么） */
  mistakes: string[];
  tab?: TabScore;
  bpmLadder: number[];
  defaultMinutes: number;
  /** 达标标准（怎么算过关） */
  masteryCriteria: string;
  /** 前置练习 id（全部掌握后解锁） */
  unlockAfter?: string[];
  earGame?: EarGameSpec;
}

export interface ExerciseHistoryPoint {
  date: string;
  bpm: number;
  clean: boolean;
}

export interface ExerciseState {
  bpmIndex: number;
  cleanStreak: number;
  mastered: boolean;
  masteredAt?: string;
  history: ExerciseHistoryPoint[];
  /** 无 BPM 阶梯练习（耳训 / 推弦揉弦）的完成次数 */
  completions?: number;
}

export interface LoggedExercise {
  exerciseId: string;
  bpm: number;
  cleanTakes: number;
  minutes: number;
}

export interface PracticeLog {
  id: string;
  date: string;
  durationMin: number;
  exercises: LoggedExercise[];
  note?: string;
  completed?: boolean;
}

export interface RepetitionEntry {
  stage: number;
  lastPracticed: string;
}

export interface Baseline {
  barre: 'solid' | 'shaky' | 'no';
  strum: 'solid' | 'shaky' | 'no';
  pick: 'often' | 'sometimes' | 'never';
  tabReading: 'yes' | 'basic' | 'no';
  rhythm: 'steady' | 'fair' | 'unsteady';
  /** 试弹任务的自评（可选） */
  trial?: 'good' | 'ok' | 'hard';
}

export interface Profile {
  startedAt: string;
  baseline: Baseline;
}

export type ClickSound = 'click' | 'wood';

export interface Settings {
  metronomeDefaultOn: boolean;
  /** 0 或 4 */
  countInBeats: number;
  clickSound: ClickSound;
  /** 首次进入练习页的 TAB 识谱引导是否已看过 */
  tabGuideSeen?: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  metronomeDefaultOn: true,
  countInBeats: 4,
  clickSound: 'click',
  tabGuideSeen: false,
};

export interface AppState {
  version: number;
  profile: Profile | null;
  exerciseStates: Record<string, ExerciseState>;
  logs: PracticeLog[];
  practiceDays: string[];
  repertoire: Record<string, RepetitionEntry>;
  settings: Settings;
}

export type DurationOption = 15 | 30 | 45;

export type BlockKey = 'warmup' | 'technique' | 'repertoire' | 'rhythmEar' | 'relax';

export interface PlanItem {
  exerciseId: string;
  minutes: number;
  block: BlockKey;
  reason?: string;
}

export interface PlanBlock {
  key: BlockKey;
  title: string;
  minutes: number;
  items: PlanItem[];
}

export interface DailyPlan {
  date: string;
  durationMin: DurationOption;
  blocks: PlanBlock[];
  totalMinutes: number;
}