import { describe, expect, it } from 'vitest';
import { ExerciseState } from '../../types';
import {
  applyCleanTake,
  applyCompletion,
  applyEarRound,
  applyFailTake,
  emptyExerciseState,
  METRONOME_MAX,
  METRONOME_MIN,
  slowPracticeBpm,
} from '../progression';

const LADDER = [60, 70, 80];

function make(patch: Partial<ExerciseState> = {}): ExerciseState {
  return { ...emptyExerciseState(), ...patch };
}

describe('applyCleanTake', () => {
  it('第 1、2 次干净：计数 +1，不进阶，并写入 history', () => {
    const first = applyCleanTake(make(), LADDER, '2026-12-17');
    expect(first.outcome).toBe('counted');
    expect(first.state.cleanStreak).toBe(1);
    expect(first.state.bpmIndex).toBe(0);
    expect(first.state.mastered).toBe(false);
    expect(first.state.history).toEqual([{ date: '2026-12-17', bpm: 60, clean: true }]);

    const second = applyCleanTake(first.state, LADDER, '2026-12-17');
    expect(second.outcome).toBe('counted');
    expect(second.state.cleanStreak).toBe(2);
    expect(second.state.bpmIndex).toBe(0);
    expect(second.state.history).toHaveLength(2);
  });

  it('连续 3 次干净：进阶到下一档 BPM，连击清零', () => {
    const res = applyCleanTake(make({ cleanStreak: 2, bpmIndex: 0 }), LADDER, '2026-12-18');
    expect(res.outcome).toBe('advance');
    expect(res.state.bpmIndex).toBe(1);
    expect(res.state.cleanStreak).toBe(0);
    expect(res.state.mastered).toBe(false);
    expect(res.state.history).toEqual([{ date: '2026-12-18', bpm: 60, clean: true }]);
  });

  it('中间档位进阶后继续记录下一档的 BPM', () => {
    const res = applyCleanTake(make({ cleanStreak: 2, bpmIndex: 1 }), LADDER, '2026-12-19');
    expect(res.outcome).toBe('advance');
    expect(res.state.bpmIndex).toBe(2);
    expect(res.state.history[0].bpm).toBe(70);
  });

  it('最高档连续 3 次干净：标记已掌握', () => {
    const res = applyCleanTake(make({ cleanStreak: 2, bpmIndex: 2 }), LADDER, '2026-12-20');
    expect(res.outcome).toBe('mastered');
    expect(res.state.mastered).toBe(true);
    expect(res.state.masteredAt).toBe('2026-12-20');
    expect(res.state.bpmIndex).toBe(2);
    expect(res.state.cleanStreak).toBe(0);
    expect(res.state.history).toEqual([{ date: '2026-12-20', bpm: 80, clean: true }]);
  });

  it('已掌握后继续巩固：满 3 次只清零，不重复标记掌握', () => {
    const res = applyCleanTake(
      make({ cleanStreak: 2, bpmIndex: 2, mastered: true, masteredAt: '2026-12-01' }),
      LADDER,
      '2026-12-20',
    );
    expect(res.outcome).toBe('counted');
    expect(res.state.cleanStreak).toBe(0);
    expect(res.state.mastered).toBe(true);
    expect(res.state.masteredAt).toBe('2026-12-01');
  });

  it('不可变：不修改传入的状态对象', () => {
    const original = make({ cleanStreak: 1, bpmIndex: 0 });
    const snapshot = JSON.stringify(original);
    applyCleanTake(original, LADDER, '2026-12-17');
    expect(JSON.stringify(original)).toBe(snapshot);
  });

  it('无 BPM 阶梯：原样返回且 outcome 为 counted', () => {
    const original = make();
    const res = applyCleanTake(original, [], '2026-12-17');
    expect(res.state).toBe(original);
    expect(res.outcome).toBe('counted');
  });

  it('单档位阶梯：最高档连续 3 次即掌握', () => {
    const res = applyCleanTake(make({ cleanStreak: 2, bpmIndex: 0 }), [70], '2026-12-17');
    expect(res.outcome).toBe('mastered');
    expect(res.state.mastered).toBe(true);
  });
});

describe('applyFailTake', () => {
  it('连击清零，档位不变，history 记一条 clean=false', () => {
    const prev = make({ bpmIndex: 1, cleanStreak: 2 });
    const next = applyFailTake(prev, LADDER, '2026-12-17');
    expect(next.cleanStreak).toBe(0);
    expect(next.bpmIndex).toBe(1);
    expect(next.mastered).toBe(false);
    expect(next.history).toEqual([{ date: '2026-12-17', bpm: 70, clean: false }]);
    // 原对象未被修改
    expect(prev.cleanStreak).toBe(2);
  });

  it('不改变已掌握状态', () => {
    const prev = make({ bpmIndex: 2, cleanStreak: 0, mastered: true, masteredAt: '2026-12-01' });
    const next = applyFailTake(prev, LADDER, '2026-12-17');
    expect(next.mastered).toBe(true);
    expect(next.masteredAt).toBe('2026-12-01');
    expect(next.history).toHaveLength(1);
  });

  it('无 BPM 阶梯：只清零，不写 history', () => {
    const prev = make({ cleanStreak: 1 });
    const next = applyFailTake(prev, [], '2026-12-17');
    expect(next.cleanStreak).toBe(0);
    expect(next.history).toHaveLength(0);
  });
});

describe('applyCompletion（无 BPM 阶梯练习，如 G3）', () => {
  it('累计 3 次完成即掌握', () => {
    const a = applyCompletion(make(), '2026-12-17');
    expect(a.completions).toBe(1);
    expect(a.mastered).toBe(false);
    const b = applyCompletion(a, '2026-12-18');
    expect(b.completions).toBe(2);
    expect(b.mastered).toBe(false);
    const c = applyCompletion(b, '2026-12-19');
    expect(c.completions).toBe(3);
    expect(c.mastered).toBe(true);
    expect(c.masteredAt).toBe('2026-12-19');
  });

  it('已掌握后再完成只累加次数，不覆盖掌握日期', () => {
    const d = applyCompletion(make({ completions: 3, mastered: true, masteredAt: '2026-12-19' }), '2026-12-20');
    expect(d.completions).toBe(4);
    expect(d.mastered).toBe(true);
    expect(d.masteredAt).toBe('2026-12-19');
  });
});

describe('applyEarRound（耳训 10 题一组）', () => {
  it('正确率 ≥ 80%（8/10）即掌握', () => {
    const res = applyEarRound(make(), 8, 10, '2026-12-17');
    expect(res.mastered).toBe(true);
    expect(res.masteredAt).toBe('2026-12-17');
    expect(res.completions).toBe(1);
  });

  it('正确率 < 80%（7/10）不掌握，只累加完成组数', () => {
    const res = applyEarRound(make(), 7, 10, '2026-12-17');
    expect(res.mastered).toBe(false);
    expect(res.masteredAt).toBeUndefined();
    expect(res.completions).toBe(1);
  });

  it('已掌握后继续练习不覆盖掌握日期', () => {
    const res = applyEarRound(make({ mastered: true, masteredAt: '2026-12-01', completions: 1 }), 5, 10, '2026-12-17');
    expect(res.mastered).toBe(true);
    expect(res.masteredAt).toBe('2026-12-01');
    expect(res.completions).toBe(2);
  });

  it('total 为 0 时不算通过', () => {
    const res = applyEarRound(make(), 0, 0, '2026-12-17');
    expect(res.mastered).toBe(false);
  });

  it('不可变：不修改传入对象', () => {
    const prev = make();
    const snap = JSON.stringify(prev);
    applyEarRound(prev, 10, 10, '2026-12-17');
    expect(JSON.stringify(prev)).toBe(snap);
  });
});

describe('slowPracticeBpm', () => {
  it('取当前档位的约 75%，四舍五入到 5 的倍数', () => {
    expect(slowPracticeBpm(60)).toBe(45);
    expect(slowPracticeBpm(70)).toBe(55); // 52.5 → 55
    expect(slowPracticeBpm(80)).toBe(60);
    expect(slowPracticeBpm(90)).toBe(70); // 67.5 → 70
    expect(slowPracticeBpm(65)).toBe(50); // 48.75 → 50
  });

  it('结果永远高于或等于节拍器下限、且不超过当前档位', () => {
    for (const target of [40, 45, 50, 60, 70, 80, 90, 100, 120, 200]) {
      const slow = slowPracticeBpm(target);
      expect(slow).toBeGreaterThanOrEqual(METRONOME_MIN);
      expect(slow).toBeLessThanOrEqual(METRONOME_MAX);
      expect(slow).toBeLessThanOrEqual(target);
    }
  });
});