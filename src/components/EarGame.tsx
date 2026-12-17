import { useState } from 'react';
import { EarGameSpec } from '../types';
import { playChord, playIntervalSeq, playNote } from '../lib/earAudio';

export const EAR_ROUND_LENGTH = 10;

interface Question {
  options: string[];
  answer: string;
  play: () => void;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickDistractors<T>(pool: T[], correct: T, count: number, eq: (a: T, b: T) => boolean): T[] {
  const others = pool.filter((x) => !eq(x, correct));
  return shuffle(others).slice(0, count);
}

const NOTE_POOL: { name: string; midi: number }[] = [
  { name: 'C', midi: 60 },
  { name: 'D', midi: 62 },
  { name: 'E', midi: 64 },
  { name: 'F', midi: 65 },
  { name: 'G', midi: 67 },
  { name: 'A', midi: 69 },
  { name: 'B', midi: 71 },
];

const CHORD_POOL: { label: string; midis: number[] }[] = [
  { label: 'C 大三和弦', midis: [60, 64, 67] },
  { label: 'D 大三和弦', midis: [62, 66, 69] },
  { label: 'E 大三和弦', midis: [64, 68, 71] },
  { label: 'F 大三和弦', midis: [65, 69, 72] },
  { label: 'G 大三和弦', midis: [67, 71, 74] },
  { label: 'A 大三和弦', midis: [69, 73, 76] },
  { label: 'Am 小三和弦', midis: [69, 72, 76] },
  { label: 'Em 小三和弦', midis: [64, 67, 71] },
  { label: 'Dm 小三和弦', midis: [62, 65, 69] },
];

const INTERVALS: { label: string; semitones: number }[] = [
  { label: '小三度', semitones: 3 },
  { label: '大三度', semitones: 4 },
  { label: '纯四度', semitones: 5 },
  { label: '纯五度', semitones: 7 },
];

export const EAR_GAME_META: Record<EarGameSpec['type'], { title: string; desc: string; playLabel: string }> = {
  note: {
    title: '单音听辨',
    desc: '系统随机播放 C 大调中的一个音（C4–B4），请从 4 个选项中选出它的音名。',
    playLabel: '再听一次',
  },
  chord: {
    title: '大小三和弦',
    desc: '系统播放一个三和弦，请从 3 个选项中选出它是哪一个和弦。',
    playLabel: '再听一次',
  },
  interval: {
    title: '音程听辨',
    desc: '系统依次播放两个音（上行），请判断它们之间的音程。',
    playLabel: '再听一次',
  },
};

function makeQuestion(type: EarGameSpec['type']): Question {
  if (type === 'note') {
    const target = NOTE_POOL[Math.floor(Math.random() * NOTE_POOL.length)];
    const others = pickDistractors(NOTE_POOL, target, 3, (a, b) => a.name === b.name);
    return {
      options: shuffle([target, ...others]).map((n) => n.name),
      answer: target.name,
      play: () => playNote(target.midi, 1.0, 0, 0.3),
    };
  }
  if (type === 'chord') {
    const target = CHORD_POOL[Math.floor(Math.random() * CHORD_POOL.length)];
    const others = pickDistractors(CHORD_POOL, target, 2, (a, b) => a.label === b.label);
    return {
      options: shuffle([target, ...others]).map((c) => c.label),
      answer: target.label,
      play: () => playChord(target.midis, 1.5),
    };
  }
  const iv = INTERVALS[Math.floor(Math.random() * INTERVALS.length)];
  // 根音 C4–G4（midi 60–67）
  const root = 60 + Math.floor(Math.random() * 8);
  return {
    options: shuffle(INTERVALS.map((i) => i.label)),
    answer: iv.label,
    play: () => playIntervalSeq(root, root + iv.semitones),
  };
}

type Stage = 'idle' | 'question' | 'answered' | 'done';

interface Props {
  spec: EarGameSpec;
  /** 每组 10 题答完后回调（correct 为答对题数） */
  onRoundDone: (correct: number, total: number) => void;
}

export default function EarGame({ spec, onRoundDone }: Props) {
  const [stage, setStage] = useState<Stage>('idle');
  const [qIndex, setQIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [question, setQuestion] = useState<Question | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const meta = EAR_GAME_META[spec.type];

  const safePlay = (q: Question) => {
    try {
      q.play();
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : '无法播放音频，请检查浏览器音频设置');
    }
  };

  const ask = (index: number) => {
    const q = makeQuestion(spec.type);
    setQuestion(q);
    setSelected(null);
    setQIndex(index);
    setStage('question');
    safePlay(q);
  };

  const handleStart = () => {
    setCorrect(0);
    setQIndex(0);
    ask(0);
  };

  const handleChoose = (opt: string) => {
    if (stage !== 'question' || !question) return;
    setSelected(opt);
    if (opt === question.answer) setCorrect((c) => c + 1);
    setStage('answered');
  };

  const handleNext = () => {
    if (qIndex + 1 >= EAR_ROUND_LENGTH) {
      setStage('done');
      onRoundDone(correct, EAR_ROUND_LENGTH);
    } else {
      ask(qIndex + 1);
    }
  };

  const passed = correct / EAR_ROUND_LENGTH >= 0.8;

  return (
    <section className="ear-game" aria-label={meta.title}>
      <div className="ear-head">
        <h3 className="ear-title">{meta.title}</h3>
        <span className="muted small">每组 {EAR_ROUND_LENGTH} 题 · 答对 8 题及以上即掌握</span>
      </div>
      <p className="ear-desc">{meta.desc}</p>

      {stage === 'idle' && (
        <div className="ear-idle">
          <button type="button" className="btn btn-primary btn-lg" onClick={handleStart}>
            ▶ 开始本组（{EAR_ROUND_LENGTH} 题）
          </button>
        </div>
      )}

      {(stage === 'question' || stage === 'answered') && question && (
        <div className="ear-body">
          <div className="ear-progress">
            <span>
              第 <strong>{qIndex + 1}</strong> / {EAR_ROUND_LENGTH} 题
            </span>
            <span>已答对 {correct} 题</span>
          </div>
          <div className="ear-play-row">
            <button type="button" className="btn" onClick={() => safePlay(question)} aria-label={meta.playLabel}>
              ♪ {meta.playLabel}
            </button>
            <span className="muted small">每次作答前只能听 1–2 遍，凭听觉判断</span>
          </div>

          <div className={`ear-options count-${question.options.length}`}>
            {question.options.map((opt) => {
              const isAnswer = opt === question.answer;
              const isPicked = opt === selected;
              let cls = 'ear-opt';
              if (stage === 'answered') {
                if (isAnswer) cls += ' right';
                else if (isPicked) cls += ' wrong';
                else cls += ' dim';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  className={cls}
                  disabled={stage === 'answered'}
                  onClick={() => handleChoose(opt)}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {stage === 'answered' && (
            <div className={`ear-feedback ${selected === question.answer ? 'ok' : 'bad'}`} role="status">
              {selected === question.answer ? (
                <span>✓ 回答正确</span>
              ) : (
                <span>
                  ✗ 回答错误，正确答案是 <strong>{question.answer}</strong>
                </span>
              )}
              <button type="button" className="btn btn-primary" onClick={handleNext}>
                {qIndex + 1 >= EAR_ROUND_LENGTH ? '查看本组结果' : '下一题 →'}
              </button>
            </div>
          )}
        </div>
      )}

      {stage === 'done' && (
        <div className="ear-done" role="status">
          <div className="ear-score">
            本组结果：答对 <strong>{correct}</strong> / {EAR_ROUND_LENGTH}
          </div>
          <p className={passed ? 'ok-text' : 'warn-text'}>
            {passed ? '正确率达到 80%，已达标。' : '正确率未达到 80%，可再练一组加深听觉印象。'}
          </p>
          <button type="button" className="btn" onClick={handleStart}>
            ↻ 再来一组
          </button>
        </div>
      )}

      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}