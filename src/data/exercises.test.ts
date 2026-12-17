import { describe, expect, it } from 'vitest';
import { ExerciseState, TabScore } from '../types';
import {
  EAR_ORDER,
  ELECTRIC_ORDER,
  EXERCISES,
  EXERCISE_MAP,
  REPERTOIRE_ORDER,
  RHYTHM_ORDER,
  TECHNIQUE_ORDER,
  WARMUP_IDS,
  isUnlocked,
  nextElectric,
  nextInChain,
  requireExercise,
} from './curriculum';

function st(patch: Partial<ExerciseState> = {}): ExerciseState {
  return { bpmIndex: 0, cleanStreak: 0, mastered: false, history: [], ...patch };
}

describe('练习库完整性', () => {
  it('共 38 个练习且 id 唯一', () => {
    expect(EXERCISES).toHaveLength(38);
    const ids = EXERCISES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(EXERCISE_MAP)).toHaveLength(38);
  });

  it('课程顺序数组恰好覆盖全部练习', () => {
    const all = [...WARMUP_IDS, ...TECHNIQUE_ORDER, ...RHYTHM_ORDER, ...EAR_ORDER, ...REPERTOIRE_ORDER, ...ELECTRIC_ORDER];
    expect(all).toHaveLength(38);
    expect(new Set(all).size).toBe(38);
    for (const id of all) {
      expect(EXERCISE_MAP[id], `缺少练习 ${id}`).toBeDefined();
    }
    expect(WARMUP_IDS).toEqual(['W1', 'W2', 'W3']);
    expect(TECHNIQUE_ORDER[0]).toBe('P1.1');
    expect(TECHNIQUE_ORDER[TECHNIQUE_ORDER.length - 1]).toBe('P4.4');
    expect(RHYTHM_ORDER).toEqual(['R1', 'R2', 'R3', 'R4', 'R5']);
    expect(EAR_ORDER).toEqual(['E1', 'E2', 'E3']);
    expect(REPERTOIRE_ORDER).toEqual(['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8']);
    expect(ELECTRIC_ORDER).toEqual(['G1', 'G2', 'G3']);
  });

  it('每个练习四要素齐全（目标 / 动作要点 / 常见错误 / 达标标准）', () => {
    for (const ex of EXERCISES) {
      expect(ex.goal.trim().length, `${ex.id} 目标`).toBeGreaterThan(5);
      expect(ex.instructions.length, `${ex.id} 动作要点`).toBeGreaterThan(0);
      expect(ex.instructions.every((s) => s.trim().length > 0)).toBe(true);
      expect(ex.mistakes.length, `${ex.id} 常见错误`).toBeGreaterThan(0);
      expect(ex.mistakes.every((s) => s.trim().length > 0)).toBe(true);
      expect(ex.masteryCriteria.trim().length, `${ex.id} 达标标准`).toBeGreaterThan(8);
      expect(ex.defaultMinutes, `${ex.id} 时长`).toBeGreaterThanOrEqual(2);
    }
  });

  it('unlockAfter 引用的练习都存在', () => {
    for (const ex of EXERCISES) {
      for (const dep of ex.unlockAfter ?? []) {
        expect(EXERCISE_MAP[dep], `${ex.id} 的前置 ${dep}`).toBeDefined();
      }
    }
  });

  it('BPM 阶梯：除 W1 / G3 / E1–E3 外均非空且严格递增', () => {
    const noLadder = new Set(['W1', 'G3', 'E1', 'E2', 'E3']);
    for (const ex of EXERCISES) {
      if (noLadder.has(ex.id)) {
        expect(ex.bpmLadder, `${ex.id}`).toEqual([]);
        continue;
      }
      expect(ex.bpmLadder.length, `${ex.id}`).toBeGreaterThan(0);
      for (let i = 1; i < ex.bpmLadder.length; i += 1) {
        expect(ex.bpmLadder[i], `${ex.id} 阶梯递增`).toBeGreaterThan(ex.bpmLadder[i - 1]);
      }
      for (const bpm of ex.bpmLadder) {
        expect(bpm).toBeGreaterThanOrEqual(40);
        expect(bpm).toBeLessThanOrEqual(200);
      }
    }
  });

  it('耳训 E1–E3 带 earGame 且类型分别为 note / chord / interval', () => {
    expect(requireExercise('E1').earGame).toEqual({ type: 'note' });
    expect(requireExercise('E2').earGame).toEqual({ type: 'chord' });
    expect(requireExercise('E3').earGame).toEqual({ type: 'interval' });
    for (const ex of EXERCISES) {
      if (ex.category === 'ear') {
        expect(ex.earGame, ex.id).toBeDefined();
        expect(ex.tab, `${ex.id} 耳训无 TAB`).toBeUndefined();
      } else {
        expect(ex.earGame, ex.id).toBeUndefined();
      }
    }
  });

  it('除 W1（无谱热身）、R1（拍手练习）与耳训外，每个练习都有 TAB', () => {
    for (const ex of EXERCISES) {
      if (ex.id === 'W1' || ex.id === 'R1' || ex.category === 'ear') {
        expect(ex.tab, ex.id).toBeUndefined();
      } else {
        expect(ex.tab, `${ex.id} 缺少 TAB`).toBeDefined();
      }
    }
  });
});

describe('TAB 数据规范（§5.4）', () => {
  function checkScore(score: TabScore, id: string): void {
    expect(score.tuning, `${id} tuning 长度`).toHaveLength(6);
    expect(score.measures.length, `${id} 至少 1 小节`).toBeGreaterThan(0);
    for (const [mi, m] of score.measures.entries()) {
      expect(m.beats, `${id} 第 ${mi + 1} 小节 beats`).toBeGreaterThan(0);
      expect(m.events.length, `${id} 第 ${mi + 1} 小节事件`).toBeGreaterThan(0);
      let prevT = -1;
      for (const e of m.events) {
        const where = `${id} 第 ${mi + 1} 小节 t=${e.t}`;
        expect(e.frets, `${where} frets 长度`).toHaveLength(6);
        expect(e.frets.some((f) => f !== null), `${where} 至少一个音`).toBe(true);
        for (const f of e.frets) {
          if (f !== null) {
            expect(Number.isInteger(f), `${where} 品位为整数`).toBe(true);
            expect(f, `${where} 品位范围`).toBeGreaterThanOrEqual(0);
            expect(f, `${where} 品位范围`).toBeLessThanOrEqual(24);
          }
        }
        expect(e.t, `${where} t ≥ 0`).toBeGreaterThanOrEqual(0);
        expect(e.t, `${where} 事件按时间排序`).toBeGreaterThanOrEqual(prevT);
        expect(e.d, `${where} d > 0`).toBeGreaterThan(0);
        expect(e.t + e.d, `${where} t+d ≤ beats`).toBeLessThanOrEqual(m.beats + 0.01);
        prevT = e.t;
      }
    }
  }

  it('所有带谱练习的 TAB 数据均合法', () => {
    let count = 0;
    for (const ex of EXERCISES) {
      if (!ex.tab) continue;
      count += 1;
      checkScore(ex.tab, ex.id);
    }
    expect(count).toBeGreaterThanOrEqual(28);
  });

  it('抽样：P1.2 为 1 弦空弦八分交替（2 小节 × 8 个音，↓↑ 交替）', () => {
    const score = requireExercise('P1.2').tab as TabScore;
    expect(score.measures).toHaveLength(2);
    for (const m of score.measures) {
      expect(m.beats).toBe(4);
      expect(m.events).toHaveLength(8);
      m.events.forEach((e, i) => {
        expect(e.t).toBe(i * 0.5);
        expect(e.d).toBe(0.5);
        expect(e.frets).toEqual([null, null, null, null, null, 0]);
        expect(e.stroke).toBe(i % 2 === 0 ? 'down' : 'up');
      });
    }
  });

  it('抽样：P1.1 全部为下拨，第 1 小节四分音符、第 2 小节八分音符', () => {
    const score = requireExercise('P1.1').tab as TabScore;
    expect(score.measures).toHaveLength(2);
    expect(score.measures[0].events.map((e) => e.d)).toEqual([1, 1, 1, 1]);
    expect(score.measures[1].events.map((e) => e.d)).toEqual([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]);
    for (const m of score.measures) {
      expect(m.events.every((e) => e.stroke === 'down')).toBe(true);
      expect(m.events.every((e) => e.frets[5] === 0)).toBe(true);
    }
  });

  it('抽样：W2 半音阶爬格为 6 小节、48 个八分音符，从 6 弦 1 品起', () => {
    const score = requireExercise('W2').tab as TabScore;
    expect(score.measures).toHaveLength(6);
    const all = score.measures.flatMap((m) => m.events);
    expect(all).toHaveLength(48);
    expect(all.every((e) => e.d === 0.5)).toBe(true);
    expect(all[0].frets).toEqual([1, null, null, null, null, null]);
    expect(all[4].frets).toEqual([null, 1, null, null, null, null]);
    expect(all[23].frets).toEqual([null, null, null, null, null, 4]);
  });

  it('抽样：P2.4 为 1 小节 16 个十六分音符，交替拨弦', () => {
    const score = requireExercise('P2.4').tab as TabScore;
    expect(score.measures).toHaveLength(1);
    expect(score.measures[0].events).toHaveLength(16);
    score.measures[0].events.forEach((e, i) => {
      expect(e.t).toBeCloseTo(i * 0.25, 5);
      expect(e.d).toBe(0.25);
      expect(e.stroke).toBe(i % 2 === 0 ? 'down' : 'up');
    });
  });

  it('抽样：P3.4 为三连音（d ≈ 1/3，2 小节共 24 个音）', () => {
    const score = requireExercise('P3.4').tab as TabScore;
    expect(score.measures).toHaveLength(2);
    const all = score.measures.flatMap((m) => m.events);
    expect(all).toHaveLength(24);
    for (const e of all) {
      expect(e.d).toBeCloseTo(1 / 3, 2);
      expect(Math.abs(e.d - 1 / 3)).toBeLessThan(0.02);
    }
  });

  it('抽样：R2 扫弦型 A 为两小节 Em，每小节 6 次扫弦（D D U U D U）', () => {
    const score = requireExercise('R2').tab as TabScore;
    expect(score.measures).toHaveLength(2);
    for (const m of score.measures) {
      expect(m.events).toHaveLength(6);
      expect(m.events.map((e) => e.t)).toEqual([0, 1, 1.5, 2.5, 3, 3.5]);
      expect(m.events.map((e) => e.stroke)).toEqual(['down', 'down', 'up', 'up', 'down', 'up']);
      expect(m.events[0].label).toBe('Em');
      // Em 和弦：E0 A2 D2 G0 B0 e0
      expect(m.events[0].frets).toEqual([0, 2, 2, 0, 0, 0]);
    }
  });

  it('抽样：R4 含附点时值与切分起拍', () => {
    const score = requireExercise('R4').tab as TabScore;
    expect(score.measures).toHaveLength(2);
    expect(score.measures[0].events.map((e) => [e.t, e.d])).toEqual([
      [0, 1.5],
      [1.5, 0.5],
      [2, 1.5],
      [3.5, 0.5],
    ]);
    expect(score.measures[1].events.map((e) => e.t)).toEqual([0.5, 1.5, 2.5, 3.5]);
  });

  it('抽样：S1 欢乐颂为 8 小节、30 个旋律音，全部交替拨弦', () => {
    const score = requireExercise('S1').tab as TabScore;
    expect(score.measures).toHaveLength(8);
    const all = score.measures.flatMap((m) => m.events);
    expect(all).toHaveLength(30);
    expect(all.every((e) => e.stroke !== undefined)).toBe(true);
    // 第 1 小节：E E F G（1 弦 0 / 0 / 1 / 3）
    expect(score.measures[0].events.map((e) => e.frets[5])).toEqual([0, 0, 1, 3]);
  });

  it('抽样：S2 A 小调五声单音线为 8 小节、全程交替拨弦、单音旋律', () => {
    const score = requireExercise('S2').tab as TabScore;
    expect(score.measures).toHaveLength(8);
    const all = score.measures.flatMap((m) => m.events);
    expect(all).toHaveLength(29);
    expect(all.every((e) => e.stroke !== undefined)).toBe(true);
    // 第 1 小节：5 弦空弦开始（低音 A）
    expect(score.measures[0].events[0].frets).toEqual([null, 0, null, null, null, null]);
    // 每小节事件时值之和 ≤ 4 拍，且都是单音
    for (const m of score.measures) {
      expect(m.events.every((e) => e.frets.filter((f) => f !== null).length === 1)).toBe(true);
      const end = Math.max(...m.events.map((e) => e.t + e.d));
      expect(end).toBeLessThanOrEqual(4.01);
    }
  });

  it('抽样：S3 摇滚强力和弦 Riff 为 8 小节、全部下拨、E5/G5/A5 双音指型', () => {
    const score = requireExercise('S3').tab as TabScore;
    expect(score.measures).toHaveLength(8);
    const first = score.measures[0].events[0];
    expect(first.label).toBe('E5');
    expect(first.frets).toEqual([0, 2, null, null, null, null]);
    expect(score.measures[2].events[0].label).toBe('G5');
    expect(score.measures[2].events[0].frets).toEqual([3, 5, null, null, null, null]);
    expect(score.measures[4].events[0].label).toBe('A5');
    expect(score.measures[4].events[0].frets).toEqual([5, 7, null, null, null, null]);
    const all = score.measures.flatMap((m) => m.events);
    expect(all.every((e) => e.stroke === 'down')).toBe(true);
    // 最后小节第 3 拍留一个八分休止（7 个八分音符）
    expect(score.measures[7].events).toHaveLength(7);
    expect(score.measures[7].events.map((e) => e.t)).not.toContain(2);
  });

  it('抽样：S5 放克切分 Riff 为 4 小节十六分网格，含清晰休止', () => {
    const score = requireExercise('S5').tab as TabScore;
    expect(score.measures).toHaveLength(4);
    for (const m of score.measures) {
      expect(m.events.every((e) => e.d === 0.25)).toBe(true);
      expect(m.events.every((e) => e.frets[2] !== null && e.frets.filter((f) => f !== null).length === 1)).toBe(true);
      expect(m.events.some((e) => e.t >= 4)).toBe(false);
      expect(m.events.some((e) => Math.abs(e.t + e.d - 4) < 1e-6)).toBe(true);
    }
    // 第 1 小节第 1 拍第 4 个十六分位置（t = 0.75）是休止
    expect(score.measures[0].events.some((e) => Math.abs(e.t - 0.75) < 1e-6)).toBe(false);
    expect(score.measures[0].events).toHaveLength(12);
  });

  it('抽样：S6 金属 Gallop Riff 为 4 小节，每拍「八分 + 两个十六分」并交替拨弦', () => {
    const score = requireExercise('S6').tab as TabScore;
    expect(score.measures).toHaveLength(4);
    const m0 = score.measures[0].events;
    expect(m0).toHaveLength(12);
    expect(m0.slice(0, 3).map((e) => [e.t, e.d])).toEqual([
      [0, 0.5],
      [0.5, 0.25],
      [0.75, 0.25],
    ]);
    expect(m0.every((e) => e.frets[0] !== null && e.frets.filter((f) => f !== null).length === 1)).toBe(true);
    const all = score.measures.flatMap((m) => m.events);
    all.forEach((e, i) => expect(e.stroke).toBe(i % 2 === 0 ? 'down' : 'up'));
    // 第 3、4 小节移到 6 弦 3 品与 5 品
    expect(score.measures[2].events[0].frets[0]).toBe(3);
    expect(score.measures[3].events[0].frets[0]).toBe(5);
  });

  it('抽样：S8 综合独奏片段含全音推弦标注与两个把位的音', () => {
    const score = requireExercise('S8').tab as TabScore;
    expect(score.measures).toHaveLength(8);
    const m4 = score.measures[3].events[0];
    expect(m4.frets[3]).toBe(7); // 3 弦 7 品（D）
    expect(m4.label).toBe('全音推弦');
    expect(m4.d).toBe(2);
    // 第 5 小节进入 8–10 品把位
    expect(score.measures[4].events.some((e) => e.frets[5] === 8)).toBe(true);
    expect(score.measures[4].events.some((e) => e.frets[5] === 10)).toBe(true);
    // 结尾长音落在 6 弦 5 品（A）
    const last = score.measures[7].events;
    expect(last).toHaveLength(1);
    expect(last[0].frets[0]).toBe(5);
    expect(last[0].d).toBe(4);
  });

  it('曲目全部带「针对」能力标签', () => {
    for (const id of REPERTOIRE_ORDER) {
      const ex = requireExercise(id);
      expect(ex.focus, id).toBeTruthy();
      expect((ex.focus as string).trim().length, id).toBeGreaterThan(2);
    }
  });

  it('抽样：G1 为 6 弦空弦与 6 弦 5 品各 1 小节八分音符', () => {
    const score = requireExercise('G1').tab as TabScore;
    expect(score.measures).toHaveLength(2);
    expect(score.measures[0].events.every((e) => e.frets[0] === 0)).toBe(true);
    expect(score.measures[1].events.every((e) => e.frets[0] === 5)).toBe(true);
  });

  it('抽样：S7 慢板旋律以长音为主（含全音符），全部为单音', () => {
    const score = requireExercise('S7').tab as TabScore;
    expect(score.measures).toHaveLength(8);
    expect(score.measures[3].events).toEqual([expect.objectContaining({ t: 0, d: 4 })]);
    expect(score.measures[7].events).toEqual([expect.objectContaining({ t: 0, d: 4 })]);
    for (const m of score.measures) {
      expect(m.events.every((e) => e.frets.filter((f) => f !== null).length === 1)).toBe(true);
    }
  });
});

describe('解锁关系', () => {
  it('技术 / 节奏 / 耳训 / 曲目为线性链', () => {
    for (let i = 1; i < TECHNIQUE_ORDER.length; i += 1) {
      expect(requireExercise(TECHNIQUE_ORDER[i]).unlockAfter).toEqual([TECHNIQUE_ORDER[i - 1]]);
    }
    for (let i = 1; i < RHYTHM_ORDER.length; i += 1) {
      expect(requireExercise(RHYTHM_ORDER[i]).unlockAfter).toEqual([RHYTHM_ORDER[i - 1]]);
    }
    for (let i = 1; i < EAR_ORDER.length; i += 1) {
      expect(requireExercise(EAR_ORDER[i]).unlockAfter).toEqual([EAR_ORDER[i - 1]]);
    }
    for (let i = 1; i < REPERTOIRE_ORDER.length; i += 1) {
      expect(requireExercise(REPERTOIRE_ORDER[i]).unlockAfter).toEqual([REPERTOIRE_ORDER[i - 1]]);
    }
    expect(requireExercise('W1').unlockAfter).toBeUndefined();
    expect(requireExercise('W2').unlockAfter).toBeUndefined();
    expect(requireExercise('W3').unlockAfter).toBeUndefined();
    expect(requireExercise('R1').unlockAfter).toBeUndefined();
    expect(requireExercise('E1').unlockAfter).toBeUndefined();
    expect(requireExercise('S1').unlockAfter).toBeUndefined();
  });

  it('电吉他预备：G1 需 P3.1 与 R2 均掌握，G2 ← G1，G3 ← G2', () => {
    expect(requireExercise('G1').unlockAfter).toEqual(['P3.1', 'R2']);
    expect(requireExercise('G2').unlockAfter).toEqual(['G1']);
    expect(requireExercise('G3').unlockAfter).toEqual(['G2']);
  });

  it('isUnlocked：无前置默认解锁；多前置需全部掌握', () => {
    const g1 = requireExercise('G1');
    expect(isUnlocked(requireExercise('P1.1'), {})).toBe(true);
    expect(isUnlocked(g1, { 'P3.1': st({ mastered: true }) })).toBe(false);
    expect(isUnlocked(g1, { R2: st({ mastered: true }) })).toBe(false);
    expect(isUnlocked(g1, { 'P3.1': st(), R2: st({ mastered: true }) })).toBe(false);
    expect(isUnlocked(g1, { 'P3.1': st({ mastered: true }), R2: st({ mastered: true }) })).toBe(true);
  });

  it('nextInChain：第一个已解锁且未掌握', () => {
    expect(nextInChain(TECHNIQUE_ORDER, {}, 0)).toBe('P1.1');
    expect(nextInChain(TECHNIQUE_ORDER, { 'P1.1': st({ mastered: true }) }, 0)).toBe('P1.2');
    // P1.1 只达到进阶档位但未掌握，不会跳到下一练习
    expect(nextInChain(TECHNIQUE_ORDER, { 'P1.1': st({ bpmIndex: 2, cleanStreak: 2 }) }, 0)).toBe('P1.1');
    expect(nextInChain(RHYTHM_ORDER, { R1: st({ mastered: true }), R2: st({ mastered: true }) }, 0)).toBe('R3');
    expect(nextInChain(EAR_ORDER, { E1: st({ mastered: true }) }, 0)).toBe('E2');
  });

  it('nextInChain：全部掌握后按 dayIndex 轮换', () => {
    const all: Record<string, ExerciseState> = {};
    for (const id of RHYTHM_ORDER) all[id] = st({ mastered: true });
    expect(nextInChain(RHYTHM_ORDER, all, 0)).toBe('R1');
    expect(nextInChain(RHYTHM_ORDER, all, 4)).toBe('R5');
    expect(nextInChain(RHYTHM_ORDER, all, 7)).toBe(RHYTHM_ORDER[2]);
  });

  it('nextElectric：返回第一个已解锁且未掌握的练习，否则 null', () => {
    expect(nextElectric({})).toBeNull();
    const base: Record<string, ExerciseState> = { 'P3.1': st({ mastered: true }), R2: st({ mastered: true }) };
    expect(nextElectric(base)).toBe('G1');
    expect(nextElectric({ ...base, G1: st({ mastered: true }) })).toBe('G2');
    expect(nextElectric({ ...base, G1: st({ mastered: true }), G2: st({ mastered: true }) })).toBe('G3');
    expect(
      nextElectric({
        ...base,
        G1: st({ mastered: true }),
        G2: st({ mastered: true }),
        G3: st({ mastered: true }),
      }),
    ).toBeNull();
  });
});