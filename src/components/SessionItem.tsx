import { useCallback, useEffect, useRef, useState } from 'react';
import { Exercise, Settings } from '../types';
import { useAppStore } from '../store';
import { MetronomeEngine } from '../lib/metronome';
import { slowPracticeBpm } from '../lib/progression';
import { formatDuration } from '../lib/format';
import { toast } from '../lib/toast';
import ExerciseCard from './ExerciseCard';
import TabView from './TabView';
import Metronome from './Metronome';
import Recorder from './Recorder';
import EarGame, { EAR_ROUND_LENGTH } from './EarGame';

export interface ItemResult {
  bpm: number;
  cleanTakes: number;
}

interface Props {
  exercise: Exercise;
  date: string;
  minutes: number;
  isLast: boolean;
  settings: Settings;
  onCompleted: (res: ItemResult) => void;
}

interface Checks {
  clean: boolean;
  steady: boolean;
  relaxed: boolean;
}

const NO_CHECKS: Checks = { clean: false, steady: false, relaxed: false };

/**
 * 单个练习项：练习卡 + TAB（或耳训）+ 节拍器 + 自评 + 录音 + 完成按钮。
 * 每个练习项用 key 强制独立挂载，离开时自动停止节拍器并释放麦克风。
 */
export default function SessionItem({ exercise, date, minutes, isLast, settings, onCompleted }: Props) {
  const exState = useAppStore((s) => s.exerciseStates[exercise.id]);
  const recordCleanTake = useAppStore((s) => s.recordCleanTake);
  const recordFailTake = useAppStore((s) => s.recordFailTake);
  const recordCompletion = useAppStore((s) => s.recordCompletion);
  const recordEarRound = useAppStore((s) => s.recordEarRound);

  const ladder = exercise.bpmLadder;
  const isEar = !!exercise.earGame;
  const isLadder = ladder.length > 0;
  /** 无阶梯、非耳训、非热身（如推弦/揉弦）的练习可「记完成一次」；固定热身项不计入掌握进度 */
  const trackCompletion = !isLadder && !isEar && exercise.category !== 'warmup';
  const curIdx = exState ? Math.min(Math.max(exState.bpmIndex, 0), Math.max(ladder.length - 1, 0)) : 0;
  const targetBpm = isLadder ? ladder[curIdx] : 0;
  const streak = exState?.cleanStreak ?? 0;
  const completions = exState?.completions ?? 0;

  /* ---------- 分段练习（整段 / A 段 / B 段） ---------- */
  const [section, setSection] = useState<'all' | 'A' | 'B'>('all');
  const measureCount = exercise.tab?.measures.length ?? 0;
  const canSplit = measureCount >= 2;
  const cut = Math.ceil(measureCount / 2);
  const aRange = cut === 1 ? '第 1 小节' : `第 1–${cut} 小节`;
  const bRange = measureCount - cut === 1 ? `第 ${cut + 1} 小节` : `第 ${cut + 1}–${measureCount} 小节`;
  const slowBpm = isLadder ? slowPracticeBpm(targetBpm) : 0;

  /** 本项练法：把「慢速分段 → 拼接 → 连续 3 次干净 → 录音回听 → 纠错」落到当前练习 */
  const methodSteps: string[] = isLadder
    ? [
        canSplit
          ? `慢速分段：点节拍器「慢练 ${slowBpm}」，先只练 A 段（${aRange}）或最难的 1 小节，连续 3 次不出错。`
          : `慢速分段：点节拍器「慢练 ${slowBpm}」，把内容拆成小动作，连续 3 次不出错。`,
        `拼接提速：回到 ${targetBpm} BPM，${canSplit ? '按 A 段 → B 段 → 整段的顺序' : '把内容'}连起来，节拍器全程不断。`,
        '连续 3 次干净：在右侧勾选三项自评，每完成 1 遍点一次「记一次干净」，连续 3 次自动进阶。',
        '录音回听：至少录 1 遍整段，只找 1 个最想改的问题，下一遍专门改它。',
        '出错就退阶：任何错音或停顿都点「本次未通过」，回到慢速把出错点单独循环，不带错提速。',
      ]
    : isEar
      ? [
          '每遍认真听音高与音色，可用「再听一次」多听 1 次，但不要靠乱猜。',
          '先排除明显不对的选项，再在剩下的选项之间比较。',
          '一组 10 题，答对 8 题及以上即掌握；未达到 80% 就点「再来一组」。',
          '错题记下“正确答案是什么感觉”，下一组重点留意。',
        ]
      : trackCompletion
        ? [
            '按动作要点先慢速分解，确认每个动作都做对。',
            '每练完一遍对照达标标准，再点「记完成一次」。',
            '累计完成 3 次即掌握；用录音自检回听一次，记下最想改的 1 个问题。',
          ]
        : [
            '按动作要点从手指到手腕依次完成，呼吸自然，不追求速度。',
            '动作要轻、幅度小；感到僵硬就甩手放松 10 秒再继续。',
            '固定热身不计入掌握进度，做完即可点「完成本项」。',
          ];

  /* ---------- 节拍器 ---------- */
  const engineRef = useRef<MetronomeEngine | null>(null);
  if (!engineRef.current) engineRef.current = new MetronomeEngine();
  const [bpm, setBpm] = useState<number>(isLadder ? targetBpm : 80);
  const [running, setRunning] = useState(false);
  const [countingIn, setCountingIn] = useState(false);
  const [beat, setBeat] = useState<number | null>(null);

  useEffect(
    () => () => {
      engineRef.current?.stop();
    },
    [],
  );

  useEffect(() => {
    engineRef.current?.setSound(settings.clickSound);
  }, [settings.clickSound]);

  // 节拍器默认开启（红线：进入练习时自动开始；若浏览器尚未允许播放音频则静默等待手动点击）
  useEffect(() => {
    if (!settings.metronomeDefaultOn || !isLadder) return;
    const eng = engineRef.current;
    if (!eng) return;
    try {
      eng.onBeat = (b, isCountIn) => {
        setBeat(b);
        setCountingIn(isCountIn);
      };
      eng.start({ bpm, countIn: settings.countInBeats, sound: settings.clickSound });
      setRunning(true);
      setCountingIn(settings.countInBeats > 0);
      setBeat(null);
    } catch {
      // 没有可用的 AudioContext 时，等用户手动点击「开始」
    }
    // 仅在进入本练习时自动启动一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopMetronome = useCallback(() => {
    engineRef.current?.stop();
    setRunning(false);
    setCountingIn(false);
    setBeat(null);
  }, []);

  const handleToggle = () => {
    const eng = engineRef.current;
    if (!eng) return;
    if (running) {
      stopMetronome();
      return;
    }
    try {
      eng.onBeat = (b, isCountIn) => {
        setBeat(b);
        setCountingIn(isCountIn);
      };
      eng.start({ bpm, countIn: settings.countInBeats, sound: settings.clickSound });
      setRunning(true);
      setCountingIn(settings.countInBeats > 0);
      setBeat(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : '无法启动节拍器，请检查浏览器音频设置', 'error');
    }
  };

  const handleBpmChange = (next: number) => {
    setBpm(next);
    if (running) engineRef.current?.setBpm(next);
  };

  /* ---------- 本项计时 ---------- */
  const startRef = useRef(Date.now());
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  /* ---------- 自评与记录 ---------- */
  const [checks, setChecks] = useState<Checks>(NO_CHECKS);
  const [cleanTakes, setCleanTakes] = useState(0);
  const allChecked = checks.clean && checks.steady && checks.relaxed;
  const bpmOk = isLadder && bpm >= targetBpm;
  const mastered = !!exState?.mastered;

  const handleClean = () => {
    if (!isLadder || !allChecked || !bpmOk) return;
    const res = recordCleanTake(exercise.id, date);
    setCleanTakes((n) => n + 1);
    setChecks(NO_CHECKS);
    if (res.outcome === 'advance') {
      setBpm(res.bpm);
      if (running) engineRef.current?.setBpm(res.bpm);
      toast(`连续 3 次干净，进阶到 ${res.bpm} BPM！节拍器已切换到新档位。`, 'advance');
    } else if (res.outcome === 'mastered') {
      toast(`在最高档 ${res.bpm} BPM 连续 3 次干净，已掌握「${exercise.title}」！`, 'mastered');
    } else {
      toast(`已记录第 ${res.streak}/3 次干净`, 'ok');
    }
  };

  const handleFail = () => {
    recordFailTake(exercise.id, date);
    setChecks(NO_CHECKS);
    toast('已记为未通过：连击清零，档位不变。放慢速度把动作做对再提速。', 'error');
  };

  const handleCompletion = () => {
    const res = recordCompletion(exercise.id, date);
    const n = Math.min(completions + 1, 3);
    if (res.newlyMastered) {
      toast(`累计完成 3 次，已掌握「${exercise.title}」！`, 'mastered');
    } else {
      toast(`已记录完成 1 次（${n}/3）`, 'ok');
    }
  };

  /* ---------- 耳训 ---------- */
  const [earDone, setEarDone] = useState(false);
  const handleEarRoundDone = useCallback(
    (correct: number, total: number) => {
      const res = recordEarRound(exercise.id, correct, total, date);
      setEarDone(true);
      const passed = total > 0 && correct / total >= 0.8;
      if (res.newlyMastered) {
        toast(`答对 ${correct}/${total}，正确率达标，已掌握「${exercise.title}」！`, 'mastered');
      } else if (passed) {
        toast(`答对 ${correct}/${total}，正确率达标。`, 'ok');
      } else {
        toast(`答对 ${correct}/${total}，未达到 80%，可以再来一组。`, 'error');
      }
    },
    [exercise.id, exercise.title, date, recordEarRound],
  );

  /* ---------- 完成本项 ---------- */
  const canComplete = !isEar || earDone;
  const handleComplete = () => {
    if (running) stopMetronome();
    onCompleted({ bpm: isLadder ? targetBpm : 0, cleanTakes });
  };

  return (
    <div className="session-grid">
      <div className="session-main">
        <ExerciseCard exercise={exercise} state={exState} />

        <section className="panel method-panel" aria-label="本项练法">
          <div className="panel-head">
            <div className="panel-title">本项练法</div>
            <span className="muted small">先慢后快 · 不带错提速</span>
          </div>
          <ol className="method-steps">
            {methodSteps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </section>

        {exercise.tab && (
          <section className="panel tab-panel" aria-label="六线谱">
            <div className="panel-head">
              <div className="panel-title">六线谱 TAB</div>
              {canSplit && (
                <div className="seg" role="group" aria-label="分段练习">
                  <button
                    type="button"
                    className={`seg-btn${section === 'all' ? ' active' : ''}`}
                    aria-pressed={section === 'all'}
                    onClick={() => setSection('all')}
                  >
                    整段
                  </button>
                  <button
                    type="button"
                    className={`seg-btn${section === 'A' ? ' active' : ''}`}
                    aria-pressed={section === 'A'}
                    onClick={() => setSection('A')}
                  >
                    A 段 · {cut} 小节
                  </button>
                  <button
                    type="button"
                    className={`seg-btn${section === 'B' ? ' active' : ''}`}
                    aria-pressed={section === 'B'}
                    onClick={() => setSection('B')}
                  >
                    B 段 · {measureCount - cut} 小节
                  </button>
                </div>
              )}
            </div>
            <p className={`tab-tip${section !== 'all' ? ' active' : ''}`}>
              {canSplit && section === 'A' && `正在循环 A 段（${aRange}）：连续 3 次无误后切到 B 段。`}
              {canSplit && section === 'B' && `正在循环 B 段（${bRange}）：连续 3 次无误后切回「整段」。`}
              {(!canSplit || section === 'all') &&
                (canSplit
                  ? '分段循环：先练 A 段，再练 B 段，最后整段连起来。'
                  : '整段谱面已完整显示，无需横向滑动。')}
              <span className="tab-tip-legend"> ↓ 下拨 / ↑ 上拨</span>
            </p>
            <TabView score={exercise.tab} section={section} ariaLabel={`${exercise.id} ${exercise.title} 六线谱`} />
          </section>
        )}

        {exercise.earGame && <EarGame spec={exercise.earGame} onRoundDone={handleEarRoundDone} />}
      </div>

      <aside className="session-side">
        <div className="panel tool-panel">
          <div className="panel-head">
            <div className="panel-title">本项计时</div>
            <span className="muted small">建议 {minutes} 分钟</span>
          </div>
          <div className="timer-display" aria-live="off">
            <span className="timer-num">{formatDuration(elapsed)}</span>
            <span className="muted small">已用时</span>
          </div>
        </div>

        {isLadder && (
          <div className="panel tool-panel">
            <div className="panel-head">
              <div className="panel-title">节拍器</div>
              {mastered && <span className="tag tag-ok">已掌握</span>}
            </div>
            <Metronome
              bpm={bpm}
              targetBpm={targetBpm}
              running={running}
              countingIn={countingIn}
              beat={beat}
              onToggle={handleToggle}
              onBpmChange={handleBpmChange}
            />
          </div>
        )}

        {isLadder && (
          <div className="panel eval-panel">
            <div className="panel-title">自评（本次演奏）</div>
            <div className="streak-row">
              <span>
                当前档位 <strong>{targetBpm} BPM</strong>
              </span>
              <span>
                连续干净{' '}
                <strong className="streak-num">
                  {streak}/3
                </strong>
                <span className="streak-dots" aria-hidden="true">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className={`sdot${i < streak ? ' on' : ''}`} />
                  ))}
                </span>
              </span>
            </div>

            <label className="check-row">
              <input
                type="checkbox"
                checked={checks.clean}
                onChange={(e) => setChecks((c) => ({ ...c, clean: e.target.checked }))}
              />
              <span>
                <strong>干净</strong>
                <em>没有杂音、漏音、闷音</em>
              </span>
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={checks.steady}
                onChange={(e) => setChecks((c) => ({ ...c, steady: e.target.checked }))}
              />
              <span>
                <strong>稳定</strong>
                <em>跟住节拍器，没有抢拍、拖拍</em>
              </span>
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={checks.relaxed}
                onChange={(e) => setChecks((c) => ({ ...c, relaxed: e.target.checked }))}
              />
              <span>
                <strong>放松</strong>
                <em>手腕、手指、肩颈没有僵硬</em>
              </span>
            </label>

            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={!allChecked || !bpmOk}
              onClick={handleClean}
            >
              记一次干净
            </button>
            {!bpmOk ? (
              <p className="eval-hint warn">需在 {targetBpm} BPM 下完成（当前节拍器 {bpm} BPM），慢练不计入干净次数。</p>
            ) : !allChecked ? (
              <p className="eval-hint">三项自评全部勾选后，才能记录一次「干净」。</p>
            ) : (
              <p className="eval-hint ok">连续 3 次干净即可{curIdx < ladder.length - 1 ? '进阶' : '掌握'}；本次干净次数 {cleanTakes}。</p>
            )}
            <button type="button" className="btn btn-ghost btn-block" onClick={handleFail}>
              本次未通过（重置连击）
            </button>
          </div>
        )}

        {trackCompletion && (
          <div className="panel eval-panel">
            <div className="panel-title">练习记录</div>
            <p className="eval-hint">
              本练习不设 BPM 阶梯，累计完成 3 次即掌握（当前 {Math.min(completions, 3)}/3）。
            </p>
            <button type="button" className="btn btn-primary btn-block" onClick={handleCompletion}>
              记完成一次
            </button>
          </div>
        )}

        {!isLadder && !isEar && !trackCompletion && (
          <div className="panel eval-panel">
            <div className="panel-title">固定热身项</div>
            <p className="eval-hint">完成全部热身动作即可，不计入掌握进度。</p>
          </div>
        )}

        {!isEar && (
          <div className="panel rec-panel">
            <div className="panel-title">录音自检</div>
            <Recorder exerciseId={exercise.id} date={date} bpm={isLadder ? targetBpm : undefined} />
          </div>
        )}
      </aside>

      <div className="session-actions">
        <button
          type="button"
          className="btn btn-primary btn-lg"
          disabled={!canComplete}
          onClick={handleComplete}
        >
          {isLast ? '完成并结束' : '完成本项 →'}
        </button>
        {isEar && !earDone && (
          <span className="muted small">先完成一组 {EAR_ROUND_LENGTH} 题耳训并查看结果，才能完成本项。</span>
        )}
        {isLadder && cleanTakes === 0 && (
          <span className="muted small">今天这项还没有「干净」记录，也可以直接完成本项。</span>
        )}
      </div>
    </div>
  );
}