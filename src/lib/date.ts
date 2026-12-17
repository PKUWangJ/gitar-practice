export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 本地时区的 YYYY-MM-DD */
export function todayStr(now: Date = new Date()): string {
  return formatDate(now);
}

export function addDays(date: string, days: number): string {
  const d = parseDate(date);
  d.setDate(d.getDate() + days);
  return formatDate(d);
}

/** a - b 的天数差 */
export function diffDays(a: string, b: string): number {
  return Math.round((parseDate(a).getTime() - parseDate(b).getTime()) / 86400000);
}

/** 本地日期对应的天序号（自 1970-01-01 起） */
export function dayIndex(date: string): number {
  return Math.floor(parseDate(date).getTime() / 86400000);
}

/** 日期数字是否为奇数（如 17 号为奇数日） */
export function isOddDay(date: string): boolean {
  return Number(date.slice(8, 10)) % 2 === 1;
}

/**
 * 连续练习天数：若今天已练，从今天起向前数；否则从昨天起算。
 */
export function calcStreak(practiceDays: string[], today: string): number {
  const set = new Set(practiceDays);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}