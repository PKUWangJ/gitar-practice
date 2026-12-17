import { Exercise, ExerciseState, LoggedExercise } from '../types';
import { EXERCISE_MAP, isUnlocked } from '../data/curriculum';
import { RELAX_ID } from './plan';
import { parseDate } from './date';

/** 日志条目摘要：有 BPM 阶梯的练习显示档位与干净次数；无阶梯练习（热身 / 耳训等）只显示时长 */
export function logExerciseSummary(le: LoggedExercise): string {
  const ex = EXERCISE_MAP[le.exerciseId];
  const parts: string[] = [];
  if (ex && ex.bpmLadder.length > 0) {
    parts.push(`${le.bpm} BPM`);
    parts.push(`干净 ${le.cleanTakes} 次`);
  }
  parts.push(`${le.minutes} 分钟`);
  return parts.join(' · ');
}

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function itemTitle(id: string): string {
  if (id === RELAX_ID) return '放松与记录';
  return EXERCISE_MAP[id]?.title ?? id;
}

export function formatHumanDate(dateStr: string): string {
  const d = parseDate(dateStr);
  const wd = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 周${wd}`;
}

export function formatShortDate(dateStr: string): string {
  return dateStr.slice(5);
}

export interface ExerciseStatus {
  label: string;
  tone: 'mastered' | 'locked' | 'progress' | 'idle';
}

export function exerciseStatus(ex: Exercise, states: Record<string, ExerciseState>): ExerciseStatus {
  const st = states[ex.id];
  if (st?.mastered) return { label: '已掌握', tone: 'mastered' };
  if (!isUnlocked(ex, states)) return { label: '未解锁', tone: 'locked' };
  if (ex.earGame) {
    return { label: st?.completions ? `已完成 ${st.completions} 组` : '待练习', tone: 'idle' };
  }
  if (ex.bpmLadder.length === 0) {
    return { label: st?.completions ? `已完成 ${st.completions}/3` : '待练习', tone: 'idle' };
  }
  if (st) {
    const idx = Math.min(Math.max(st.bpmIndex, 0), ex.bpmLadder.length - 1);
    return { label: `进行中 · ${ex.bpmLadder[idx]} BPM`, tone: 'progress' };
  }
  return { label: `起点 ${ex.bpmLadder[0]} BPM`, tone: 'idle' };
}