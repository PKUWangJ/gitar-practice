import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DURATION_OPTIONS, generatePlan, RELAX_ID } from '../lib/plan';
import { pickAppState, useAppStore } from '../store';
import { calcStreak, todayStr } from '../lib/date';
import { formatHumanDate, itemTitle } from '../lib/format';
import { getExercise } from '../data/curriculum';
import { exerciseStatus } from '../lib/format';
import { CATEGORY_TITLES } from '../data/labels';
import { DurationOption, PlanItem } from '../types';

const DURATION_KEY = 'gitar-practice:duration';

const DURATION_HINTS: Record<DurationOption, { name: string; desc: string }> = {
  15: { name: '轻量', desc: '保持手感' },
  30: { name: '标准', desc: '推荐' },
  45: { name: '深度', desc: '稳步提速' },
};

function readDuration(): DurationOption {
  try {
    const raw = Number(localStorage.getItem(DURATION_KEY));
    if (raw === 15 || raw === 30 || raw === 45) return raw;
  } catch {
    // ignore
  }
  return 30;
}

export default function Today() {
  const app = useAppStore();
  const state = pickAppState(app);
  const today = todayStr();
  const [duration, setDuration] = useState<DurationOption>(readDuration);

  const changeDuration = (d: DurationOption) => {
    setDuration(d);
    try {
      localStorage.setItem(DURATION_KEY, String(d));
    } catch {
      // ignore
    }
  };

  const plan = useMemo(() => generatePlan(duration, state, today), [duration, state, today]);
  const streak = calcStreak(state.practiceDays, today);

  const todaysLogs = state.logs.filter((l) => l.date === today);
  const completedLog = [...todaysLogs].reverse().find((l) => l.completed === true);
  const partialLog = !completedLog ? [...todaysLogs].reverse().find((l) => l.completed === false) : undefined;

  const itemStatus = (item: PlanItem): string => {
    if (item.exerciseId === RELAX_ID) return '放松拉伸、写一句今日记录';
    const ex = getExercise(item.exerciseId);
    if (!ex) return '';
    const base = `${CATEGORY_TITLES[ex.category]} · ${exerciseStatus(ex, state.exerciseStates).label}`;
    return ex.category === 'repertoire' && ex.focus ? `${base} · 针对 ${ex.focus}` : base;
  };

  return (
    <div className="page today">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">{formatHumanDate(today)}</p>
          <h1 className="page-title">今日练习计划</h1>
        </div>
        <div className="streak-chip" aria-label={`连续练习 ${streak} 天`}>
          <span className="streak-fire" aria-hidden="true">
            ▲
          </span>
          连续练习 <strong>{streak}</strong> 天
        </div>
      </header>

      {completedLog && (
        <div className="today-banner ok" role="status">
          <strong>今日计划已完成。</strong>
          共 {completedLog.exercises.length} 项
          {completedLog.note ? ` · 记录：${completedLog.note}` : ''}
          <span className="muted small"> 如果还想加练，可以再开始一轮。</span>
        </div>
      )}
      {partialLog && (
        <div className="today-banner warn" role="status">
          <strong>今日计划未完成。</strong>
          上次中途退出，已完成的 {partialLog.exercises.length} 项记录已保存，可以重新开始今日计划。
        </div>
      )}

      <Link to="/method" className="method-strip">
        <span className="method-strip-badge" aria-hidden="true">
          练法
        </span>
        <span className="method-strip-text">
          <strong>今日怎么练：</strong>
          慢练 75% → 分段循环（A 段 / B 段）→ 整段连续 3 次干净 → 录音回听
        </span>
        <span className="method-strip-link">查看 5 步法 →</span>
      </Link>

      <section className="dur-picker" aria-label="选择今日练习时长">
        {DURATION_OPTIONS.map((d) => (
          <button
            key={d}
            type="button"
            className={`dur-btn${duration === d ? ' active' : ''}`}
            aria-pressed={duration === d}
            onClick={() => changeDuration(d)}
          >
            <span className="dur-min">
              {d}
              <em>分钟</em>
            </span>
            <span className="dur-name">
              {DURATION_HINTS[d].name} · {DURATION_HINTS[d].desc}
            </span>
          </button>
        ))}
      </section>

      <div className="start-row">
        <Link to={`/session?d=${duration}`} className="btn btn-primary btn-lg start-btn">
          {partialLog ? '重新开始今日计划' : completedLog ? '再加练一轮' : '开始今日练习'}（{duration} 分钟）
        </Link>
        <p className="muted small">
          共 {plan.totalMinutes} 分钟 · {plan.blocks.length} 个模块 · 节拍器默认开启，先热身再上琴
        </p>
      </div>

      <ol className="plan-blocks">
        {plan.blocks.map((block) => (
          <li key={block.key} className="plan-block">
            <div className="plan-block-head">
              <h2 className="plan-block-title">{block.title}</h2>
              <span className="plan-block-min">{block.minutes} 分钟</span>
            </div>
            <ul className="plan-items">
              {block.items.map((item, i) => (
                <li key={`${item.exerciseId}-${i}`} className="plan-item">
                  <div className="plan-item-main">
                    <span className="plan-item-name">{itemTitle(item.exerciseId)}</span>
                    {item.reason && <span className="tag">{item.reason}</span>}
                    <span className="plan-item-min">{item.minutes} 分钟</span>
                  </div>
                  <div className="plan-item-sub">{itemStatus(item)}</div>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      <p className="today-note muted small">
        计划按「热身 → 技术专项 → 应用 / 曲目 → 节奏 · 耳训 → 放松」排序；奇偶日轮换热身与节奏 / 耳训内容，已掌握的内容会被新练习替换，曲目按 1 / 2 / 4 / 7 / 15 天间隔安排复习。
      </p>
    </div>
  );
}