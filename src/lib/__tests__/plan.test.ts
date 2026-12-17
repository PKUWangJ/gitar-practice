import { describe, expect, it } from 'vitest';
import { AppState, DEFAULT_SETTINGS, ExerciseState } from '../../types';
import { generatePlan, splitMinutes, RELAX_ID, ALLOCATION, flattenPlan } from '../plan';
import { addDays, dayIndex } from '../date';
import { REPERTOIRE_ORDER, RHYTHM_ORDER } from '../../data/curriculum';

function makeState(patch: Partial<AppState> = {}): AppState {
  return {
    version: 1,
    profile: null,
    exerciseStates: {},
    logs: [],
    practiceDays: [],
    repertoire: {},
    settings: { ...DEFAULT_SETTINGS },
    ...patch,
  };
}

function st(patch: Partial<ExerciseState> = {}): ExerciseState {
  return { bpmIndex: 0, cleanStreak: 0, mastered: false, history: [], ...patch };
}

function blockOf(state: AppState, duration: 15 | 30 | 45, today: string, key: string) {
  const plan = generatePlan(duration, state, today);
  const block = plan.blocks.find((b) => b.key === key);
  if (!block) throw new Error(`missing block ${key}`);
  return block;
}

describe('splitMinutes', () => {
  it('按权重拆分并保证总和等于 total', () => {
    expect(splitMinutes([2, 3], 5)).toEqual([2, 3]);
    expect(splitMinutes([2, 3], 3)).toEqual([1, 2]);
    expect(splitMinutes([2, 3], 2)).toEqual([1, 1]);
    expect(splitMinutes([3, 4], 7)).toEqual([3, 4]);
    expect(splitMinutes([4, 4], 8)).toEqual([4, 4]);
    expect(splitMinutes([4], 12)).toEqual([12]);
  });

  it('total 小于项数时仍满足总和等于 total', () => {
    const out = splitMinutes([2, 3, 4], 2);
    expect(out.reduce((a, b) => a + b, 0)).toBe(2);
    expect(out.every((x) => x >= 0)).toBe(true);
  });

  it('每项至少 1 分钟', () => {
    const out = splitMinutes([2, 3, 4], 4);
    expect(out.reduce((a, b) => a + b, 0)).toBe(4);
    expect(out.every((x) => x >= 1)).toBe(true);
  });

  it('边界：空权重 / total 为 0', () => {
    expect(splitMinutes([], 10)).toEqual([]);
    expect(splitMinutes([1], 0)).toEqual([0]);
  });

  it('任意权重与总分钟下总和严格相等且每项 ≥ 1（total ≥ 项数）', () => {
    const cases: [number[], number][] = [
      [[2, 3, 4], 9],
      [[2, 3, 4], 10],
      [[2, 3, 4], 11],
      [[3, 4, 5], 7],
      [[1, 1, 1, 1], 13],
      [[5, 4, 3], 6],
    ];
    for (const [weights, total] of cases) {
      const out = splitMinutes(weights, total);
      expect(out.reduce((a, b) => a + b, 0)).toBe(total);
      expect(out.every((x) => x >= 1)).toBe(true);
    }
  });
});

describe('generatePlan · 时长分配', () => {
  it('三档时长的模块分配与总时长正确', () => {
    const state = makeState();
    for (const duration of [15, 30, 45] as const) {
      const plan = generatePlan(duration, state, '2026-12-17');
      expect(plan.totalMinutes).toBe(duration);
      expect(plan.durationMin).toBe(duration);
      expect(plan.date).toBe('2026-12-17');
      expect(plan.blocks.reduce((s, b) => s + b.minutes, 0)).toBe(duration);
      for (const block of plan.blocks) {
        expect(block.minutes).toBe(ALLOCATION[duration][block.key]);
        expect(block.items.reduce((s, it) => s + it.minutes, 0)).toBe(block.minutes);
        expect(block.items.every((it) => it.minutes >= 1)).toBe(true);
        expect(block.items.length).toBeGreaterThan(0);
      }
    }
  });

  it('15 分钟没有放松模块；30 / 45 分钟以 RELAX 收尾', () => {
    const state = makeState();
    const p15 = generatePlan(15, state, '2026-12-17');
    expect(p15.blocks.map((b) => b.key)).toEqual(['warmup', 'technique', 'repertoire', 'rhythmEar']);

    const p30 = generatePlan(30, state, '2026-12-17');
    const last30 = p30.blocks[p30.blocks.length - 1];
    expect(last30.key).toBe('relax');
    expect(last30.items).toEqual([{ exerciseId: RELAX_ID, minutes: 2, block: 'relax' }]);

    const p45 = generatePlan(45, state, '2026-12-17');
    const last45 = p45.blocks[p45.blocks.length - 1];
    expect(last45.key).toBe('relax');
    expect(last45.items).toEqual([{ exerciseId: RELAX_ID, minutes: 5, block: 'relax' }]);
  });

  it('flattenPlan 展开顺序与模块顺序一致', () => {
    const state = makeState();
    const flat = flattenPlan(generatePlan(30, state, '2026-12-17'));
    expect(flat.map((f) => f.item.exerciseId)).toEqual(['W1', 'W2', 'P1.1', 'S1', 'R1', RELAX_ID]);
    expect(flat[0].blockTitle).toBe('热身');
  });
});

describe('generatePlan · 首日计划', () => {
  it('2026-12-17（奇数日）30 分钟：W1+W2 / P1.1 / S1 / R1 / RELAX', () => {
    const plan = generatePlan(30, makeState(), '2026-12-17');
    expect(plan.blocks.map((b) => b.key)).toEqual(['warmup', 'technique', 'repertoire', 'rhythmEar', 'relax']);

    const warmup = plan.blocks[0];
    expect(warmup.items).toEqual([
      { exerciseId: 'W1', minutes: 2, block: 'warmup' },
      { exerciseId: 'W2', minutes: 3, block: 'warmup' },
    ]);

    const tech = plan.blocks[1];
    expect(tech.items).toEqual([{ exerciseId: 'P1.1', minutes: 10, block: 'technique' }]);

    const rep = plan.blocks[2];
    expect(rep.items).toEqual([{ exerciseId: 'S1', minutes: 8, block: 'repertoire', reason: '新曲目' }]);

    const rhythmEar = plan.blocks[3];
    expect(rhythmEar.items).toEqual([{ exerciseId: 'R1', minutes: 5, block: 'rhythmEar' }]);
  });

  it('15 分钟首日：热身按权重拆为 1 + 2 分钟', () => {
    const plan = generatePlan(15, makeState(), '2026-12-18');
    const warmup = plan.blocks[0];
    expect(warmup.items.map((i) => i.exerciseId)).toEqual(['W1', 'W3']);
    expect(warmup.items.map((i) => i.minutes)).toEqual([1, 2]);
    const flat = flattenPlan(plan);
    expect(flat.map((f) => f.item.exerciseId)).toEqual(['W1', 'W3', 'P1.1', 'S1', 'E1']);
  });

  it('偶数日（2026-12-18）：热身 W1+W3，节奏 / 耳训为耳训 E1', () => {
    const plan = generatePlan(30, makeState(), '2026-12-18');
    expect(plan.blocks[0].items.map((i) => i.exerciseId)).toEqual(['W1', 'W3']);
    expect(plan.blocks[0].items.map((i) => i.minutes)).toEqual([2, 3]);
    expect(plan.blocks[3].items.map((i) => i.exerciseId)).toEqual(['E1']);
    expect(plan.blocks[3].items[0].minutes).toBe(5);
  });

  it('45 分钟首日：技术 15 / 曲目 12 / 节奏 8 / 放松 5', () => {
    const plan = generatePlan(45, makeState(), '2026-12-17');
    expect(plan.blocks.map((b) => [b.key, b.minutes])).toEqual([
      ['warmup', 5],
      ['technique', 15],
      ['repertoire', 12],
      ['rhythmEar', 8],
      ['relax', 5],
    ]);
    expect(plan.blocks[1].items[0].minutes).toBe(15);
    expect(plan.blocks[2].items[0].minutes).toBe(12);
    expect(plan.blocks[3].items[0].minutes).toBe(8);
  });
});

describe('generatePlan · 昨日复习', () => {
  const reviewState = () =>
    makeState({
      exerciseStates: { R1: st({ mastered: true }), R2: st() },
      logs: [
        {
          id: 'log-1',
          date: '2026-12-17',
          durationMin: 30,
          exercises: [{ exerciseId: 'R2', bpm: 70, cleanTakes: 1, minutes: 4 }],
        },
      ],
    });

  it('≥30 分钟且昨天练过未掌握：追加 3 分钟复习并调整主项分钟', () => {
    const tech = blockOf(reviewState(), 30, '2026-12-18', 'technique');
    expect(tech.items.map((i) => i.exerciseId)).toEqual(['P1.1', 'R2']);
    expect(tech.items[0].minutes).toBe(7);
    expect(tech.items[1]).toMatchObject({ minutes: 3, reason: '昨日复习' });
    expect(tech.items.reduce((s, i) => s + i.minutes, 0)).toBe(10);
  });

  it('15 分钟不追加昨日复习', () => {
    const tech = blockOf(reviewState(), 15, '2026-12-18', 'technique');
    expect(tech.items.map((i) => i.exerciseId)).toEqual(['P1.1']);
    expect(tech.items[0].minutes).toBe(7);
  });

  it('昨日的练习与今日主项（节奏日 R2 本身）重复时不追加', () => {
    // 2026-12-17 为奇数日：R1 已掌握 → 今日节奏项为 R2，与昨日复习候选重复 → 排除
    const tech = blockOf(reviewState(), 30, '2026-12-17', 'technique');
    expect(tech.items.map((i) => i.exerciseId)).toEqual(['P1.1']);
    expect(tech.items[0].minutes).toBe(10);
  });

  it('已掌握或非技术/电吉他/节奏类的昨日练习不作为复习项', () => {
    const state = makeState({
      exerciseStates: { R1: st({ mastered: true }), R2: st({ mastered: true }) },
      logs: [
        {
          id: 'log-1',
          date: '2026-12-17',
          durationMin: 30,
          exercises: [
            { exerciseId: 'R2', bpm: 90, cleanTakes: 3, minutes: 4 },
            { exerciseId: 'W2', bpm: 70, cleanTakes: 1, minutes: 3 },
            { exerciseId: 'E1', bpm: 0, cleanTakes: 0, minutes: 5 },
          ],
        },
      ],
    });
    const tech = blockOf(state, 30, '2026-12-18', 'technique');
    expect(tech.items.map((i) => i.exerciseId)).toEqual(['P1.1']);
  });
});

describe('generatePlan · 电吉他预备替换 1/3', () => {
  const masteredTechnique = ['P1.1', 'P1.2', 'P1.3', 'P1.4', 'P2.1', 'P2.2', 'P2.3', 'P2.4', 'P3.1', 'P3.2'];
  const electricState = () => {
    const exerciseStates: Record<string, ExerciseState> = {};
    for (const id of masteredTechnique) exerciseStates[id] = st({ mastered: true });
    exerciseStates.R1 = st({ mastered: true });
    exerciseStates.R2 = st({ mastered: true });
    return makeState({ exerciseStates });
  };

  it('P3.1 与 R2 均掌握后解锁 G1；30 分钟：主项 7 + 电吉他 3', () => {
    const tech = blockOf(electricState(), 30, '2026-12-18', 'technique');
    expect(tech.items.map((i) => i.exerciseId)).toEqual(['P3.3', 'G1']);
    expect(tech.items[0].minutes).toBe(7);
    expect(tech.items[1]).toMatchObject({ minutes: 3, reason: '电吉他预备' });
    expect(tech.items.reduce((s, i) => s + i.minutes, 0)).toBe(10);
  });

  it('45 分钟：主项 10 + 电吉他 5', () => {
    const tech = blockOf(electricState(), 45, '2026-12-18', 'technique');
    expect(tech.items.map((i) => i.exerciseId)).toEqual(['P3.3', 'G1']);
    expect(tech.items.map((i) => i.minutes)).toEqual([10, 5]);
  });

  it('15 分钟：主项 5 + 电吉他 2', () => {
    const tech = blockOf(electricState(), 15, '2026-12-18', 'technique');
    expect(tech.items.map((i) => i.exerciseId)).toEqual(['P3.3', 'G1']);
    expect(tech.items.map((i) => i.minutes)).toEqual([5, 2]);
  });

  it('仅 P3.1 掌握而 R2 未掌握时，G1 不解锁', () => {
    const state = electricState();
    delete state.exerciseStates.R2;
    const tech = blockOf(state, 30, '2026-12-18', 'technique');
    expect(tech.items.map((i) => i.exerciseId)).toEqual(['P3.3']);
    expect(tech.items[0].minutes).toBe(10);
  });
});

describe('generatePlan · 曲目间隔复习', () => {
  it('到期曲目标注「到期复习」', () => {
    const state = makeState({
      exerciseStates: { S1: st() },
      repertoire: { S1: { stage: 1, lastPracticed: '2026-12-16' } }, // 2 天后到期 = 2026-12-18
    });
    const rep = blockOf(state, 30, '2026-12-18', 'repertoire');
    expect(rep.items).toEqual([{ exerciseId: 'S1', minutes: 8, block: 'repertoire', reason: '到期复习' }]);
    // 未到期日（12-17）不标注到期，仍是继续练习
    const repBefore = blockOf(state, 30, '2026-12-17', 'repertoire');
    expect(repBefore.items[0]).toMatchObject({ exerciseId: 'S1', reason: '继续练习' });
  });

  it('到期 1 首时补入当前新曲目（S2 需 S1 已掌握才解锁）', () => {
    const state = makeState({
      exerciseStates: { S1: st({ mastered: true }) },
      repertoire: { S1: { stage: 1, lastPracticed: '2026-12-16' } },
    });
    const rep = blockOf(state, 30, '2026-12-18', 'repertoire');
    expect(rep.items).toEqual([
      { exerciseId: 'S1', minutes: 4, block: 'repertoire', reason: '到期复习' },
      { exerciseId: 'S2', minutes: 4, block: 'repertoire', reason: '新曲目' },
    ]);
  });

  it('继续练习（有记录但未到期、未掌握）', () => {
    const state = makeState({
      exerciseStates: { S1: st() },
      repertoire: { S1: { stage: 0, lastPracticed: '2026-12-17' } }, // 2026-12-18 到期
    });
    const rep = blockOf(state, 30, '2026-12-17', 'repertoire');
    expect(rep.items).toEqual([{ exerciseId: 'S1', minutes: 8, block: 'repertoire', reason: '继续练习' }]);
  });

  it('全部掌握且无到期：取最早到期的 1 首巩固', () => {
    const exerciseStates: Record<string, ExerciseState> = {};
    for (const id of REPERTOIRE_ORDER) exerciseStates[id] = st({ mastered: true });
    const state = makeState({
      exerciseStates,
      repertoire: {
        S1: { stage: 2, lastPracticed: '2026-12-15' }, // +4 = 12-19
        S2: { stage: 1, lastPracticed: '2026-12-16' }, // +2 = 12-18
        S3: { stage: 0, lastPracticed: '2026-12-17' }, // +1 = 12-18
        S4: { stage: 3, lastPracticed: '2026-12-12' }, // +7 = 12-19
      },
    });
    const rep = blockOf(state, 30, '2026-12-17', 'repertoire');
    expect(rep.items).toEqual([{ exerciseId: 'S2', minutes: 8, block: 'repertoire', reason: '巩固' }]);
  });
});

describe('generatePlan · 节奏 / 耳训轮换', () => {
  it('奇数日节奏：R1 掌握后轮到 R2', () => {
    const state = makeState({ exerciseStates: { R1: st({ mastered: true }) } });
    const block = blockOf(state, 30, '2026-12-17', 'rhythmEar');
    expect(block.items.map((i) => i.exerciseId)).toEqual(['R2']);
  });

  it('偶数日耳训：E1 掌握后轮到 E2', () => {
    const state = makeState({ exerciseStates: { E1: st({ mastered: true }) } });
    const block = blockOf(state, 30, '2026-12-18', 'rhythmEar');
    expect(block.items.map((i) => i.exerciseId)).toEqual(['E2']);
  });

  it('全部节奏掌握后按 dayIndex 轮换巩固', () => {
    const exerciseStates: Record<string, ExerciseState> = {};
    for (const id of RHYTHM_ORDER) exerciseStates[id] = st({ mastered: true });
    const state = makeState({ exerciseStates });
    const today = '2026-12-17';
    const expected = RHYTHM_ORDER[Math.abs(dayIndex(today)) % RHYTHM_ORDER.length];
    expect(blockOf(state, 30, today, 'rhythmEar').items[0].exerciseId).toBe(expected);
  });

  it('三档时长下所有项的分钟之和恒等于总时长（含已掌握状态）', () => {
    const exerciseStates: Record<string, ExerciseState> = {};
    for (const id of RHYTHM_ORDER) exerciseStates[id] = st({ mastered: true });
    for (const id of REPERTOIRE_ORDER) exerciseStates[id] = st({ mastered: true });
    const state = makeState({
      exerciseStates,
      repertoire: {
        S1: { stage: 0, lastPracticed: '2026-12-16' },
        S2: { stage: 0, lastPracticed: '2026-12-16' },
      },
    });
    for (const d of [15, 30, 45] as const) {
      for (const day of ['2026-12-17', '2026-12-18', '2026-12-19', addDays('2026-12-17', 5)]) {
        const plan = generatePlan(d, state, day);
        const flat = flattenPlan(plan);
        expect(flat.reduce((s, f) => s + f.item.minutes, 0)).toBe(d);
        expect(plan.totalMinutes).toBe(d);
        expect(flat.every((f) => f.item.minutes >= 1)).toBe(true);
      }
    }
  });
});