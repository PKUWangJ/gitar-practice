import { Baseline, Category } from '../types';

export const CATEGORY_TITLES: Record<Category, string> = {
  warmup: '热身',
  technique: '技术 · 拨片',
  rhythm: '节奏',
  ear: '耳训',
  repertoire: '曲目',
  electric: '电吉他预备',
};

export const CATEGORY_ORDER: Category[] = ['warmup', 'technique', 'rhythm', 'ear', 'repertoire', 'electric'];

export type BaselineKey = 'barre' | 'strum' | 'pick' | 'tabReading' | 'rhythm';

export interface BaselineOption {
  value: string;
  label: string;
  desc?: string;
}

export interface BaselineQuestion {
  key: BaselineKey;
  question: string;
  options: BaselineOption[];
}

export const BASELINE_QUESTIONS: BaselineQuestion[] = [
  {
    key: 'barre',
    question: '大横按能否稳定按响？',
    options: [
      { value: 'solid', label: '能', desc: '大横按能按稳、每个音都响' },
      { value: 'shaky', label: '勉强', desc: '有时能响，但不稳定' },
      { value: 'no', label: '不能', desc: '还按不响或有明显杂音' },
    ],
  },
  {
    key: 'strum',
    question: '扫弦能否跟住 80 BPM 节拍器？',
    options: [
      { value: 'solid', label: '能', desc: '能稳定跟住节拍' },
      { value: 'shaky', label: '勉强', desc: '大致跟得上，偶尔脱拍' },
      { value: 'no', label: '不能', desc: '容易抢拍或拖拍' },
    ],
  },
  {
    key: 'pick',
    question: '拨片使用经验？',
    options: [
      { value: 'often', label: '经常', desc: '平时弹奏会用拨片' },
      { value: 'sometimes', label: '偶尔', desc: '偶尔用一下，不熟练' },
      { value: 'never', label: '没有', desc: '几乎没用过拨片' },
    ],
  },
  {
    key: 'tabReading',
    question: '能否读懂六线谱（TAB）？',
    options: [
      { value: 'yes', label: '能', desc: '看到谱就能弹' },
      { value: 'basic', label: '基本能', desc: '能看个大概，需要确认' },
      { value: 'no', label: '不能', desc: '不太会看六线谱' },
    ],
  },
  {
    key: 'rhythm',
    question: '节奏感自评？',
    options: [
      { value: 'steady', label: '稳', desc: '跟节拍器/伴奏基本不跑' },
      { value: 'fair', label: '一般', desc: '慢速可以，快速容易乱' },
      { value: 'unsteady', label: '不稳', desc: '经常和节拍器对不上' },
    ],
  },
];

const BASELINE_ANSWER_LABELS: Record<BaselineKey, Record<string, string>> = {
  barre: { solid: '能稳定按响', shaky: '勉强', no: '不能' },
  strum: { solid: '能跟住 80 BPM', shaky: '勉强', no: '不能' },
  pick: { often: '经常使用', sometimes: '偶尔使用', never: '没有经验' },
  tabReading: { yes: '能读懂', basic: '基本能读懂', no: '不能读懂' },
  rhythm: { steady: '稳', fair: '一般', unsteady: '不稳' },
};

export const TRIAL_RATINGS: { value: 'good' | 'ok' | 'hard'; label: string; desc: string }[] = [
  { value: 'good', label: '流畅', desc: '换和弦和节奏基本没问题' },
  { value: 'ok', label: '一般', desc: '能弹出声，但换和弦卡顿或节奏不稳' },
  { value: 'hard', label: '吃力', desc: '还没法顺利走完一遍' },
];

export function baselineAnswers(baseline: Baseline): { question: string; answer: string }[] {
  const rows = BASELINE_QUESTIONS.map((q) => ({
    question: q.question,
    answer: BASELINE_ANSWER_LABELS[q.key][baseline[q.key]] ?? '未填写',
  }));
  if (baseline.trial) {
    const rating = TRIAL_RATINGS.find((r) => r.value === baseline.trial);
    if (rating) rows.push({ question: '试弹任务自评（Em–G–D–C，80 BPM）', answer: rating.label });
  }
  return rows;
}