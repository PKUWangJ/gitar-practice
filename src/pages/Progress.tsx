import { useMemo, useState } from 'react';
import { useAppStore } from '../store';
import { calcStreak, todayStr } from '../lib/date';
import { formatHumanDate, itemTitle, logExerciseSummary } from '../lib/format';
import { CATEGORY_TITLES, baselineAnswers } from '../data/labels';
import { EXERCISES, EXERCISE_MAP } from '../data/curriculum';
import BPMChart from '../components/BPMChart';

export default function Progress() {
  const profile = useAppStore((s) => s.profile);
  const exerciseStates = useAppStore((s) => s.exerciseStates);
  const logs = useAppStore((s) => s.logs);
  const practiceDays = useAppStore((s) => s.practiceDays);
  const today = todayStr();

  const streak = calcStreak(practiceDays, today);
  const totalDays = practiceDays.length;
  const totalMinutes = logs.reduce((sum, l) => sum + l.exercises.reduce((s, e) => s + e.minutes, 0), 0);

  const ladderExercises = useMemo(() => EXERCISES.filter((ex) => ex.bpmLadder.length > 0), []);
  const withHistory = ladderExercises.filter((ex) => (exerciseStates[ex.id]?.history.length ?? 0) > 0);
  const [selectedId, setSelectedId] = useState<string>(() => withHistory[0]?.id ?? '');
  const selected = selectedId ? EXERCISE_MAP[selectedId] : undefined;
  const selectedHistory = selected ? exerciseStates[selected.id]?.history ?? [] : [];

  const historyLogs = useMemo(
    () => [...logs].sort((a, b) => b.date.localeCompare(a.date)),
    [logs],
  );

  const masteredList = useMemo(
    () =>
      EXERCISES.filter((ex) => exerciseStates[ex.id]?.mastered)
        .map((ex) => ({ ex, at: exerciseStates[ex.id]?.masteredAt }))
        .sort((a, b) => (a.at ?? '').localeCompare(b.at ?? '')),
    [exerciseStates],
  );

  const baselineRows = profile ? baselineAnswers(profile.baseline) : [];

  return (
    <div className="page progress">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">练习进度</p>
          <h1 className="page-title">进度</h1>
        </div>
      </header>

      <div className="stat-cards">
        <div className="stat-card">
          <span className="stat-num">{streak}</span>
          <span className="stat-label">连续练习天数</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">{totalDays}</span>
          <span className="stat-label">累计练习天数</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">{totalMinutes}</span>
          <span className="stat-label">累计练习分钟</span>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2 className="panel-title">BPM 曲线</h2>
          <label className="select-wrap">
            <span className="muted small">选择练习</span>
            <select
              className="select"
              aria-label="选择要查看 BPM 曲线的练习"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              <option value="">（请选择）</option>
              {ladderExercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.id} {ex.title}
                  {(exerciseStates[ex.id]?.history.length ?? 0) > 0 ? ` · ${exerciseStates[ex.id].history.length} 条记录` : ''}
                </option>
              ))}
            </select>
          </label>
        </div>
        {selected ? (
          <>
            <p className="muted small chart-note">
              {selected.id} {selected.title} · 当前档位{' '}
              {selected.bpmLadder[
                Math.min(Math.max(exerciseStates[selected.id]?.bpmIndex ?? 0, 0), selected.bpmLadder.length - 1)
              ]}{' '}
              BPM · 按日期取当日最高 BPM（红点为当日出现过「未通过」）
            </p>
            <BPMChart history={selectedHistory} title={`${selected.id} ${selected.title}`} />
          </>
        ) : (
          <p className="muted empty-hint">
            还没有 BPM 记录。完成基线评估后，在练习页记录「干净」或「未通过」，这里会按练习生成 BPM 曲线；也可以在上方选择一个练习查看。
          </p>
        )}
      </section>

      <section className="panel">
        <h2 className="panel-title">历史记录</h2>
        {historyLogs.length === 0 ? (
          <p className="muted empty-hint">还没有练习记录。完成第一次今日计划后，这里会按日期列出每次练习的时长与内容。</p>
        ) : (
          <ul className="hist-list">
            {historyLogs.map((log) => (
              <li key={log.id} className="hist-item">
                <div className="hist-head">
                  <span className="hist-date">{formatHumanDate(log.date)}</span>
                  <span className="hist-meta">
                    <span className={`tag ${log.completed === false ? 'tag-warn' : 'tag-ok'}`}>
                      {log.completed === false ? '未完成' : '已完成'}
                    </span>
                    <span className="muted small">计划 {log.durationMin} 分钟</span>
                  </span>
                </div>
                <ul className="hist-ex">
                  {log.exercises.map((le, i) => (
                    <li key={i}>
                      <span>{itemTitle(le.exerciseId)}</span>
                      <span className="muted small"> · {logExerciseSummary(le)}</span>
                    </li>
                  ))}
                </ul>
                {log.note && <p className="hist-note">记录：{log.note}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2 className="panel-title">已掌握</h2>
        {masteredList.length === 0 ? (
          <p className="muted empty-hint">还没有已掌握的练习。每个练习在最高档 BPM 下连续 3 次干净（或无 BPM 阶梯练习达标）后会自动标记为已掌握。</p>
        ) : (
          <ul className="mastered-list">
            {masteredList.map(({ ex, at }) => (
              <li key={ex.id}>
                <span className="tag tag-ok">{ex.id}</span>
                <span>{ex.title}</span>
                <span className="muted small">{CATEGORY_TITLES[ex.category]}</span>
                {at && <span className="muted small">掌握于 {at}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {profile && (
        <section className="panel">
          <h2 className="panel-title">起点记录</h2>
          <p className="muted small">评估于 {profile.startedAt}</p>
          <dl className="baseline-list">
            {baselineRows.map((row, i) => (
              <div key={i} className="baseline-row">
                <dt>{row.question}</dt>
                <dd>{row.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}