import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Baseline } from '../types';
import { BASELINE_QUESTIONS, BaselineKey, TRIAL_RATINGS } from '../data/labels';
import { useAppStore } from '../store';
import { MetronomeEngine } from '../lib/metronome';
import { todayStr } from '../lib/date';
import Recorder from '../components/Recorder';

type AnswerKey = 'barre' | 'strum' | 'pick' | 'tabReading' | 'rhythm';

const TRIAL_EXERCISE_ID = 'TRIAL';

/**
 * 基线评估：5 题必答问卷 + 可选试弹任务（Em–G–D–C，80 BPM，录 30 秒回听自评）。
 * 首次启动必须完成问卷后才能进入应用。
 */
export default function Onboarding() {
  const navigate = useNavigate();
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  const settings = useAppStore((s) => s.settings);
  const today = todayStr();

  const [step, setStep] = useState<0 | 1>(0);
  const [answers, setAnswers] = useState<Partial<Record<AnswerKey, string>>>({});
  const [trial, setTrial] = useState<'good' | 'ok' | 'hard' | undefined>(undefined);

  const answeredCount = BASELINE_QUESTIONS.filter((q) => !!answers[q.key]).length;
  const allAnswered = answeredCount === BASELINE_QUESTIONS.length;

  /* ---------- 试弹任务的 80 BPM 节拍器 ---------- */
  const engineRef = useRef<MetronomeEngine | null>(null);
  const [running, setRunning] = useState(false);
  const [countingIn, setCountingIn] = useState(false);
  const [beat, setBeat] = useState<number | null>(null);

  useEffect(
    () => () => {
      engineRef.current?.stop();
    },
    [],
  );

  const toggleTrialMetronome = () => {
    if (!engineRef.current) engineRef.current = new MetronomeEngine();
    const eng = engineRef.current;
    if (running) {
      eng.stop();
      setRunning(false);
      setBeat(null);
      setCountingIn(false);
      return;
    }
    eng.onBeat = (b, isCountIn) => {
      setBeat(b);
      setCountingIn(isCountIn);
    };
    eng.start({ bpm: 80, countIn: settings.countInBeats, sound: settings.clickSound });
    setRunning(true);
    setCountingIn(settings.countInBeats > 0);
    setBeat(null);
  };

  const finish = () => {
    if (!allAnswered) return;
    const baseline: Baseline = {
      barre: answers.barre as Baseline['barre'],
      strum: answers.strum as Baseline['strum'],
      pick: answers.pick as Baseline['pick'],
      tabReading: answers.tabReading as Baseline['tabReading'],
      rhythm: answers.rhythm as Baseline['rhythm'],
    };
    if (trial) baseline.trial = trial;
    completeOnboarding(baseline);
    navigate('/', { replace: true });
  };

  return (
    <div className="onboarding">
      <header className="ob-head">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            ♪
          </span>
          <span className="brand-name">吉他每日练习</span>
        </div>
        <span className="ob-step-chip">{step === 0 ? '第 1 步 / 共 2 步 · 基线问卷' : '第 2 步 / 共 2 步 · 试弹任务（可选）'}</span>
      </header>

      {step === 0 && (
        <main className="ob-main">
          <h1 className="ob-title">先做个起点评估</h1>
          <p className="ob-desc">
            5 个问题，约 1 分钟。评估结果用来确定你的起点：例如拨片经验较丰富时，拨片课程会从更高的初始档位开始；基线记录也会保存在进度页，作为起点参考。
          </p>

          <div className="ob-questions">
            {BASELINE_QUESTIONS.map((q, qi) => (
              <fieldset key={q.key} className="ob-q">
                <legend className="ob-q-title">
                  <span className="ob-q-num">{qi + 1}</span>
                  {q.question}
                  <span className="req">必答</span>
                </legend>
                <div className="ob-options">
                  {q.options.map((opt) => {
                    const checked = answers[q.key] === opt.value;
                    return (
                      <label key={opt.value} className={`ob-opt${checked ? ' checked' : ''}`}>
                        <input
                          type="radio"
                          name={q.key}
                          value={opt.value}
                          checked={checked}
                          onChange={() => setAnswers((a) => ({ ...a, [q.key as BaselineKey]: opt.value }))}
                        />
                        <span className="ob-opt-label">{opt.label}</span>
                        {opt.desc && <span className="ob-opt-desc">{opt.desc}</span>}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>

          <div className="ob-actions">
            <span className="muted small">
              已答 {answeredCount} / {BASELINE_QUESTIONS.length} 题
            </span>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={!allAnswered}
              onClick={() => setStep(1)}
            >
              下一步：试弹任务 →
            </button>
          </div>
        </main>
      )}

      {step === 1 && (
        <main className="ob-main">
          <h1 className="ob-title">试弹任务（可选）</h1>
          <p className="ob-desc">
            用 80 BPM 循环弹 Em → G → D → C：每和弦 4 拍，录 30 秒，然后回听并给自己一个评价。不做也可以直接跳过——它不会改变课程起点，只是帮你留下一份起点参考。
          </p>

          <div className="ob-trial">
            <section className="panel">
              <div className="panel-title">弹奏要求</div>
              <ol className="ex-list">
                <li>
                  <strong>顺序</strong>：Em → G → D → C，循环；每小节换一个和弦（4/4 拍，每和弦 4 拍）。
                </li>
                <li>
                  <strong>速度</strong>：80 BPM。可用下方节拍器（带 4 拍预备拍）。
                </li>
                <li>
                  <strong>和弦指型</strong>：Em（5 弦 2 品、4 弦 2 品）；G（6 弦 3 品、5 弦 2 品、1 弦 3 品）；D（3 弦 2 品、2 弦 3 品、1 弦 2 品）；C（5 弦 3 品、4 弦 2 品、2 弦 1 品）。
                </li>
                <li>
                  <strong>录音</strong>：录 30 秒左右（最多 5 分钟），停止后自动保存，可在下方回听。
                </li>
              </ol>

              <div className="ob-metro">
                <button
                  type="button"
                  className={`btn ${running ? 'btn-stop' : 'btn-primary'}`}
                  onClick={toggleTrialMetronome}
                >
                  {running ? '■ 停止节拍器' : '▶ 80 BPM 节拍器'}
                </button>
                <div className="metro-beats" aria-hidden="true">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className={`beat-dot${i === 0 ? ' accent' : ''}${running && beat === i ? ' on' : ''}`} />
                  ))}
                </div>
                <span className="muted small">{running ? (countingIn ? '预备拍…' : '80 BPM · 4/4') : '点击开始（4 拍预备拍）'}</span>
              </div>
            </section>

            <section className="panel">
              <div className="panel-title">录音并回听</div>
              <Recorder exerciseId={TRIAL_EXERCISE_ID} date={today} bpm={80} />
            </section>

            <section className="panel">
              <div className="panel-title">回听后的自评（可选）</div>
              <div className="trial-ratings" role="radiogroup" aria-label="试弹自评">
                {TRIAL_RATINGS.map((r) => (
                  <label key={r.value} className={`trial-rating${trial === r.value ? ' checked' : ''}`}>
                    <input
                      type="radio"
                      name="trial"
                      value={r.value}
                      checked={trial === r.value}
                      onChange={() => setTrial(r.value)}
                    />
                    <span className="trial-rating-label">{r.label}</span>
                    <span className="trial-rating-desc">{r.desc}</span>
                  </label>
                ))}
              </div>
            </section>
          </div>

          <div className="ob-actions">
            <button
              type="button"
              className="btn btn-ghost btn-lg"
              onClick={() => {
                if (running) toggleTrialMetronome();
                setTrial(undefined);
                finish();
              }}
            >
              跳过试弹，完成评估
            </button>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={() => {
                if (running) toggleTrialMetronome();
                finish();
              }}
            >
              完成评估，生成今日计划
            </button>
          </div>
        </main>
      )}
    </div>
  );
}