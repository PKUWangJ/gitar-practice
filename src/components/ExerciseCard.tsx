import { useState } from 'react';
import { Exercise, ExerciseState } from '../types';
import { CATEGORY_TITLES } from '../data/labels';

interface Props {
  exercise: Exercise;
  state?: ExerciseState;
  /** 是否显示「当前档位 / 连击」进度条 */
  showProgress?: boolean;
}

/**
 * 练习卡：标题、标签、目标、BPM 阶梯与当前档位、动作要点与常见错误（可折叠）、达标标准。
 */
export default function ExerciseCard({ exercise, state, showProgress = true }: Props) {
  const [showSteps, setShowSteps] = useState(true);
  const [showMistakes, setShowMistakes] = useState(false);

  const ladder = exercise.bpmLadder;
  const mastered = !!state?.mastered;
  /** 无阶梯、非耳训、非热身（如推弦/揉弦）的练习按「累计完成 3 次」掌握；固定热身项不计入掌握进度 */
  const trackCompletion = ladder.length === 0 && !exercise.earGame && exercise.category !== 'warmup';
  const idx = state ? Math.min(Math.max(state.bpmIndex, 0), Math.max(ladder.length - 1, 0)) : 0;
  const streak = state?.cleanStreak ?? 0;
  const completions = state?.completions ?? 0;

  return (
    <section className="ex-card" aria-label={`${exercise.id} ${exercise.title}`}>
      <div className="ex-tags">
        <span className="tag tag-cat">{CATEGORY_TITLES[exercise.category]}</span>
        <span className="tag">L{exercise.level}</span>
        <span className="tag tag-id">{exercise.id}</span>
        {exercise.focus && <span className="tag tag-focus">针对：{exercise.focus}</span>}
        {mastered && <span className="tag tag-ok">已掌握</span>}
      </div>
      <h2 className="ex-title">{exercise.title}</h2>

      <div className="ex-block">
        <div className="ex-label">目标</div>
        <p className="ex-goal">{exercise.goal}</p>
      </div>

      {ladder.length > 0 && (
        <div className="ex-block">
          <div className="ex-label">BPM 阶梯</div>
          <div className="ladder" role="list" aria-label="BPM 阶梯">
            {ladder.map((bpm, i) => {
              const done = mastered || i < idx;
              const current = !mastered && i === idx;
              return (
                <span
                  key={bpm}
                  role="listitem"
                  className={`ladder-step${done ? ' done' : ''}${current ? ' current' : ''}`}
                >
                  {bpm}
                </span>
              );
            })}
          </div>
          {showProgress && (
            <p className="ex-status">
              {mastered ? (
                <span className="ok-text">已掌握{state?.masteredAt ? `（${state.masteredAt}）` : ''}，可继续巩固。</span>
              ) : (
                <>
                  当前档位 <strong>{ladder[idx]} BPM</strong> · 连续干净 <strong>{streak}/3</strong>
                  {streak > 0 ? '（再记录干净次数即可进阶）' : ''}
                </>
              )}
            </p>
          )}
        </div>
      )}

      {trackCompletion && (
        <div className="ex-block">
          <div className="ex-label">掌握进度</div>
          <p className="ex-status">
            {mastered ? (
              <span className="ok-text">已掌握{state?.masteredAt ? `（${state.masteredAt}）` : ''}。</span>
            ) : (
              <>
                已完成 <strong>{Math.min(completions, 3)}/3</strong> 次（累计 3 次练习即掌握）
              </>
            )}
          </p>
        </div>
      )}

      <div className="ex-toggle">
        <button
          type="button"
          className="toggle-btn"
          aria-expanded={showSteps}
          onClick={() => setShowSteps((v) => !v)}
        >
          <span>动作要点</span>
          <span className="chev">{showSteps ? '▾' : '▸'}</span>
        </button>
        {showSteps && (
          <ol className="ex-list">
            {exercise.instructions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        )}
      </div>

      <div className="ex-toggle">
        <button
          type="button"
          className="toggle-btn"
          aria-expanded={showMistakes}
          onClick={() => setShowMistakes((v) => !v)}
        >
          <span>常见错误</span>
          <span className="chev">{showMistakes ? '▾' : '▸'}</span>
        </button>
        {showMistakes && (
          <ul className="ex-list ex-mistakes">
            {exercise.mistakes.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="ex-criteria">
        <div className="ex-label">达标标准</div>
        <p>{exercise.masteryCriteria}</p>
      </div>
    </section>
  );
}