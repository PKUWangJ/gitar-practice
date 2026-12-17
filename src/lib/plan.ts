import {
  AppState,
  BlockKey,
  DailyPlan,
  DurationOption,
  PlanBlock,
  PlanItem,
} from '../types';
import {
  EAR_ORDER,
  ELECTRIC_ORDER,
  EXERCISE_MAP,
  REPERTOIRE_ORDER,
  RHYTHM_ORDER,
  TECHNIQUE_ORDER,
  isUnlocked,
  nextElectric,
  nextInChain,
  requireExercise,
} from '../data/curriculum';
import { addDays, dayIndex, isOddDay } from './date';
import { dueDateOf, dueRepertoire } from './repetition';

export const RELAX_ID = 'RELAX';

export const DURATION_OPTIONS: DurationOption[] = [15, 30, 45];

/** 各时长下的模块分钟分配（见开发说明 4.4） */
export const ALLOCATION: Record<DurationOption, Record<BlockKey, number>> = {
  15: { warmup: 3, technique: 7, repertoire: 3, rhythmEar: 2, relax: 0 },
  30: { warmup: 5, technique: 10, repertoire: 8, rhythmEar: 5, relax: 2 },
  45: { warmup: 5, technique: 15, repertoire: 12, rhythmEar: 8, relax: 5 },
};

export const BLOCK_TITLES: Record<BlockKey, string> = {
  warmup: '热身',
  technique: '技术专项',
  repertoire: '应用 / 曲目',
  rhythmEar: '节奏 / 耳训',
  relax: '放松与记录',
};

/**
 * 按权重把 total 分钟分给若干项：结果全为整数、总和严格等于 total；
 * 只要 total ≥ 项数，每项至少 1 分钟。
 */
export function splitMinutes(weights: number[], total: number): number[] {
  const n = weights.length;
  if (n === 0) return [];
  if (total <= 0) return weights.map(() => 0);
  if (total < n) return weights.map((_, i) => (i < total ? 1 : 0));
  const w = weights.map((x) => Math.max(x, 0.0001));
  const sum = w.reduce((a, b) => a + b, 0);
  const raw = w.map((x) => (x / sum) * total);
  const out = raw.map(Math.floor);
  let rem = total - out.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; k < order.length && rem > 0; k += 1, rem -= 1) {
    out[order[k].i] += 1;
  }
  for (let i = 0; i < n; i += 1) {
    if (out[i] === 0) {
      let j = 0;
      for (let k = 1; k < n; k += 1) {
        if (out[k] > out[j]) j = k;
      }
      if (out[j] > 1) {
        out[j] -= 1;
        out[i] += 1;
      }
    }
  }
  return out;
}

/** 昨日练过、今日仍未掌握、且未出现在今日计划里的练习（优先技术，其次电吉他，再次节奏） */
function findReviewTarget(state: AppState, yesterday: string, exclude: Set<string>): string | null {
  const yLogs = state.logs.filter((l) => l.date === yesterday);
  const seen = new Set<string>();
  const candidates: { id: string; rank: number }[] = [];
  for (const log of yLogs) {
    for (const le of log.exercises) {
      if (seen.has(le.exerciseId)) continue;
      seen.add(le.exerciseId);
      const ex = EXERCISE_MAP[le.exerciseId];
      if (!ex) continue;
      if (ex.category !== 'technique' && ex.category !== 'electric' && ex.category !== 'rhythm') continue;
      if (exclude.has(ex.id)) continue;
      if (state.exerciseStates[ex.id]?.mastered) continue;
      const rank = ex.category === 'technique' ? 0 : ex.category === 'electric' ? 1 : 2;
      candidates.push({ id: ex.id, rank });
    }
  }
  candidates.sort((a, b) => a.rank - b.rank);
  return candidates.length > 0 ? candidates[0].id : null;
}

/**
 * 曲目选择：优先取间隔复习到期曲目（最多 2 首），
 * 未满 2 首时补入当前正在学的新曲目；都没有则取最近到期的曲目巩固。
 */
function pickRepertoire(state: AppState, today: string): { id: string; reason: string }[] {
  const states = state.exerciseStates;
  const unlocked = REPERTOIRE_ORDER.map(requireExercise).filter((ex) => isUnlocked(ex, states));
  const due = dueRepertoire(
    unlocked.map((ex) => ex.id),
    state.repertoire,
    today,
  );
  const picked: { id: string; reason: string }[] = due.slice(0, 2).map((id) => ({ id, reason: '到期复习' }));
  if (picked.length < 2) {
    const current = unlocked.find((ex) => !states[ex.id]?.mastered && !picked.some((p) => p.id === ex.id));
    if (current) {
      picked.push({ id: current.id, reason: states[current.id] ? '继续练习' : '新曲目' });
    }
  }
  if (picked.length === 0) {
    const withEntry = unlocked.filter((ex) => state.repertoire[ex.id]);
    if (withEntry.length > 0) {
      withEntry.sort((a, b) => dueDateOf(state.repertoire[a.id]).localeCompare(dueDateOf(state.repertoire[b.id])));
      picked.push({ id: withEntry[0].id, reason: '巩固' });
    } else if (unlocked.length > 0) {
      picked.push({ id: unlocked[0].id, reason: '巩固' });
    }
  }
  return picked;
}

export function generatePlan(durationMin: DurationOption, state: AppState, today: string): DailyPlan {
  const alloc = ALLOCATION[durationMin];
  const states = state.exerciseStates;
  const dayIdx = dayIndex(today);
  const odd = isOddDay(today);
  const yesterday = addDays(today, -1);
  const blocks: PlanBlock[] = [];

  /* 1. 热身：奇数日 W1 + W2，偶数日 W1 + W3 */
  const warmupIds = odd ? ['W1', 'W2'] : ['W1', 'W3'];
  const warmupMins = splitMinutes(
    warmupIds.map((id) => requireExercise(id).defaultMinutes),
    alloc.warmup,
  );
  const warmupItems: PlanItem[] = warmupIds
    .map((id, i) => ({ exerciseId: id, minutes: warmupMins[i], block: 'warmup' as BlockKey }))
    .filter((it) => it.minutes > 0);
  blocks.push({ key: 'warmup', title: BLOCK_TITLES.warmup, minutes: alloc.warmup, items: warmupItems });

  /* 2. 技术专项（含昨日复习、电吉他预备） */
  const techId = nextInChain(TECHNIQUE_ORDER, states, dayIdx);
  const electricId = nextElectric(states);
  let electricMin = 0;
  if (electricId && alloc.technique >= 4) {
    electricMin = Math.max(1, Math.floor(alloc.technique / 3));
  }
  const oddRhythm = odd ? nextInChain(RHYTHM_ORDER, states, dayIdx) : nextInChain(EAR_ORDER, states, dayIdx);
  const exclude = new Set<string>([techId, oddRhythm]);
  if (electricId) exclude.add(electricId);

  let reviewId: string | null = durationMin >= 30 ? findReviewTarget(state, yesterday, exclude) : null;
  let reviewMin = reviewId ? 3 : 0;
  let mainMin = alloc.technique - electricMin - reviewMin;
  if (mainMin < 1) {
    reviewId = null;
    reviewMin = 0;
    mainMin = alloc.technique - electricMin;
  }
  if (mainMin < 1) {
    electricMin = 0;
    mainMin = alloc.technique;
  }
  const techItems: PlanItem[] = [];
  if (mainMin > 0) techItems.push({ exerciseId: techId, minutes: mainMin, block: 'technique' });
  if (reviewId && reviewMin > 0) {
    techItems.push({ exerciseId: reviewId, minutes: reviewMin, block: 'technique', reason: '昨日复习' });
  }
  if (electricId && electricMin > 0) {
    techItems.push({ exerciseId: electricId, minutes: electricMin, block: 'technique', reason: '电吉他预备' });
  }
  blocks.push({ key: 'technique', title: BLOCK_TITLES.technique, minutes: alloc.technique, items: techItems });

  /* 3. 应用 / 曲目 */
  const repPicks = pickRepertoire(state, today);
  const repMins = splitMinutes(
    repPicks.map((p) => requireExercise(p.id).defaultMinutes),
    alloc.repertoire,
  );
  const repItems: PlanItem[] = repPicks
    .map((p, i) => ({ exerciseId: p.id, minutes: repMins[i], block: 'repertoire' as BlockKey, reason: p.reason }))
    .filter((it) => it.minutes > 0);
  blocks.push({ key: 'repertoire', title: BLOCK_TITLES.repertoire, minutes: alloc.repertoire, items: repItems });

  /* 4. 节奏 / 耳训：奇数日节奏，偶数日耳训 */
  blocks.push({
    key: 'rhythmEar',
    title: BLOCK_TITLES.rhythmEar,
    minutes: alloc.rhythmEar,
    items: [{ exerciseId: oddRhythm, minutes: alloc.rhythmEar, block: 'rhythmEar' }],
  });

  /* 5. 放松与记录 */
  if (alloc.relax > 0) {
    blocks.push({
      key: 'relax',
      title: BLOCK_TITLES.relax,
      minutes: alloc.relax,
      items: [{ exerciseId: RELAX_ID, minutes: alloc.relax, block: 'relax' }],
    });
  }

  const totalMinutes = blocks.reduce((sum, b) => sum + b.minutes, 0);
  return { date: today, durationMin, blocks, totalMinutes };
}

export function flattenPlan(plan: DailyPlan): { item: PlanItem; blockTitle: string }[] {
  return plan.blocks.flatMap((b) => b.items.map((item) => ({ item, blockTitle: b.title })));
}

export function isDurationOption(value: number): value is DurationOption {
  return (DURATION_OPTIONS as number[]).includes(value);
}

export { ELECTRIC_ORDER };