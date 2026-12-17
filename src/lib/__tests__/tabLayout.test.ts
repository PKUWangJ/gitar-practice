import { describe, expect, it } from 'vitest';
import { EXERCISE_MAP } from '../../data/exercises';
import {
  layoutTab,
  TAB_HEIGHT,
  TAB_MAX_SCALE,
  TAB_MIN_PACK_SCALE,
  TAB_ROW_GAP,
} from '../tabLayout';

describe('layoutTab（整页多行 TAB 排版）', () => {
  it('8 小节曲目在 650px 栏宽下折成多行，且每个小节恰好出现一次', () => {
    const score = EXERCISE_MAP.S1.tab!;
    const layout = layoutTab(score, 'all', 650)!;
    expect(layout.rows.length).toBeGreaterThan(1);
    expect(layout.rows.flatMap((r) => r.measures.map((m) => m.absIndex))).toEqual(
      score.measures.map((_, i) => i),
    );
    expect(layout.totalMeasures).toBe(score.measures.length);
    expect(layout.renderWidth).toBeLessThanOrEqual(650);
    expect(layout.scale).toBeGreaterThanOrEqual(TAB_MIN_PACK_SCALE - 1e-9);
    expect(layout.scale).toBeLessThanOrEqual(TAB_MAX_SCALE);
    expect(layout.height).toBe(
      layout.rows.length * TAB_HEIGHT + (layout.rows.length - 1) * TAB_ROW_GAP,
    );
    expect(layout.renderHeight).toBe(Math.floor(layout.height * layout.scale));
    for (const row of layout.rows) {
      expect(row.width).toBeLessThanOrEqual(650 / TAB_MIN_PACK_SCALE + 1e-9);
    }
  });

  it('十六分音符曲目在窄屏 320px 下会折行并缩放，渲染宽度不超过容器', () => {
    const layout = layoutTab(EXERCISE_MAP.S5.tab!, 'all', 320)!;
    expect(layout.rows.length).toBeGreaterThanOrEqual(2);
    expect(layout.renderWidth).toBeLessThanOrEqual(320);
    expect(layout.scale).toBeLessThanOrEqual(TAB_MAX_SCALE);
    expect(layout.rows.flatMap((r) => r.measures.map((m) => m.absIndex))).toEqual([0, 1, 2, 3]);
  });

  it('A / B 段只排对应小节', () => {
    const score = EXERCISE_MAP.S3.tab!;
    const cut = Math.ceil(score.measures.length / 2);
    const a = layoutTab(score, 'A', 650)!;
    const b = layoutTab(score, 'B', 650)!;
    expect(a.rows.flatMap((r) => r.measures.map((m) => m.absIndex))).toEqual(
      Array.from({ length: cut }, (_, i) => i),
    );
    expect(b.rows.flatMap((r) => r.measures.map((m) => m.absIndex))).toEqual(
      Array.from({ length: score.measures.length - cut }, (_, i) => cut + i),
    );
  });

  it('宽容器下放大倍数有上限，且不会超过容器宽度', () => {
    const wide = layoutTab(EXERCISE_MAP.S1.tab!, 'all', 2400)!;
    expect(wide.scale).toBeLessThanOrEqual(TAB_MAX_SCALE);
    expect(wide.renderWidth).toBeLessThanOrEqual(2400);
    const short = layoutTab(
      {
        tuning: ['E', 'A', 'D', 'G', 'B', 'e'],
        measures: [{ beats: 4, events: [{ t: 0, d: 1, frets: [0, null, null, null, null, null] }] }],
      },
      'all',
      2400,
    )!;
    expect(short.scale).toBe(TAB_MAX_SCALE);
    expect(short.renderWidth).toBeLessThan(2400);
  });

  it('空分段返回 null；未测量宽度时使用默认宽度正常排版', () => {
    const one = { tuning: ['E', 'A', 'D', 'G', 'B', 'e'], measures: [{ beats: 4, events: [] }] };
    expect(layoutTab(one, 'B', 650)).toBeNull();
    const fallback = layoutTab(EXERCISE_MAP.S2.tab!, 'all', 0)!;
    expect(fallback.renderWidth).toBeGreaterThan(0);
    expect(fallback.rows.length).toBeGreaterThanOrEqual(1);
  });
});