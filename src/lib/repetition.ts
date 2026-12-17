import { RepetitionEntry } from '../types';
import { addDays, diffDays } from './date';

/** 间隔复习阶段（天）：1 / 2 / 4 / 7 / 15 */
export const STAGES = [1, 2, 4, 7, 15];

export function nextStage(stage: number, success: boolean): number {
  if (success) return Math.min(stage + 1, STAGES.length - 1);
  return Math.max(stage - 1, 0);
}

/**
 * 首次练习：stage = 0，下次复习在 1 天后；
 * 之后每次成功 stage + 1，间隔依次为 2 / 4 / 7 / 15 天；失败则 stage - 1。
 */
export function scheduleEntry(
  entry: RepetitionEntry | undefined,
  success: boolean,
  today: string,
): RepetitionEntry {
  const stage = entry ? nextStage(entry.stage, success) : 0;
  return { stage, lastPracticed: today };
}

export function dueDateOf(entry: RepetitionEntry): string {
  const stage = Math.min(Math.max(entry.stage, 0), STAGES.length - 1);
  return addDays(entry.lastPracticed, STAGES[stage]);
}

export function isDue(entry: RepetitionEntry | undefined, today: string): boolean {
  if (!entry) return false;
  return diffDays(today, dueDateOf(entry)) >= 0;
}

/** 按传入顺序返回已到期的曲目 id */
export function dueRepertoire(
  ids: string[],
  record: Record<string, RepetitionEntry>,
  today: string,
): string[] {
  return ids.filter((id) => isDue(record[id], today));
}