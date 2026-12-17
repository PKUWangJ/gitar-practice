import { describe, expect, it } from 'vitest';
import {
  STAGES,
  dueDateOf,
  dueRepertoire,
  isDue,
  nextStage,
  scheduleEntry,
} from '../repetition';
import { addDays, calcStreak, dayIndex, diffDays, formatDate, isOddDay, parseDate, todayStr } from '../date';

describe('date 工具', () => {
  it('formatDate / parseDate 使用本地日期', () => {
    expect(formatDate(new Date(2026, 11, 17))).toBe('2026-12-17');
    expect(formatDate(parseDate('2026-01-05'))).toBe('2026-01-05');
    const now = new Date(2026, 11, 17, 23, 59, 59);
    expect(todayStr(now)).toBe('2026-12-17');
  });

  it('addDays 跨月、跨年、闰年正确', () => {
    expect(addDays('2026-12-17', 1)).toBe('2026-12-18');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
    expect(addDays('2026-12-17', -1)).toBe('2026-12-16');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2026-12-17', 15)).toBe('2027-01-01');
  });

  it('diffDays 返回 a - b 的天数差', () => {
    expect(diffDays('2026-12-17', '2026-12-17')).toBe(0);
    expect(diffDays('2026-12-18', '2026-12-17')).toBe(1);
    expect(diffDays('2026-12-17', '2026-12-18')).toBe(-1);
    expect(diffDays('2027-01-01', '2026-12-31')).toBe(1);
    expect(diffDays('2026-03-01', '2026-02-01')).toBe(28);
    expect(diffDays('2028-03-01', '2028-02-01')).toBe(29);
  });

  it('dayIndex 随日期单调递增；isOddDay 按日号奇偶判断', () => {
    expect(dayIndex('2026-12-18') - dayIndex('2026-12-17')).toBe(1);
    expect(dayIndex('2027-01-01') - dayIndex('2026-12-31')).toBe(1);
    expect(isOddDay('2026-12-17')).toBe(true);
    expect(isOddDay('2026-12-18')).toBe(false);
    expect(isOddDay('2026-12-01')).toBe(true);
  });
});

describe('间隔复习 nextStage / scheduleEntry', () => {
  it('STAGES 为 1 / 2 / 4 / 7 / 15 天', () => {
    expect(STAGES).toEqual([1, 2, 4, 7, 15]);
  });

  it('nextStage：成功 +1（封顶 4），失败 -1（保底 0）', () => {
    expect(nextStage(0, true)).toBe(1);
    expect(nextStage(1, true)).toBe(2);
    expect(nextStage(2, true)).toBe(3);
    expect(nextStage(3, true)).toBe(4);
    expect(nextStage(4, true)).toBe(4);
    expect(nextStage(0, false)).toBe(0);
    expect(nextStage(1, false)).toBe(0);
    expect(nextStage(2, false)).toBe(1);
    expect(nextStage(4, false)).toBe(3);
  });

  it('首次练习：stage 0，lastPracticed 为当天（无论成功与否）', () => {
    expect(scheduleEntry(undefined, true, '2026-12-17')).toEqual({ stage: 0, lastPracticed: '2026-12-17' });
    expect(scheduleEntry(undefined, false, '2026-12-17')).toEqual({ stage: 0, lastPracticed: '2026-12-17' });
  });

  it('成功推进 stage 并刷新 lastPracticed', () => {
    const entry = { stage: 1, lastPracticed: '2026-12-10' };
    expect(scheduleEntry(entry, true, '2026-12-12')).toEqual({ stage: 2, lastPracticed: '2026-12-12' });
    // 不修改入参
    expect(entry).toEqual({ stage: 1, lastPracticed: '2026-12-10' });
  });

  it('失败回退 stage（不低于 0）并刷新 lastPracticed', () => {
    expect(scheduleEntry({ stage: 3, lastPracticed: '2026-12-01' }, false, '2026-12-17')).toEqual({
      stage: 2,
      lastPracticed: '2026-12-17',
    });
    expect(scheduleEntry({ stage: 0, lastPracticed: '2026-12-01' }, false, '2026-12-17')).toEqual({
      stage: 0,
      lastPracticed: '2026-12-17',
    });
  });
});

describe('到期判断', () => {
  it('dueDateOf = lastPracticed + STAGES[stage]', () => {
    expect(dueDateOf({ stage: 0, lastPracticed: '2026-12-17' })).toBe('2026-12-18');
    expect(dueDateOf({ stage: 1, lastPracticed: '2026-12-17' })).toBe('2026-12-19');
    expect(dueDateOf({ stage: 2, lastPracticed: '2026-12-17' })).toBe('2026-12-21');
    expect(dueDateOf({ stage: 3, lastPracticed: '2026-12-17' })).toBe('2026-12-24');
    expect(dueDateOf({ stage: 4, lastPracticed: '2026-12-17' })).toBe('2027-01-01');
  });

  it('isDue：到期当天及之后为 true，之前与无记录为 false', () => {
    const entry = { stage: 1, lastPracticed: '2026-12-16' }; // 到期 2026-12-18
    expect(isDue(undefined, '2026-12-18')).toBe(false);
    expect(isDue(entry, '2026-12-16')).toBe(false);
    expect(isDue(entry, '2026-12-17')).toBe(false);
    expect(isDue(entry, '2026-12-18')).toBe(true);
    expect(isDue(entry, '2026-12-19')).toBe(true);
  });

  it('dueRepertoire 按传入顺序返回到期曲目', () => {
    const record = {
      S1: { stage: 0, lastPracticed: '2026-12-17' }, // 12-18 到期
      S2: { stage: 1, lastPracticed: '2026-12-10' }, // 12-12 到期
      S3: { stage: 0, lastPracticed: '2026-12-17' }, // 12-18 到期
      S4: { stage: 2, lastPracticed: '2026-12-17' }, // 12-21 到期
    };
    expect(dueRepertoire(['S1', 'S2', 'S3', 'S4'], record, '2026-12-17')).toEqual(['S2']);
    expect(dueRepertoire(['S1', 'S2', 'S3', 'S4'], record, '2026-12-18')).toEqual(['S1', 'S2', 'S3']);
    expect(dueRepertoire(['S9'], record, '2026-12-18')).toEqual([]);
  });
});

describe('calcStreak 连续练习天数', () => {
  it('今天已练：从今天起向前数', () => {
    expect(calcStreak(['2026-12-15', '2026-12-16', '2026-12-17'], '2026-12-17')).toBe(3);
  });

  it('今天尚未练：从昨天起算（不因今天没练而清零）', () => {
    expect(calcStreak(['2026-12-15', '2026-12-16'], '2026-12-17')).toBe(2);
    expect(calcStreak(['2026-12-16'], '2026-12-17')).toBe(1);
  });

  it('断练后只统计最近一段连续天数', () => {
    expect(calcStreak(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-15', '2026-12-16'], '2026-12-17')).toBe(2);
    expect(calcStreak(['2026-12-14', '2026-12-16'], '2026-12-17')).toBe(1);
    expect(calcStreak(['2026-12-12', '2026-12-13', '2026-12-14'], '2026-12-17')).toBe(0);
  });

  it('跨月、跨年连续', () => {
    expect(calcStreak(['2026-11-29', '2026-11-30', '2026-12-01'], '2026-12-01')).toBe(3);
    expect(calcStreak(['2026-12-30', '2026-12-31', '2027-01-01'], '2027-01-01')).toBe(3);
    expect(calcStreak(['2026-12-31', '2027-01-01'], '2027-01-02')).toBe(2);
  });

  it('没有记录或只有重复日期', () => {
    expect(calcStreak([], '2026-12-17')).toBe(0);
    expect(calcStreak(['2026-12-17', '2026-12-17'], '2026-12-17')).toBe(1);
  });
});