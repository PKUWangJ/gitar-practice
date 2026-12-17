import { useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DailyPlan, DurationOption, LoggedExercise, PracticeLog } from '../types';
import { pickAppState, useAppStore } from '../store';
import { flattenPlan, generatePlan, isDurationOption, RELAX_ID } from '../lib/plan';
import { getExercise } from '../data/curriculum';
import { formatDuration, formatHumanDate, itemTitle, logExerciseSummary } from '../lib/format';
import { genId, getAllRecordings, StoredRecording } from '../lib/storage';
import { todayStr } from '../lib/date';
import SessionItem, { ItemResult } from '../components/SessionItem';
import AudioList from '../components/AudioList';
import ConfirmDialog from '../components/ConfirmDialog';

export const RELAX_TIPS = [
  '双手轻轻甩动 20 秒，让手腕和前臂完全放松。',
  '手臂伸直，轻拉指尖、掌心向前保持 15 秒；再手背向前保持 15 秒，各做 2 组。',
  '缓慢转动颈部与肩膀，深呼吸 3 次。',
  '如果今天某个练习不太顺，在下面记录一句感受，明天继续。',
];

/**
 * 全屏练习页：按今日计划逐项练习（?d=15|30|45）。
 * 隐藏主导航，仅保留「退出」；中途退出写 completed:false 的 log 并保留已记录数据。
 */
export default function Session() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const profile = useAppStore((s) => s.profile);
  const settings = useAppStore((s) => s.settings);
  const finishSession = useAppStore((s) => s.finishSession);
  const markTabGuideSeen = useAppStore((s) => s.markTabGuideSeen);
  const today = todayStr();

  const rawDuration = Number(params.get('d'));
  const duration: DurationOption = isDurationOption(rawDuration) ? rawDuration : 30;

  // 计划只在进入练习页时生成一次，避免练习过程中记录数据后计划发生跳动
  const [plan] = useState<DailyPlan>(() => generatePlan(duration, pickAppState(useAppStore.getState()), today));
  const items = useMemo(() => flattenPlan(plan), [plan]);

  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<LoggedExercise[]>([]);
  const [note, setNote] = useState('');
  const [finished, setFinished] = useState<{ log: PracticeLog; elapsedSec: number } | null>(null);
  const [recap, setRecap] = useState<StoredRecording[]>([]);
  const [exitOpen, setExitOpen] = useState(false);
  const startRef = useRef(Date.now());

  const [guideOpen, setGuideOpen] = useState<boolean>(() => {
    const st = useAppStore.getState();
    return st.profile?.baseline.tabReading === 'no' && !st.settings.tabGuideSeen;
  });

  if (!profile) return null;

  const finalize = (entries: LoggedExercise[], completed: boolean) => {
    const log: PracticeLog = {
      id: genId('log'),
      date: today,
      durationMin: duration,
      exercises: entries,
      note: note.trim() ? note.trim() : undefined,
      completed,
    };
    finishSession(log);
    setFinished({
      log,
      elapsedSec: Math.max(1, Math.round((Date.now() - startRef.current) / 1000)),
    });
    void (async () => {
      try {
        const all = await getAllRecordings();
        setRecap(all.filter((r) => r.date === today));
      } catch {
        // 录音列表读取失败不影响总结页
      }
    })();
    window.scrollTo({ top: 0 });
  };

  const handleItemCompleted = (res: ItemResult) => {
    const cur = items[index];
    if (!cur) return;
    const entry: LoggedExercise = {
      exerciseId: cur.item.exerciseId,
      bpm: res.bpm,
      cleanTakes: res.cleanTakes,
      minutes: cur.item.minutes,
    };
    const nextDone = [...done, entry];
    if (index + 1 >= items.length) {
      finalize(nextDone, true);
    } else {
      setDone(nextDone);
      setIndex(index + 1);
      window.scrollTo({ top: 0 });
    }
  };

  const handleConfirmExit = () => {
    setExitOpen(false);
    if (done.length === 0) {
      navigate('/');
      return;
    }
    const log: PracticeLog = {
      id: genId('log'),
      date: today,
      durationMin: duration,
      exercises: done,
      completed: false,
    };
    finishSession(log);
    navigate('/');
  };

  /* ---------------- 总结页 ---------------- */
  if (finished) {
    return (
      <div className="session session-summary">
        <header className="summary-head">
          <h1>本次练习完成</h1>
          <p className="muted">{formatHumanDate(today)}</p>
        </header>

        <div className="summary-stats">
          <div className="stat">
            <span className="stat-num">{formatDuration(finished.elapsedSec)}</span>
            <span className="stat-label">用时</span>
          </div>
          <div className="stat">
            <span className="stat-num">{finished.log.exercises.length} 项</span>
            <span className="stat-label">完成项</span>
          </div>
          <div className="stat">
            <span className="stat-num">{finished.log.durationMin} 分钟</span>
            <span className="stat-label">计划时长</span>
          </div>
        </div>

        <section className="panel">
          <div className="panel-title">完成项</div>
          {finished.log.exercises.length === 0 ? (
            <p className="muted">本次没有记录完成项。</p>
          ) : (
            <ul className="summary-list">
              {finished.log.exercises.map((le, i) => (
                <li key={i}>
                  <span className="summary-item-name">{itemTitle(le.exerciseId)}</span>
                  <span className="muted small">{logExerciseSummary(le)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-title">今日录音回放</div>
          <AudioList items={recap} emptyText="今天还没有录音。下次练习可以录一段回听，检查节奏与音色。" />
        </section>

        <section className="panel">
          <div className="panel-title">放松提示</div>
          <ul className="relax-list">
            {RELAX_TIPS.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </section>

        <div className="session-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate('/')}>
            返回今日
          </button>
        </div>
      </div>
    );
  }

  const cur = items[index];
  if (!cur) return null;

  const total = items.length;
  const remaining = items.slice(index).reduce((sum, it) => sum + it.item.minutes, 0);
  const block = plan.blocks.find((b) => b.key === cur.item.block);
  const isRelax = cur.item.exerciseId === RELAX_ID;
  const exercise = isRelax ? undefined : getExercise(cur.item.exerciseId);

  return (
    <div className="session">
      <header className="session-top">
        <div className="session-top-left">
          <span className="session-block">{block?.title ?? ''}</span>
          <span className="session-step">
            第 {index + 1} 项 / 共 {total} 项
          </span>
        </div>
        <div className="session-top-right">
          <span className="session-remain">剩余约 {remaining} 分钟</span>
          <button type="button" className="btn btn-ghost" aria-label="退出本次练习" onClick={() => setExitOpen(true)}>
            退出
          </button>
        </div>
      </header>

      <p className="session-sub">
        建议练习 {cur.item.minutes} 分钟
        {cur.item.reason ? ` · ${cur.item.reason}` : ''}
      </p>

      {isRelax ? (
        <>
          <div className="session-grid single">
            <div className="session-main">
              <section className="ex-card">
                <div className="ex-tags">
                  <span className="tag tag-cat">放松与记录</span>
                  <span className="tag">建议 {cur.item.minutes} 分钟</span>
                </div>
                <h2 className="ex-title">放松与记录</h2>
                <p className="ex-goal">
                  今天的练习完成了。花几分钟放松双手、记录一句感受，让下一次练习更顺。
                </p>
                <div className="ex-block">
                  <div className="ex-label">放松提示</div>
                  <ul className="ex-list">
                    {RELAX_TIPS.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
                <div className="ex-block">
                  <label className="ex-label" htmlFor="session-note">
                    今日记录（可选）
                  </label>
                  <textarea
                    id="session-note"
                    className="textarea"
                    rows={3}
                    placeholder="例如：P1.2 在 70 BPM 还是有点抢拍；右手比较紧……"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
              </section>
            </div>
          </div>
          <div className="session-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => finalize(done, true)}>
              完成并结束
            </button>
          </div>
        </>
      ) : exercise ? (
        <SessionItem
          key={`${index}-${exercise.id}`}
          exercise={exercise}
          date={today}
          minutes={cur.item.minutes}
          isLast={index + 1 >= total}
          settings={settings}
          onCompleted={handleItemCompleted}
        />
      ) : null}

      <ConfirmDialog
        open={exitOpen}
        title="退出本次练习？"
        message="退出后今日计划会标记为「未完成」；已记录的干净次数、进阶进度和录音都会保留。"
        confirmText="退出"
        cancelText="继续练习"
        danger
        onConfirm={handleConfirmExit}
        onCancel={() => setExitOpen(false)}
      />

      {guideOpen && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal modal-guide" role="dialog" aria-modal="true" aria-label="TAB 识谱引导">
            <h3 className="modal-title">先认识六线谱（TAB）</h3>
            <ul className="guide-list">
              <li>
                <strong>六条线 = 六根弦</strong>：最上面是 1 弦（高音 e），最下面是 6 弦（低音 E），左侧标有弦名。
              </li>
              <li>
                <strong>数字 = 品位</strong>：线上的数字表示按第几品，「0」表示空弦不按。
              </li>
              <li>
                <strong>从左到右依次弹</strong>：同一列上下对齐的数字要同时弹响。
              </li>
              <li>
                <strong>↓ / ↑ = 拨片方向</strong>：数字下方的箭头表示下拨或上拨。
              </li>
              <li>
                <strong>符干与符尾 = 时值</strong>：一条符尾是八分音符（半拍），两条符尾是十六分音符（四分之一拍）；三连音上方标有 3。
              </li>
              <li>
                <strong>和弦名（如 Em、C）</strong>标在小节上方，按对应和弦指型按弦即可。
              </li>
            </ul>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  markTabGuideSeen();
                  setGuideOpen(false);
                }}
              >
                我知道了，开始练习
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}