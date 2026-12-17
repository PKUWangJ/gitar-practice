import { Exercise, Stroke, TabEvent, TabMeasure, TabScore } from '../types';

/* ------------------------------------------------------------------ *
 * TAB 构建工具
 * ------------------------------------------------------------------ */

export const TUNING = ['E', 'A', 'D', 'G', 'B', 'e'];

type StringKey = 'E' | 'A' | 'D' | 'G' | 'B' | 'e';

const STRING_INDEX: Record<StringKey, number> = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };

interface Note {
  s: StringKey;
  f: number;
}

function fretsOf(notes: Partial<Record<StringKey, number>>): (number | null)[] {
  const out: (number | null)[] = [null, null, null, null, null, null];
  (Object.keys(notes) as StringKey[]).forEach((k) => {
    out[STRING_INDEX[k]] = notes[k] as number;
  });
  return out;
}

function ev(
  t: number,
  d: number,
  notes: Partial<Record<StringKey, number>>,
  extra?: { stroke?: Stroke; label?: string },
): TabEvent {
  const e: TabEvent = { t, d, frets: fretsOf(notes) };
  if (extra?.stroke) e.stroke = extra.stroke;
  if (extra?.label) e.label = extra.label;
  return e;
}

function notesToEvents(notes: Note[], opts: { step: number; dur: number; start?: number }): TabEvent[] {
  const start = opts.start ?? 0;
  return notes.map((n, i) => ev(start + i * opts.step, opts.dur, { [n.s]: n.f } as Partial<Record<StringKey, number>>));
}

function withStrokes(events: TabEvent[], mode: 'alternate' | 'down', first: Stroke = 'down'): TabEvent[] {
  return events.map((e, i) => {
    const stroke: Stroke = mode === 'down' ? 'down' : i % 2 === 0 ? first : first === 'down' ? 'up' : 'down';
    return { ...e, stroke };
  });
}

function measure(beats: number, events: TabEvent[]): TabMeasure {
  return { beats, events };
}

/** 把带全局拍位置的音符事件按 4/4 切分成小节，并把 t 转为小节内的拍位置 */
function splitMeasures(events: TabEvent[], beats = 4): TabMeasure[] {
  const out: TabMeasure[] = [];
  for (const e of events) {
    const mi = Math.floor((e.t + 1e-6) / beats);
    while (out.length <= mi) out.push(measure(beats, []));
    out[mi].events.push({
      ...e,
      t: Math.max(0, Number((e.t - mi * beats).toFixed(4))),
    });
  }
  return out;
}

function tab(...measures: TabMeasure[]): TabScore {
  return { tuning: TUNING, measures };
}

const repeatNote = (s: StringKey, f: number, count: number): Note[] =>
  Array.from({ length: count }, () => ({ s, f }));

type ChordShape = Partial<Record<StringKey, number>>;

const CHORD = {
  Em: { E: 0, A: 2, D: 2, G: 0, B: 0, e: 0 },
  G: { E: 3, A: 2, D: 0, G: 0, B: 0, e: 3 },
  D: { D: 0, G: 2, B: 3, e: 2 },
  C: { A: 3, D: 2, G: 0, B: 1, e: 0 },
} satisfies Record<string, ChordShape>;

interface StrumStep {
  t: number;
  d: number;
  stroke: Stroke;
}

/** R2：D DU UDU（八分网格：1 下、2 下、2& 上、3& 上、4 下、4& 上；3 与 1& 空挥） */
const PATTERN_A: StrumStep[] = [
  { t: 0, d: 0.5, stroke: 'down' },
  { t: 1, d: 0.5, stroke: 'down' },
  { t: 1.5, d: 0.5, stroke: 'up' },
  { t: 2.5, d: 0.5, stroke: 'up' },
  { t: 3, d: 0.5, stroke: 'down' },
  { t: 3.5, d: 0.5, stroke: 'up' },
];

/** R3：D DU D DU（1 下、2 下、2& 上、3 下、4 下、4& 上） */
const PATTERN_B: StrumStep[] = [
  { t: 0, d: 0.5, stroke: 'down' },
  { t: 1, d: 0.5, stroke: 'down' },
  { t: 1.5, d: 0.5, stroke: 'up' },
  { t: 2, d: 0.5, stroke: 'down' },
  { t: 3, d: 0.5, stroke: 'down' },
  { t: 3.5, d: 0.5, stroke: 'up' },
];

function strumMeasure(beats: number, pattern: StrumStep[], chord: ChordShape, label?: string): TabMeasure {
  return measure(
    beats,
    pattern.map((p, i) =>
      ev(p.t, p.d, chord, {
        stroke: p.stroke,
        ...(i === 0 && label ? { label } : {}),
      }),
    ),
  );
}

/* ------------------------------------------------------------------ *
 * 共用音型（各练习复用，保证内容一致）
 * ------------------------------------------------------------------ */

/** W2：6→1 弦 1-2-3-4 上行，再 1→6 弦 4-3-2-1 下行，共 48 个八分音符 / 6 小节 */
const W2_NOTES: Note[] = [
  ...(['E', 'A', 'D', 'G', 'B', 'e'] as StringKey[]).flatMap((s) => [1, 2, 3, 4].map((f) => ({ s, f }))),
  ...(['e', 'B', 'G', 'D', 'A', 'E'] as StringKey[]).flatMap((s) => [4, 3, 2, 1].map((f) => ({ s, f }))),
];

/** 相邻弦组（低音弦 → 高音弦） */
const PAIRS: [StringKey, StringKey][] = [
  ['E', 'A'],
  ['A', 'D'],
  ['D', 'G'],
  ['G', 'B'],
  ['B', 'e'],
];

/** W3：相邻弦 1221 品序，上行 5 组 + 下行 5 组，共 40 个八分音符 / 5 小节 */
const W3_NOTES: Note[] = [
  ...PAIRS.flatMap(([lo, hi]) => [
    { s: lo, f: 1 },
    { s: hi, f: 2 },
    { s: lo, f: 2 },
    { s: hi, f: 1 },
  ]),
  ...[...PAIRS].reverse().flatMap(([lo, hi]) => [
    { s: lo, f: 1 },
    { s: hi, f: 2 },
    { s: lo, f: 2 },
    { s: hi, f: 1 },
  ]),
];

/** P2.2：上行 1221，下行 2112 */
const P22_NOTES: Note[] = [
  ...PAIRS.flatMap(([lo, hi]) => [
    { s: lo, f: 1 },
    { s: hi, f: 2 },
    { s: lo, f: 2 },
    { s: hi, f: 1 },
  ]),
  ...[...PAIRS].reverse().flatMap(([lo, hi]) => [
    { s: lo, f: 2 },
    { s: hi, f: 1 },
    { s: lo, f: 1 },
    { s: hi, f: 2 },
  ]),
];

/** A 小调五声音阶第 1 把位（第 5 品附近）上行 12 音 */
const SHAPE1_UP: Note[] = [
  { s: 'E', f: 5 },
  { s: 'E', f: 8 },
  { s: 'A', f: 5 },
  { s: 'A', f: 7 },
  { s: 'D', f: 5 },
  { s: 'D', f: 7 },
  { s: 'G', f: 5 },
  { s: 'G', f: 7 },
  { s: 'B', f: 5 },
  { s: 'B', f: 8 },
  { s: 'e', f: 5 },
  { s: 'e', f: 8 },
];
const SHAPE1_DOWN: Note[] = [...SHAPE1_UP].reverse();

/** 第 8 品附近（第 2 把位）下行 12 音：D5 → C3 */
const SHAPE2_DOWN: Note[] = [
  { s: 'e', f: 10 },
  { s: 'e', f: 8 },
  { s: 'B', f: 10 },
  { s: 'B', f: 8 },
  { s: 'G', f: 9 },
  { s: 'G', f: 7 },
  { s: 'D', f: 10 },
  { s: 'D', f: 7 },
  { s: 'A', f: 10 },
  { s: 'A', f: 7 },
  { s: 'E', f: 10 },
  { s: 'E', f: 8 },
];

/** C 大调开放把位音阶（两个八度内）上行 12 音 */
const C_MAJOR_OPEN_UP: Note[] = [
  { s: 'A', f: 3 }, // C3
  { s: 'D', f: 0 }, // D3
  { s: 'D', f: 2 }, // E3
  { s: 'D', f: 3 }, // F3
  { s: 'G', f: 0 }, // G3
  { s: 'G', f: 2 }, // A3
  { s: 'B', f: 0 }, // B3
  { s: 'B', f: 1 }, // C4
  { s: 'B', f: 3 }, // D4
  { s: 'e', f: 0 }, // E4
  { s: 'e', f: 1 }, // F4
  { s: 'e', f: 3 }, // G4
];

/** P3.2：C 大调三度模进上行（C-E、D-F … C-E），16 音 */
const THIRD_UP: Note[] = [
  { s: 'A', f: 3 },
  { s: 'D', f: 2 }, // C3 E3
  { s: 'D', f: 0 },
  { s: 'D', f: 3 }, // D3 F3
  { s: 'D', f: 2 },
  { s: 'G', f: 0 }, // E3 G3
  { s: 'D', f: 3 },
  { s: 'G', f: 2 }, // F3 A3
  { s: 'G', f: 0 },
  { s: 'B', f: 0 }, // G3 B3
  { s: 'G', f: 2 },
  { s: 'B', f: 1 }, // A3 C4
  { s: 'B', f: 0 },
  { s: 'B', f: 3 }, // B3 D4
  { s: 'B', f: 1 },
  { s: 'e', f: 0 }, // C4 E4
];

/* ------------------------------------------------------------------ *
 * 各练习 TAB
 * ------------------------------------------------------------------ */

const w2Tab = tab(...splitMeasures(notesToEvents(W2_NOTES, { step: 0.5, dur: 0.5 })));
const w3Tab = tab(...splitMeasures(notesToEvents(W3_NOTES, { step: 0.5, dur: 0.5 })));

// P1.1 单弦下拨：第 1 小节四分音符，第 2 小节八分音符，全部下拨
const p11Tab = tab(
  measure(4, withStrokes(notesToEvents(repeatNote('e', 0, 4), { step: 1, dur: 1 }), 'down')),
  measure(4, withStrokes(notesToEvents(repeatNote('e', 0, 8), { step: 0.5, dur: 0.5 }), 'down')),
);

// P1.2 单弦交替拨：两小节 1 弦空弦八分音符
const p12Tab = tab(
  measure(4, withStrokes(notesToEvents(repeatNote('e', 0, 8), { step: 0.5, dur: 0.5 }), 'alternate')),
  measure(4, withStrokes(notesToEvents(repeatNote('e', 0, 8), { step: 0.5, dur: 0.5 }), 'alternate')),
);

// P1.3 两弦交替拨：e 弦正拍（下）、B 弦反拍（上）
const P13_NOTES: Note[] = Array.from({ length: 8 }, (_, i) =>
  i % 2 === 0 ? { s: 'e' as StringKey, f: 0 } : { s: 'B' as StringKey, f: 0 },
);
const p13Tab = tab(
  ...splitMeasures(withStrokes(notesToEvents([...P13_NOTES, ...P13_NOTES], { step: 0.5, dur: 0.5 }), 'alternate')),
);

// P1.4 爬格交替拨：W2 内容 + 严格交替拨
const p14Tab = tab(...splitMeasures(withStrokes(notesToEvents(W2_NOTES, { step: 0.5, dur: 0.5 }), 'alternate')));

// P2.1 跳弦交替拨：e 弦 → G 弦
const P21_NOTES: Note[] = Array.from({ length: 16 }, (_, i) =>
  i % 2 === 0 ? { s: 'e' as StringKey, f: 0 } : { s: 'G' as StringKey, f: 0 },
);
const p21Tab = tab(...splitMeasures(withStrokes(notesToEvents(P21_NOTES, { step: 0.5, dur: 0.5 }), 'alternate')));

// P2.2 蜘蛛跨弦
const p22Tab = tab(...splitMeasures(withStrokes(notesToEvents(P22_NOTES, { step: 0.5, dur: 0.5 }), 'alternate')));

// P2.3 Am 五声把位 1：上行 + 下行，各 12 音
const p23Tab = tab(
  ...splitMeasures(withStrokes(notesToEvents([...SHAPE1_UP, ...SHAPE1_DOWN], { step: 0.5, dur: 0.5 }), 'alternate')),
);

// P2.4 十六分单弦：1 小节 16 个十六分
const p24Tab = tab(
  measure(4, withStrokes(notesToEvents(repeatNote('e', 0, 16), { step: 0.25, dur: 0.25 }), 'alternate')),
);

// P3.1 C 大调开放把位：上下行各 12 音
const p31Tab = tab(
  ...splitMeasures(
    withStrokes(notesToEvents([...C_MAJOR_OPEN_UP, ...[...C_MAJOR_OPEN_UP].reverse()], { step: 0.5, dur: 0.5 }), 'alternate'),
  ),
);

// P3.2 三度模进：上行 16 音 + 下行 16 音
const p32Tab = tab(
  ...splitMeasures(withStrokes(notesToEvents([...THIRD_UP, ...[...THIRD_UP].reverse()], { step: 0.5, dur: 0.5 }), 'alternate')),
);

// P3.3 十六分跨弦：1–2 弦，1 小节 16 个十六分
const P33_NOTES: Note[] = Array.from({ length: 16 }, (_, i) =>
  i % 2 === 0 ? { s: 'e' as StringKey, f: 0 } : { s: 'B' as StringKey, f: 0 },
);
const p33Tab = tab(measure(4, withStrokes(notesToEvents(P33_NOTES, { step: 0.25, dur: 0.25 }), 'alternate')));

// P3.4 三连音交替拨：2 小节，每拍 3 个音
const P34_NOTES: Note[] = Array.from({ length: 24 }, (_, i) =>
  i % 2 === 0 ? { s: 'e' as StringKey, f: 0 } : { s: 'B' as StringKey, f: 0 },
);
const p34Tab = tab(
  ...splitMeasures(withStrokes(notesToEvents(P34_NOTES, { step: 1 / 3, dur: 1 / 3 }), 'alternate')),
);

// P4.1 五声两把位连接：第 5 品把位上行 12 音 + 第 8 品把位下行 12 音
const p41Tab = tab(
  ...splitMeasures(withStrokes(notesToEvents([...SHAPE1_UP, ...SHAPE2_DOWN], { step: 0.5, dur: 0.5 }), 'alternate')),
);

// P4.2 十六分音阶跑动：五声把位 1 上下行，各 12 音
const p42Tab = tab(
  ...splitMeasures(withStrokes(notesToEvents([...SHAPE1_UP, ...SHAPE1_DOWN], { step: 0.25, dur: 0.25 }), 'alternate')),
);

// P4.3 力度控制：同一乐句 p → mp → f
const P43_PHRASE: Note[] = [
  { s: 'e', f: 5 },
  { s: 'e', f: 8 },
  { s: 'B', f: 8 },
  { s: 'B', f: 5 },
  { s: 'G', f: 7 },
  { s: 'G', f: 5 },
  { s: 'D', f: 7 },
  { s: 'D', f: 5 },
];
const p43Tab = tab(
  ...['p（弱）', 'mp（中）', 'f（强）'].map((label) =>
    measure(
      4,
      withStrokes(notesToEvents(P43_PHRASE, { step: 0.5, dur: 0.5 }), 'alternate').map((e, i) =>
        i === 0 ? { ...e, label } : e,
      ),
    ),
  ),
);

// P4.4 护弦入门：6 弦空弦八分 × 2 小节
const p44Tab = tab(
  ...splitMeasures(withStrokes(notesToEvents(repeatNote('E', 0, 16), { step: 0.5, dur: 0.5 }), 'alternate')),
);

// R2 扫弦型 A：Em，D DU UDU × 2 小节
const r2Tab = tab(strumMeasure(4, PATTERN_A, CHORD.Em, 'Em'), strumMeasure(4, PATTERN_A, CHORD.Em, 'Em'));

// R3 扫弦型 B：G–D–Em–C，D DU D DU
const r3Tab = tab(
  strumMeasure(4, PATTERN_B, CHORD.G, 'G'),
  strumMeasure(4, PATTERN_B, CHORD.D, 'D'),
  strumMeasure(4, PATTERN_B, CHORD.Em, 'Em'),
  strumMeasure(4, PATTERN_B, CHORD.C, 'C'),
);

// R4 切分节奏：第 1 小节附点，第 2 小节切分（Em）
const r4Tab = tab(
  measure(4, [
    ev(0, 1.5, CHORD.Em, { stroke: 'down', label: 'Em' }),
    ev(1.5, 0.5, CHORD.Em, { stroke: 'up' }),
    ev(2, 1.5, CHORD.Em, { stroke: 'down' }),
    ev(3.5, 0.5, CHORD.Em, { stroke: 'up' }),
  ]),
  measure(4, [
    ev(0.5, 1, CHORD.Em, { stroke: 'down', label: 'Em' }),
    ev(1.5, 0.5, CHORD.Em, { stroke: 'up' }),
    ev(2.5, 1, CHORD.Em, { stroke: 'down' }),
    ev(3.5, 0.5, CHORD.Em, { stroke: 'up' }),
  ]),
);

// R5 十六分扫弦：Em，1 小节 16 个十六分下行/上行交替
const R5_EVENTS: TabEvent[] = Array.from({ length: 16 }, (_, i) =>
  ev(i * 0.25, 0.25, CHORD.Em, { stroke: i % 2 === 0 ? 'down' : 'up' }),
);
R5_EVENTS[0].label = 'Em';
const r5Tab = tab(measure(4, R5_EVENTS));

// S1 欢乐颂主题：C 大调开放把位，8 小节，交替拨弦
const S1_EVENTS: TabEvent[] = [];
function addMelody(m: number, items: [StringKey, number, number, number][]): void {
  for (const [s, f, t, d] of items) {
    S1_EVENTS.push(ev(m * 4 + t, d, { [s]: f } as Partial<Record<StringKey, number>>));
  }
}
addMelody(0, [['e', 0, 0, 1], ['e', 0, 1, 1], ['e', 1, 2, 1], ['e', 3, 3, 1]]);
addMelody(1, [['e', 3, 0, 1], ['e', 1, 1, 1], ['e', 0, 2, 1], ['B', 3, 3, 1]]);
addMelody(2, [['B', 1, 0, 1], ['B', 1, 1, 1], ['B', 3, 2, 1], ['e', 0, 3, 1]]);
addMelody(3, [['e', 0, 0, 1.5], ['B', 3, 1.5, 0.5], ['B', 3, 2, 2]]);
addMelody(4, [['e', 0, 0, 1], ['e', 0, 1, 1], ['e', 1, 2, 1], ['e', 3, 3, 1]]);
addMelody(5, [['e', 3, 0, 1], ['e', 1, 1, 1], ['e', 0, 2, 1], ['B', 3, 3, 1]]);
addMelody(6, [['B', 1, 0, 1], ['B', 1, 1, 1], ['B', 3, 2, 1], ['e', 0, 3, 1]]);
addMelody(7, [['B', 3, 0, 1.5], ['B', 1, 1.5, 0.5], ['B', 1, 2, 2]]);
const s1Tab = tab(...splitMeasures(withStrokes(S1_EVENTS, 'alternate')));

// —— 针对性曲目线：全部服务于「拨片控制 → 节奏稳定 → 电吉他预备」这个目标 ——

type LineNote = [StringKey, number, number, number, string?];

/** 单音旋律/乐句：每小节 4 拍，音符为 [弦, 品, 起始拍, 时值, 标注?]；全曲统一交替拨弦 */
function lineTab(bars: LineNote[][]): TabScore {
  const events: TabEvent[] = [];
  bars.forEach((bar, mi) => {
    for (const [s, f, t, d, label] of bar) {
      const e = ev(mi * 4 + t, d, { [s]: f } as Partial<Record<StringKey, number>>);
      if (label) e.label = label;
      events.push(e);
    }
  });
  return tab(...splitMeasures(withStrokes(events, 'alternate')));
}

// S2 A 小调五声单音线：开放把位（5 弦 0/3/5、4 弦 2/5、3 弦 2 品），8 小节
const s2Tab = lineTab([
  [['A', 0, 0, 1], ['A', 3, 1, 1], ['A', 5, 2, 1], ['A', 3, 3, 1]],
  [['A', 0, 0, 1.5], ['A', 3, 1.5, 0.5], ['A', 0, 2, 2]],
  [['D', 2, 0, 1], ['D', 5, 1, 1], ['G', 2, 2, 1], ['D', 5, 3, 1]],
  [['D', 2, 0, 1.5], ['A', 5, 1.5, 0.5], ['A', 3, 2, 2]],
  [['A', 0, 0, 1], ['A', 3, 1, 1], ['A', 5, 2, 1], ['D', 2, 3, 1]],
  [['D', 5, 0, 1], ['G', 2, 1, 1], ['D', 5, 2, 1], ['D', 2, 3, 1]],
  [['A', 5, 0, 1], ['A', 3, 1, 1], ['A', 0, 2, 1], ['A', 3, 3, 1]],
  [['A', 0, 0, 1.5], ['A', 3, 1.5, 0.5], ['A', 0, 2, 2]],
]);

// S3 摇滚强力和弦 Riff：E5 → E5 → G5 → G5 → A5 → A5 → E5 → E5，全下拨八分音符、掌根闷音
const P5_E: ChordShape = { E: 0, A: 2 };
const P5_G: ChordShape = { E: 3, A: 5 };
const P5_A: ChordShape = { E: 5, A: 7 };
const S3_BARS: [ChordShape, string][] = [
  [P5_E, 'E5'],
  [P5_E, 'E5'],
  [P5_G, 'G5'],
  [P5_G, 'G5'],
  [P5_A, 'A5'],
  [P5_A, 'A5'],
  [P5_E, 'E5'],
  [P5_E, 'E5'],
];
const s3Tab = tab(
  ...S3_BARS.map(([shape, label], mi) => {
    // 最后一个小节第 3 拍留一个八分休止：练习「停一下再进来」
    const times = mi === S3_BARS.length - 1 ? [0, 0.5, 1, 1.5, 2.5, 3, 3.5] : [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5];
    return measure(
      4,
      times.map((t, i) => ev(t, 0.5, shape, { stroke: 'down', ...(i === 0 ? { label } : {}) })),
    );
  }),
);

// S4 五声摇滚乐句：Am 五声把位 1（5–8 品），8 小节八分音符乐句，交替拨弦
const s4Tab = lineTab([
  [['E', 5, 0, 0.5], ['E', 8, 0.5, 0.5], ['A', 5, 1, 0.5], ['A', 7, 1.5, 0.5], ['A', 7, 2, 0.5], ['A', 5, 2.5, 0.5], ['E', 8, 3, 0.5], ['E', 5, 3.5, 0.5]],
  [['E', 5, 0, 0.5], ['E', 8, 0.5, 0.5], ['A', 5, 1, 0.5], ['A', 7, 1.5, 0.5], ['D', 5, 2, 0.5], ['A', 7, 2.5, 0.5], ['A', 5, 3, 1]],
  [['A', 7, 0, 0.5], ['D', 5, 0.5, 0.5], ['D', 7, 1, 0.5], ['G', 5, 1.5, 0.5], ['G', 7, 2, 0.5], ['G', 5, 2.5, 0.5], ['D', 7, 3, 1]],
  [['D', 5, 0, 0.5], ['D', 7, 0.5, 0.5], ['A', 7, 1, 0.5], ['A', 5, 1.5, 0.5], ['A', 7, 2, 2]],
  [['D', 7, 0, 0.5], ['G', 5, 0.5, 0.5], ['G', 7, 1, 0.5], ['B', 5, 1.5, 0.5], ['B', 8, 2, 0.5], ['B', 5, 2.5, 0.5], ['G', 7, 3, 1]],
  [['G', 5, 0, 0.5], ['D', 7, 0.5, 0.5], ['D', 5, 1, 0.5], ['A', 7, 1.5, 0.5], ['A', 5, 2, 1], ['A', 7, 3, 1]],
  [['E', 5, 0, 0.5], ['E', 8, 0.5, 0.5], ['A', 5, 1, 0.5], ['A', 7, 1.5, 0.5], ['D', 5, 2, 0.5], ['D', 7, 2.5, 0.5], ['G', 5, 3, 0.5], ['D', 7, 3.5, 0.5]],
  [['D', 7, 0, 0.5], ['D', 5, 0.5, 0.5], ['A', 7, 1, 0.5], ['A', 5, 1.5, 0.5], ['E', 5, 2, 2]],
]);

// S5 放克切分 Riff：4 弦 2/5/7 品（E–G–A），十六分网格 + 休止 + 重音，4 小节
const FUNK_E = 2;
const FUNK_G = 5;
const FUNK_A = 7;
const S5_BARS: [number, number][][] = [
  [[0, FUNK_E], [1, FUNK_E], [2, FUNK_E], [4, FUNK_E], [6, FUNK_G], [7, FUNK_E], [8, FUNK_E], [10, FUNK_E], [11, FUNK_A], [12, FUNK_G], [14, FUNK_G], [15, FUNK_E]],
  [[0, FUNK_E], [2, FUNK_G], [3, FUNK_E], [4, FUNK_E], [6, FUNK_E], [7, FUNK_G], [9, FUNK_A], [10, FUNK_G], [11, FUNK_E], [12, FUNK_E], [14, FUNK_E], [15, FUNK_G]],
  [[0, FUNK_E], [1, FUNK_E], [2, FUNK_E], [4, FUNK_E], [6, FUNK_G], [7, FUNK_E], [8, FUNK_E], [10, FUNK_E], [11, FUNK_A], [12, FUNK_G], [14, FUNK_G], [15, FUNK_A]],
  [[0, FUNK_E], [1, FUNK_E], [2, FUNK_G], [3, FUNK_E], [4, FUNK_E], [6, FUNK_G], [8, FUNK_A], [9, FUNK_G], [10, FUNK_E], [11, FUNK_E], [12, FUNK_E], [14, FUNK_G], [15, FUNK_E]],
];
const s5Tab = (() => {
  const events: TabEvent[] = [];
  S5_BARS.forEach((bar, mi) => {
    for (const [slot, fret] of bar) events.push(ev(mi * 4 + slot * 0.25, 0.25, { D: fret }));
  });
  return tab(...splitMeasures(withStrokes(events, 'alternate')));
})();

// S6 金属风 Gallop Riff：长-短-短（八分 + 双十六分）每拍一组，6 弦 0/3/5 品，4 小节，掌根闷音
const S6_BAR_FRETS = [0, 0, 3, 5];
const S6_EVENTS: TabEvent[] = [];
S6_BAR_FRETS.forEach((fret, mi) => {
  for (let beat = 0; beat < 4; beat += 1) {
    S6_EVENTS.push(ev(mi * 4 + beat, 0.5, { E: fret }));
    S6_EVENTS.push(ev(mi * 4 + beat + 0.5, 0.25, { E: fret }));
    S6_EVENTS.push(ev(mi * 4 + beat + 0.75, 0.25, { E: fret }));
  }
});
const s6Tab = tab(...splitMeasures(withStrokes(S6_EVENTS, 'alternate')));

// S7 慢板旋律（表现力）：A 小调，长音 + 轻微揉弦 + 力度层次，8 小节
const s7Tab = lineTab([
  [['e', 5, 0, 2], ['e', 3, 2, 1], ['B', 5, 3, 1]],
  [['B', 5, 0, 2], ['B', 3, 2, 1], ['B', 1, 3, 1]],
  [['B', 3, 0, 2], ['B', 5, 2, 2]],
  [['B', 5, 0, 4]],
  [['e', 5, 0, 2], ['e', 3, 2, 1], ['B', 5, 3, 1]],
  [['e', 8, 0, 2], ['e', 7, 2, 1], ['e', 5, 3, 1]],
  [['e', 3, 0, 2], ['B', 5, 2, 1], ['B', 3, 3, 1]],
  [['e', 5, 0, 4]],
]);

// S8 综合独奏片段（电吉他预备）：Am 五声把位 1 → 把位 2（8–10 品）+ 全音推弦 + 揉弦，8 小节
const s8Tab = lineTab([
  [['E', 5, 0, 0.5], ['E', 8, 0.5, 0.5], ['A', 5, 1, 0.5], ['A', 7, 1.5, 0.5], ['D', 5, 2, 0.5], ['D', 7, 2.5, 0.5], ['G', 5, 3, 0.5], ['D', 7, 3.5, 0.5]],
  [['B', 5, 0, 0.5], ['G', 7, 0.5, 0.5], ['G', 5, 1, 0.5], ['D', 7, 1.5, 0.5], ['A', 7, 2, 1], ['A', 5, 3, 1]],
  [['D', 5, 0, 0.5], ['D', 7, 0.5, 0.5], ['G', 5, 1, 0.5], ['G', 7, 1.5, 0.5], ['B', 5, 2, 0.5], ['B', 8, 2.5, 0.5], ['e', 5, 3, 1]],
  [['G', 7, 0, 2, '全音推弦'], ['G', 5, 2, 1], ['G', 7, 3, 1]],
  [['e', 5, 0, 0.5], ['e', 8, 0.5, 0.5], ['e', 10, 1, 0.5], ['e', 8, 1.5, 0.5], ['e', 5, 2, 0.5], ['B', 8, 2.5, 0.5], ['B', 5, 3, 0.5], ['G', 7, 3.5, 0.5]],
  [['G', 5, 0, 0.5], ['G', 7, 0.5, 0.5], ['B', 5, 1, 0.5], ['B', 8, 1.5, 0.5], ['e', 5, 2, 2]],
  [['e', 5, 0, 0.5], ['B', 8, 0.5, 0.5], ['B', 5, 1, 0.5], ['G', 7, 1.5, 0.5], ['G', 5, 2, 0.5], ['D', 7, 2.5, 0.5], ['D', 5, 3, 0.5], ['D', 7, 3.5, 0.5]],
  [['E', 5, 0, 4]],
]);

// G1 闷音基础：6 弦空弦八分 1 小节 + 6 弦 5 品八分 1 小节
const g1Tab = tab(
  measure(4, withStrokes(notesToEvents(repeatNote('E', 0, 8), { step: 0.5, dur: 0.5 }), 'alternate')),
  measure(4, withStrokes(notesToEvents(repeatNote('E', 5, 8), { step: 0.5, dur: 0.5 }), 'alternate')),
);

// G2 力度与音色：A5 强力和弦（5 弦 7 品 + 4 弦 7 品），三小节 p / mp / f
const A5_SHAPE: ChordShape = { A: 7, D: 7 };
const g2Tab = tab(
  ...['p（弱）', 'mp（中）', 'f（强）'].map((label) =>
    measure(
      4,
      Array.from({ length: 8 }, (_, i) =>
        ev(i * 0.5, 0.5, A5_SHAPE, {
          stroke: i % 2 === 0 ? 'down' : 'up',
          ...(i === 0 ? { label } : {}),
        }),
      ),
    ),
  ),
);

// G3 推弦 / 揉弦基础
const g3Tab = tab(
  measure(4, [ev(0, 2, { G: 7 }, { label: '推弦 ↑1 品' }), ev(2, 2, { G: 7 }, { label: '推弦 ↑1 品' })]),
  measure(4, [ev(0, 2, { B: 8 }, { label: '揉弦' }), ev(2, 2, { B: 8 }, { label: '揉弦' })]),
);

/* ------------------------------------------------------------------ *
 * 练习定义
 * ------------------------------------------------------------------ */

export const EXERCISES: Exercise[] = [
  /* ---------- 热身 ---------- */
  {
    id: 'W1',
    category: 'warmup',
    title: '手部热身',
    level: 1,
    goal: '放松手腕与手指，提升关节活动度，为后续拨弦和按弦做好准备。',
    instructions: [
      '全身放松坐好，琴放在腿上，双肩自然下沉，不要耸肩。',
      '甩手放松 20 秒：手腕完全放松，轻轻甩动双手。',
      '手指扩散 20 秒：五指尽量张开，保持 2 秒后放松，重复 10 次。',
      '手腕屈伸拉伸：手臂伸直，另一只手轻拉指尖，掌心向前保持 15 秒；再手背向前保持 15 秒；各做 2 组。',
      '手指依次对指（拇指依次碰食指到小指），每只手 2 轮。',
    ],
    mistakes: [
      '拉伸时用力过猛或弹震式拉扯，容易拉伤。',
      '耸肩、屏气，身体越练越紧。',
      '跳过热身直接上速度。',
    ],
    bpmLadder: [],
    defaultMinutes: 2,
    masteryCriteria: '完成全部热身动作即可。本练习为固定热身项，不计入掌握进度。',
  },
  {
    id: 'W2',
    category: 'warmup',
    title: '半音阶爬格',
    level: 1,
    goal: '在 6 到 1 弦上用 1-2-3-4 指逐品按弦，建立左手四指独立性与基本按弦手型。',
    instructions: [
      '左手呈自然弧形，指尖垂直按在品格靠下（靠近品丝）的位置，拇指在琴颈后方轻靠，不要捏紧。',
      '从 6 弦 1 品开始，食指、中指、无名指、小指依次按 1、2、3、4 品，每个音右手拨一下。',
      '每根弦弹完 4 个音后移到下一根弦（6→1 弦），再按 4-3-2-1 的品序原路返回 6 弦。',
      '全程八分音符，跟着 60 BPM 节拍器；手指抬起不超过 1 厘米，保留手指尽量贴近琴弦。',
      '声音要清晰、均匀，不追求速度。',
    ],
    mistakes: [
      '手指抬得过高，回到弦上时找不准品。',
      '握拳式用力，虎口和拇指死死捏住琴颈。',
      '指尖放平按压，碰到相邻弦导致闷音。',
      '越弹越快，与节拍器脱节。',
    ],
    tab: w2Tab,
    bpmLadder: [60, 70, 80],
    defaultMinutes: 3,
    masteryCriteria: '在 80 BPM 下，用节拍器完整演奏 6→1→6 弦的 1-2-3-4 上下行一遍，连续 3 遍无杂音、无停顿、无抢拍，即掌握。',
  },
  {
    id: 'W3',
    category: 'warmup',
    title: '蜘蛛爬格',
    level: 1,
    goal: '在相邻两根弦之间交替落指，练习跨弦时手指的独立与同步。',
    instructions: [
      '以 6–5 弦为例，品序为 1-2-2-1：6 弦 1 品（食指）→ 5 弦 2 品（中指）→ 6 弦 2 品（中指）→ 5 弦 1 品（食指）。',
      '每个音间隔均匀，八分音符，从 60 BPM 开始。',
      '每做完一组（4 个音）向上移动一弦：5–4、4–3、3–2、2–1 弦，再从 2–1 弦原路返回 6–5 弦。',
      '动作要小，手指不要离弦太远，两根弦之间不要互相碰响。',
    ],
    mistakes: [
      '跨弦时整只手跟着晃动，手腕没有稳定支撑。',
      '中指按 6 弦 2 品时误碰 5 弦，产生杂音。',
      '为了跟上节拍器而跳过清晰的发音。',
    ],
    tab: w3Tab,
    bpmLadder: [60, 70],
    defaultMinutes: 3,
    masteryCriteria: '在 70 BPM 下，用节拍器完整演奏 5 组相邻弦的 1221 上行与下行一遍，连续 3 遍干净、无停顿，即掌握。',
  },

  /* ---------- 技术 L1：拨片控制 ---------- */
  {
    id: 'P1.1',
    category: 'technique',
    title: '单弦下拨',
    level: 1,
    goal: '建立稳定的下拨动作：手腕带动拨片，动作一致、力度均匀。',
    instructions: [
      '拨片用拇指与食指侧面捏住，露出约 3–5 毫米，不要捏死。',
      '右手以手腕为轴做小幅上下摆动，前臂尽量不动；下拨时拨片与弦约呈 45°，快速滑过琴弦。',
      '先在 1 弦空弦上弹四分音符（每拍一下），再过渡到八分音符（每拍两下），全程只做下拨。',
      '跟着节拍器从 60 BPM 开始，每一下都落在拍点上，声音清晰、音量均匀。',
    ],
    mistakes: [
      '整条手臂发力，动作大、越弹越累。',
      '拨片捏得太死或露出太多，卡在弦上。',
      '下拨后没有回落准备动作，下一拍赶不上。',
      '力度忽大忽小，过弦声音发虚或爆音。',
    ],
    tab: p11Tab,
    bpmLadder: [60, 70, 80],
    defaultMinutes: 3,
    masteryCriteria: '在 80 BPM 下，用节拍器完成四分音符与八分音符单弦下拨各一遍，连续 3 遍无杂音、无停顿、无抢拍，即掌握。',
  },
  {
    id: 'P1.2',
    category: 'technique',
    title: '单弦交替拨',
    level: 1,
    goal: '掌握下上交替的拨片动作，让每个音都有等长的动作循环。',
    instructions: [
      '在 1 弦空弦上按 ↓↑↓↑ 的顺序交替拨弦，八分音符对应一个完整的下上循环。',
      '下拨与上拨的幅度尽量一致，上拨不要比下拨轻太多；手腕放松，靠手腕小幅摆动。',
      '跟着节拍器从 60 BPM 开始，先慢速保证每次过弦干净、不卡拨片，再逐档提速。',
      '眼睛不要盯着右手，感受动作节奏，耳朵听声音是否均匀。',
    ],
    mistakes: [
      '上拨明显弱于下拨，听起来一强一弱。',
      '手腕僵硬，靠小臂或肩膀带动。',
      '拨片角度不变，上拨时卡弦。',
      '还没稳定就着急提速，动作变形。',
    ],
    tab: p12Tab,
    bpmLadder: [60, 70, 80],
    defaultMinutes: 3,
    unlockAfter: ['P1.1'],
    masteryCriteria: '在 80 BPM 下，用节拍器连续演奏 1 弦空弦八分音符交替拨一遍，连续 3 遍每一下都清晰均匀、动作放松，即掌握。',
  },
  {
    id: 'P1.3',
    category: 'technique',
    title: '两弦交替拨',
    level: 1,
    goal: '在两根弦之间切换时保持交替拨弦（正拍落 e 弦，反拍落 B 弦）。',
    instructions: [
      '八分音符网格：正拍（每拍第一个音）拨 1 弦空弦（下拨），反拍（每拍后半拍）拨 2 弦空弦（上拨）。',
      '手腕保持稳定，跨弦靠手腕的小幅调整，而不是整只手去够弦。',
      '从 60 BPM 开始，确保每次跨弦都干净、不碰到另一根弦。',
      '熟练后听声音：两根弦的音量要接近，节奏不能忽快忽慢。',
    ],
    mistakes: [
      '跨弦时手腕抬得过高，回来时错过拍点。',
      '上拨时拨片卡在 2 弦下方。',
      '只在反拍匆忙去够 2 弦，动作忽大忽小。',
      '忘记下上交替，变成全部下拨。',
    ],
    tab: p13Tab,
    bpmLadder: [60, 70, 80],
    defaultMinutes: 3,
    unlockAfter: ['P1.2'],
    masteryCriteria: '在 80 BPM 下，用节拍器完成两弦八分交替一遍，连续 3 遍两弦音量均衡、无杂音、不抢拍，即掌握。',
  },
  {
    id: 'P1.4',
    category: 'technique',
    title: '爬格交替拨',
    level: 1,
    goal: '把交替拨弦应用到左手移动上，建立左右手同步。',
    instructions: [
      '用 W2 半音阶爬格的内容（6→1→6 弦，1-2-3-4 品），右手严格按 ↓↑↓↑ 交替拨弦。',
      '每个音都由右手拨片发声，左手只负责按弦；左手落指与右手拨弦同时发生。',
      '从 60 BPM 开始，八分音符；先慢速保证每个音都清晰，再进阶到 70 BPM。',
      '如果出现杂音或节奏乱，立刻回到更慢的速度或分段练习。',
    ],
    mistakes: [
      '为了换弦方便改成全下拨（滑弦），破坏交替。',
      '左右手不同步：左手先按好才拨，或拨片先到、左手还没按实。',
      '速度上来后左手跟不上，动作变大。',
    ],
    tab: p14Tab,
    bpmLadder: [60, 70],
    defaultMinutes: 4,
    unlockAfter: ['P1.3'],
    masteryCriteria: '在 70 BPM 下，用节拍器完整演奏 6→1→6 弦爬格并全程交替拨弦一遍，连续 3 遍无杂音、无停顿、无抢拍，即掌握。',
  },

  /* ---------- 技术 L2：跨弦与稳定 ---------- */
  {
    id: 'P2.1',
    category: 'technique',
    title: '跳弦交替拨',
    level: 2,
    goal: '练习跨过一根弦的跳弦交替拨，提高右手跨弦的准确度。',
    instructions: [
      '八分音符：正拍拨 1 弦空弦（下拨），反拍拨 3 弦空弦（上拨），反复。',
      '跨弦主要靠手腕转动与前臂微小位移，右臂不要大幅摆动。',
      '从 60 BPM 开始，先慢速找好跨弦距离，避免拨片碰到 2 弦。',
      '上拨时不要让 2 弦被带响（右手可轻靠 2 弦消音）。',
    ],
    mistakes: [
      '跨弦距离过大，手移动太长导致节奏不稳。',
      '拨片经过 2 弦时把它碰响。',
      '上拨到 3 弦时位置偏浅或过深，产生杂音。',
    ],
    tab: p21Tab,
    bpmLadder: [60, 70, 75],
    defaultMinutes: 3,
    unlockAfter: ['P1.4'],
    masteryCriteria: '在 75 BPM 下，用节拍器完成两小节跳弦交替拨一遍，连续 3 遍干净、无碰弦杂音、不抢拍，即掌握。',
  },
  {
    id: 'P2.2',
    category: 'technique',
    title: '蜘蛛跨弦',
    level: 2,
    goal: '在相邻弦之间做 1221 / 2112 模式的跨弦，提升单弦清晰度与左右手配合。',
    instructions: [
      '上行：每对相邻弦按 1-2-2-1 品序交替落指，从 6–5 弦一路向上到 2–1 弦。',
      '下行：从 2–1 弦返回 6–5 弦，改用 2-1-1-2 品序。',
      '全程八分音符、严格交替拨弦（↓↑↓↑），从 60 BPM 开始。',
      '左手手指保持低抬，食指和中指交替跨弦，不要碰响相邻的弦。',
    ],
    mistakes: [
      '按弦手指碰到相邻弦造成闷音。',
      '跨弦时手腕跟着大幅移动。',
      '下行频繁出错时跳过不练，宁可减速也不要跳过。',
    ],
    tab: p22Tab,
    bpmLadder: [60, 70],
    defaultMinutes: 3,
    unlockAfter: ['P2.1'],
    masteryCriteria: '在 70 BPM 下，用节拍器完成 1221 上行与 2112 下行各一遍，连续 3 遍干净、无碰弦、无停顿，即掌握。',
  },
  {
    id: 'P2.3',
    category: 'technique',
    title: 'Am 五声把位 1',
    level: 2,
    goal: '熟悉 A 小调五声音阶第 1 把位（第 5 品附近）的音位，并用交替拨弦上下行。',
    instructions: [
      '左手位置：6 弦 5 品（食指）起，食指负责 5 品、无名指负责 7 品、小指负责 8 品；也可按自己的手型调整指法，但要把位固定。',
      '音位：6 弦 5/8、5 弦 5/7、4 弦 5/7、3 弦 5/7、2 弦 5/8、1 弦 5/8。',
      '八分音符，从 6 弦 5 品上行到 1 弦 8 品，再原路下行；全程交替拨弦。',
      '从 60 BPM 开始，先记住音位，再提高速度。',
    ],
    mistakes: [
      '把位移动了却没察觉，音越来越高或越来越低。',
      '手掌贴在琴颈上，影响小指够 8 品。',
      '只记品位不记音名，换把位后不知道弹的是什么。',
    ],
    tab: p23Tab,
    bpmLadder: [60, 70, 80],
    defaultMinutes: 4,
    unlockAfter: ['P2.2'],
    masteryCriteria: '在 80 BPM 下，用节拍器完整演奏上下行一遍，连续 3 遍干净、无停顿、无抢拍，即掌握。',
  },
  {
    id: 'P2.4',
    category: 'technique',
    title: '十六分单弦',
    level: 2,
    goal: '在单弦上建立十六分音符的稳定交替拨弦，提升手速与放松度。',
    instructions: [
      '1 弦空弦，十六分音符（每拍 4 个音），严格交替拨弦 ↓↑↓↑。',
      '每组连续弹 30 秒，休息 15–30 秒再继续，保持手腕放松。',
      '从 60 BPM 开始，用很小的动作拨弦，前臂保持不动。',
      '一旦感觉手腕发紧或速度掉，立即停下休息。',
    ],
    mistakes: [
      '动作变大，靠手臂甩动提速。',
      '手腕越弹越僵，声音变紧。',
      '为了追速度牺牲清晰度，出现漏音。',
    ],
    tab: p24Tab,
    bpmLadder: [60, 65, 70],
    defaultMinutes: 3,
    unlockAfter: ['P2.3'],
    masteryCriteria: '在 70 BPM 下，用节拍器完成十六分单弦 1 小节，连续 3 遍每一下都清晰均匀、动作放松，即掌握。',
  },

  /* ---------- 技术 L3：音阶与模进 ---------- */
  {
    id: 'P3.1',
    category: 'technique',
    title: 'C 大调开放把位',
    level: 3,
    goal: '熟悉 C 大调开放把位的音阶音位，建立音阶上下行的交替拨弦。',
    instructions: [
      '音位（上行）：5 弦 3 品 → 4 弦 0/2/3 → 3 弦 0/2 → 2 弦 0/1/3 → 1 弦 0/1/3。',
      '左手：5 弦 3 品用无名指，4 弦 2/3 品用中指/无名指，3 弦 2 品用中指，2 弦 1 品用食指、3 品用无名指，1 弦 1 品用食指、3 品用无名指。',
      '八分音符，从低到高上行一遍，再原路下行；全程交替拨弦。',
      '边弹边唱音名（C D E F G A B…），把音位与音高对应起来。',
    ],
    mistakes: [
      '用同一根手指跨太多品，手型来回移动。',
      '上行与下行的音位记混。',
      '速度过快导致换弦时出现含糊音。',
    ],
    tab: p31Tab,
    bpmLadder: [70, 80, 90],
    defaultMinutes: 4,
    unlockAfter: ['P2.4'],
    masteryCriteria: '在 90 BPM 下，用节拍器完整演奏上下行一遍，连续 3 遍干净、无停顿、无抢拍，即掌握。',
  },
  {
    id: 'P3.2',
    category: 'technique',
    title: '三度模进',
    level: 3,
    goal: '用三度模进练习 C 大调音阶，提高相邻音之间的换指与跨弦准确度。',
    instructions: [
      '两两成对上行：C-E、D-F、E-G、F-A、G-B、A-C、B-D、C-E，再按相反顺序下行。',
      '全部使用开放把位（与 P3.1 相同的音位）。',
      '八分音符，交替拨弦；每一对音之间不要停顿。',
      '从 70 BPM 开始，先慢速理清音位，再逐步提速。',
    ],
    mistakes: [
      '三度音位记不熟，弹到一半卡住。',
      '换弦时拨片卡在弦间。',
      '只追求速度，音与音之间不均匀。',
    ],
    tab: p32Tab,
    bpmLadder: [70, 80, 85],
    defaultMinutes: 4,
    unlockAfter: ['P3.1'],
    masteryCriteria: '在 85 BPM 下，用节拍器完整演奏三度模进上下行一遍，连续 3 遍干净、无停顿、无抢拍，即掌握。',
  },
  {
    id: 'P3.3',
    category: 'technique',
    title: '十六分跨弦',
    level: 3,
    goal: '在 1–2 弦之间做十六分音符交替跨弦，提升右手跨弦速度与精准度。',
    instructions: [
      '十六分音符网格：1 弦空弦（下拨）与 2 弦空弦（上拨）依次交替。',
      '每拍 4 个音，从 60 BPM 开始，跨弦动作越小越好。',
      '右手不要碰到其他弦，左手指轻触 3–6 弦消音。',
      '每次练 2 组，每组 30 秒，组间休息。',
    ],
    mistakes: [
      '跨弦时拨片碰到相邻弦，产生杂音。',
      '手腕过度用力。',
      '先快后慢，节奏不稳。',
    ],
    tab: p33Tab,
    bpmLadder: [60, 65, 70],
    defaultMinutes: 3,
    unlockAfter: ['P3.2'],
    masteryCriteria: '在 70 BPM 下，用节拍器完成十六分跨弦 1 小节，连续 3 遍无杂音、无漏音、不抢拍，即掌握。',
  },
  {
    id: 'P3.4',
    category: 'technique',
    title: '三连音交替拨',
    level: 3,
    goal: '掌握三连音的均匀律动，并在交替拨弦下保持稳定。',
    instructions: [
      '三连音：每拍均分 3 个音（可数作“1-2-3，2-2-3，3-2-3，4-2-3”）。',
      '在 1–2 弦之间交替拨弦，音型为 1 弦、2 弦、1 弦……，全程 ↓↑↓↑ 交替。',
      '从 60 BPM 开始，三连音要三个音一样长，不要变成“长-短-短”。',
      '可以先用节拍器只打拍点，嘴里数三连音，再加入拨弦。',
    ],
    mistakes: [
      '三连音不均匀，第 3 个音赶拍。',
      '为了赶上拍点而不自觉地改变交替顺序。',
      '手忙脚乱时整个手臂发力。',
    ],
    tab: p34Tab,
    bpmLadder: [60, 70, 75],
    defaultMinutes: 3,
    unlockAfter: ['P3.3'],
    masteryCriteria: '在 75 BPM 下，用节拍器完成两小节三连音交替拨一遍，连续 3 遍三个音等长、清晰、不抢拍，即掌握。',
  },

  /* ---------- 技术 L4：综合 ---------- */
  {
    id: 'P4.1',
    category: 'technique',
    title: '五声两把位连接',
    level: 4,
    goal: '把第 5 品把位与第 8 品附近（第 2 把位）连接起来，学会换把位。',
    instructions: [
      '上半段：在第 5 品把位从 6 弦 5 品上行到 1 弦 8 品（同 P2.3）。',
      '接着弹 1 弦 10 品（D），再改用第 2 把位下行：1 弦 8 品 → 2 弦 10/8 → 3 弦 9/7 → 4 弦 10/7 → 5 弦 10/7 → 6 弦 10/8。',
      '换把位时整只手一起滑动，手腕放松，拇指跟着移动。',
      '八分音符、交替拨弦，从 70 BPM 开始。',
    ],
    mistakes: [
      '换把时手指散开或离弦太远，找不准新位置。',
      '换把后食指位置变了，音位整体偏移。',
      '换把瞬间节奏拖慢。',
    ],
    tab: p41Tab,
    bpmLadder: [70, 80, 90],
    defaultMinutes: 4,
    unlockAfter: ['P3.4'],
    masteryCriteria: '在 90 BPM 下，用节拍器完整演奏两把位连接一遍，连续 3 遍干净、无停顿、换把流畅，即掌握。',
  },
  {
    id: 'P4.2',
    category: 'technique',
    title: '十六分音阶跑动',
    level: 4,
    goal: '把 A 小调五声第 1 把位用十六分音符上下行跑动，提升持续速度与耐力。',
    instructions: [
      '音位同 P2.3（6 弦 5/8、5 弦 5/7、4 弦 5/7、3 弦 5/7、2 弦 5/8、1 弦 5/8），上行后原路下行。',
      '全部十六分音符，交替拨弦。',
      '从 70 BPM 开始，注意上行与下行衔接处不要断。',
      '跑动时保持手腕放松，动作小而清晰，不要一味求快。',
    ],
    mistakes: [
      '高速时拨片动作变大，声音变糊。',
      '只有速度没有清晰度。',
      '下行时手指来不及，出现迟滞。',
    ],
    tab: p42Tab,
    bpmLadder: [70, 80],
    defaultMinutes: 4,
    unlockAfter: ['P4.1'],
    masteryCriteria: '在 80 BPM 下，用节拍器完整演奏十六分上下行一遍，连续 3 遍每个音都清晰、无停顿、无抢拍，即掌握。',
  },
  {
    id: 'P4.3',
    category: 'technique',
    title: '力度控制',
    level: 4,
    goal: '在同一乐句上做弱（p）—中（mp）—强（f）的力度变化，学会用耳朵控制音色与音量。',
    instructions: [
      '乐句为 A 小调五声下行：1 弦 5/8 品 → 2 弦 8/5 品 → 3 弦 7/5 品 → 4 弦 7/5 品，每组 8 个八分音符。',
      '先弹弱（p），保持清晰；再弹中（mp）；最后弹强（f），但不要变成砸弦。',
      '力度来自手指与手腕的控制，不是靠全身用力。',
      '从 60 BPM 开始，听三个力度的层次是否分明。',
    ],
    mistakes: [
      '变强时节奏变快或音高变高。',
      '变弱时声音发虚、不清晰。',
      '靠整个身体发力制造强音。',
    ],
    tab: p43Tab,
    bpmLadder: [60, 70],
    defaultMinutes: 3,
    unlockAfter: ['P4.2'],
    masteryCriteria: '在 70 BPM 下，用节拍器完成 p / mp / f 三小节一遍，连续 3 遍三个力度层次分明且节奏稳定，即掌握。',
  },
  {
    id: 'P4.4',
    category: 'technique',
    title: '护弦入门',
    level: 4,
    goal: '入门掌根闷音（palm muting）：用右手掌根轻贴琴桥，让低音弦发出干净、短促的声音，同时让其他弦保持安静。',
    instructions: [
      '右手掌根（小指一侧）轻放在琴桥附近的弦上，只让 6 弦振动，形成“闷”的音色。',
      '在 6 弦空弦上弹八分音符，下上交替拨弦，动作小而均匀。',
      '左手在不弹的弦上轻触但不按实，防止其他弦共鸣杂音。',
      '从 60 BPM 开始，体会掌根位置对音色长短的影响。',
    ],
    mistakes: [
      '掌根压得太靠前（离琴桥太远），声音变成闷死。',
      '掌根完全离开，失去闷音。',
      '左手按弦太重，碰响相邻弦。',
    ],
    tab: p44Tab,
    bpmLadder: [60, 70],
    defaultMinutes: 3,
    unlockAfter: ['P4.3'],
    masteryCriteria: '在 70 BPM 下，用节拍器完成两小节护弦八分音符，连续 3 遍音色干净、无杂弦共鸣、节奏稳定，即掌握。',
  },

  /* ---------- 节奏 ---------- */
  {
    id: 'R1',
    category: 'rhythm',
    title: '打拍与 backbeat',
    level: 1,
    goal: '建立稳定的 4/4 拍内在律动，能准确找到第 2、4 拍（backbeat）。',
    instructions: [
      '打开节拍器：第 1 拍重音，然后依次是 2、3、4 拍。',
      '嘴里大声数“1-2-3-4”，在数到 2 和 4 的时候拍手（可先不用琴，敲桌面即可）。',
      '熟练后，改为脚轻点每一拍、手只拍 2 和 4。',
      '从 60 BPM 开始，注意不要抢拍、拖拍。',
    ],
    mistakes: [
      '数拍卡顿，嘴和拍手不同步。',
      '只跟着节拍器动，没有真正数出来。',
      '速度上来后拍手提前。',
    ],
    bpmLadder: [60, 80, 100],
    defaultMinutes: 3,
    masteryCriteria: '在 100 BPM 下，跟着节拍器连续数拍与拍 2、4 拍一遍，连续 3 遍准确落在拍点上，即掌握。',
  },
  {
    id: 'R2',
    category: 'rhythm',
    title: '扫弦型 A',
    level: 1,
    goal: '掌握经典 “D-DU-UDU” 扫弦型，建立右手连续的上下摆动（空挥）。',
    instructions: [
      '右手保持连续的上下摆动：↓ ↑ ↓ ↑ ↓ ↑ ↓ ↑（八分网格），即使不碰弦也要保持摆动。',
      '只在 1（下）、2（下）、2&（上）、3&（上）、4（下）、4&（上）这六拍扫到 Em 和弦，其余两拍（1&、3）空挥不触弦。',
      '左手按住 Em：5 弦 2 品、4 弦 2 品，其余空弦。',
      '从 70 BPM 开始，扫弦幅度小而清晰，不要扫到不该响的弦（用左手护弦）。',
    ],
    mistakes: [
      '没有空挥，右手停下来等下一拍。',
      '扫到全部 6 根弦，声音浑浊。',
      '只用手臂发力，越扫越累。',
    ],
    tab: r2Tab,
    bpmLadder: [70, 80, 90],
    defaultMinutes: 4,
    unlockAfter: ['R1'],
    masteryCriteria: '在 90 BPM 下，用节拍器完整弹奏两小节 Em 扫弦型 A 一遍，连续 3 遍节奏准确、音色干净、不抢拍，即掌握。',
  },
  {
    id: 'R3',
    category: 'rhythm',
    title: '扫弦型 B',
    level: 2,
    goal: '用 “D-DU-D-DU” 扫弦型完成 G–D–Em–C 四和弦循环，练习换和弦与扫弦的配合。',
    instructions: [
      '每小节一个和弦，顺序为 G → D → Em → C。',
      '每小节扫弦节奏：1（下）、2（下）、2&（上）、3（下）、4（下）、4&（上）。',
      '换和弦尽量提前准备，在上一小节最后一个音扫响前完成手指移动。',
      '从 70 BPM 开始，先保证换和弦时声音不断档，再逐步提速。',
    ],
    mistakes: [
      '换和弦时停拍。',
      'G 和弦 1 弦 3 品或 6 弦 3 品没按响。',
      '扫弦碰到琴颈产生杂音。',
    ],
    tab: r3Tab,
    bpmLadder: [70, 80, 90],
    defaultMinutes: 4,
    unlockAfter: ['R2'],
    masteryCriteria: '在 90 BPM 下，用节拍器完成 G–D–Em–C 四小节循环一遍，连续 3 遍换和弦不断档、节奏准确，即掌握。',
  },
  {
    id: 'R4',
    category: 'rhythm',
    title: '切分节奏',
    level: 3,
    goal: '掌握附点节奏与切分节奏，提升右手扫弦的时值控制。',
    instructions: [
      '第一小节（附点）：第 1 拍下扫（占 1.5 拍）→ 第 2 拍后半上扫 → 第 3 拍下扫（占 1.5 拍）→ 第 4 拍后半上扫；长短对比要明显。',
      '第二小节（切分）：第 1 拍空出，第 1 拍后半下扫（占 1 拍）→ 第 2 拍后半上扫 → 第 3 拍后半下扫（占 1 拍）→ 第 4 拍后半上扫；重音落在反拍上。',
      '两小节都用 Em 和弦，从 70 BPM 开始，嘴里数 “1-& 2-& 3-& 4-&” 帮助定位。',
      '空拍时右手仍保持摆动。',
    ],
    mistakes: [
      '附点变成两个平均音符。',
      '切分时空拍处拍断，抢到下一拍。',
      '重音落在正拍上，切分感消失。',
    ],
    tab: r4Tab,
    bpmLadder: [70, 80, 85],
    defaultMinutes: 4,
    unlockAfter: ['R3'],
    masteryCriteria: '在 85 BPM 下，用节拍器完成附点与切分两小节一遍，连续 3 遍时值准确、重音落在反拍，即掌握。',
  },
  {
    id: 'R5',
    category: 'rhythm',
    title: '十六分扫弦',
    level: 3,
    goal: '在十六分网格上做扫弦，提升右手的速度与耐力。',
    instructions: [
      'Em 和弦，每拍 4 个十六分音符，全部按 ↓↑↓↑ 交替扫弦。',
      '从 60 BPM 开始，右手动作要小，前臂保持放松。',
      '每次 30 秒，组间休息；手腕发紧就停下来。',
      '扫弦范围控制在 4–6 根弦，不要扫到全部 6 根导致浑浊。',
    ],
    mistakes: [
      '扫弦幅度越来越大。',
      '手腕僵硬，用整条手臂。',
      '速度上来后漏拍。',
    ],
    tab: r5Tab,
    bpmLadder: [60, 70, 75],
    defaultMinutes: 3,
    unlockAfter: ['R4'],
    masteryCriteria: '在 75 BPM 下，用节拍器完成十六分扫弦 1 小节，连续 3 遍每一下都清晰、节奏稳定，即掌握。',
  },

  /* ---------- 耳训 ---------- */
  {
    id: 'E1',
    category: 'ear',
    title: '单音听辨',
    level: 1,
    goal: '在 C 大调音阶内辨认单音音高，建立基本的音高辨识能力。',
    instructions: [
      '每组 10 题：系统随机播放 C 大调中的一个音（C D E F G A B）。',
      '从 4 个选项中选出听到的音名，每题可重复播放 1–2 次。',
      '答题后立即显示正确答案；答错的题留意它和正确选项之间的音程关系。',
      '一组答对 8 题及以上即掌握。',
    ],
    mistakes: [
      '只凭直觉乱猜，不尝试在脑中“唱”出这个音。',
      '把 E 和 F、B 和 C 这类半音关系的音搞混时不去总结规律。',
    ],
    bpmLadder: [],
    defaultMinutes: 3,
    masteryCriteria: '完成 10 题一组，正确 8 题及以上即掌握；未达到可再来一组。',
    earGame: { type: 'note' },
  },
  {
    id: 'E2',
    category: 'ear',
    title: '大小三和弦',
    level: 1,
    goal: '分辨大三和弦与小三和弦的音色差异，能在常见和弦中听辨。',
    instructions: [
      '每组 10 题：系统播放一个三和弦，从 3 个选项中选择听到的和弦。',
      '大三和弦听起来明亮、稳定（如 C、G、D），小三和弦听起来柔和、略带忧郁（如 Am、Em、Dm）。',
      '先闭上眼睛听“整体色彩”，不要一个音一个音去数。',
      '一组答对 8 题及以上即掌握。',
    ],
    mistakes: [
      '把注意力放在根音高低上，而不是和弦色彩。',
      '大小三和弦混淆时不做对比听辨。',
    ],
    bpmLadder: [],
    defaultMinutes: 3,
    unlockAfter: ['E1'],
    masteryCriteria: '完成 10 题一组，正确 8 题及以上即掌握；未达到可再来一组。',
    earGame: { type: 'chord' },
  },
  {
    id: 'E3',
    category: 'ear',
    title: '音程听辨',
    level: 2,
    goal: '听辨大三度、小三度、纯四度、纯五度四个常用音程。',
    instructions: [
      '每组 10 题：系统先后播放两个音（上行），从 4 个选项中选出它们之间的音程。',
      '大三度 4 个半音（明亮），小三度 3 个半音（柔和），纯四度 5 个半音，纯五度 7 个半音（开阔）。',
      '可以先在脑中唱出两个音，再判断距离。',
      '一组答对 8 题及以上即掌握。',
    ],
    mistakes: [
      '只靠记忆上一题，没有形成音程的听觉印象。',
      '大小三度混淆时不做对比听辨。',
    ],
    bpmLadder: [],
    defaultMinutes: 3,
    unlockAfter: ['E2'],
    masteryCriteria: '完成 10 题一组，正确 8 题及以上即掌握；未达到可再来一组。',
    earGame: { type: 'interval' },
  },

  /* ---------- 曲目 ---------- */
  {
    id: 'S1',
    category: 'repertoire',
    title: '欢乐颂主题',
    level: 1,
    focus: '交替拨弦 · 旋律时值',
    goal: '用 1–2 弦的开放把位弹奏《欢乐颂》主题旋律，把交替拨弦用到真实旋律中。',
    instructions: [
      '音位：C = 2 弦 1 品，D = 2 弦 3 品，E = 1 弦空弦，F = 1 弦 1 品，G = 1 弦 3 品。',
      '全曲 8 小节，全程交替拨弦（↓↑↓↑），每个音都一样清晰。',
      '长音（附点四分、二分音符）要弹足时值，不要提前结束。',
      '从 70 BPM 开始，先慢速把旋律弹连贯，再逐步提速。',
    ],
    mistakes: [
      '节奏拖沓，长音时值不够。',
      '换弦时碰到其他弦。',
      '只追求连贯而忽略拨片方向。',
    ],
    tab: s1Tab,
    bpmLadder: [70, 80, 90],
    defaultMinutes: 4,
    masteryCriteria: '在 90 BPM 下，用节拍器完整演奏《欢乐颂》主题一遍，连续 3 遍干净、无停顿、无抢拍，即掌握。',
  },
  {
    id: 'S2',
    category: 'repertoire',
    title: 'A 小调五声单音线',
    level: 1,
    focus: '交替拨弦 · 换弦',
    goal: '在开放把位用 A 小调五声音阶弹一条 8 小节单音线，把交替拨弦和换弦用到有乐句感的旋律里。',
    instructions: [
      '音位：5 弦 0 / 3 / 5 品 = A / C / D，4 弦 2 / 5 品 = E / G，3 弦 2 品 = A。',
      '全程交替拨弦（↓↑）；换弦时右手保持钟摆式摆动，靠手腕小幅转动，不要整条手臂发力。',
      '长音（1.5 拍、2 拍）要数满时值；第 2、4、8 小节是乐句落点，弹完留一点呼吸再进下一句。',
      '先用 70 BPM 慢速把每个音弹饱满，再按阶梯提速。',
    ],
    mistakes: [
      '换弦时拨片卡住或碰到别的弦：先降速，让拨片斜穿过琴弦。',
      '长音提前截断，句子听起来很赶。',
      '越弹越快，没有和节拍器对齐。',
    ],
    tab: s2Tab,
    bpmLadder: [70, 80, 90],
    defaultMinutes: 4,
    unlockAfter: ['S1'],
    masteryCriteria: '在 90 BPM 下，用节拍器完整演奏 8 小节一遍，连续 3 遍交替方向正确、音色清晰、无停顿与抢拍，即掌握。',
  },
  {
    id: 'S3',
    category: 'repertoire',
    title: '摇滚强力和弦 Riff',
    level: 2,
    focus: '强力和弦 · 掌根闷音 · 全下拨',
    goal: '用 E5–G5–A5 三个强力和弦弹 8 小节摇滚 Riff，练习全下拨、两音齐整和掌根闷音——这是电节奏吉他的核心基本功。',
    instructions: [
      '指型（只弹 6、5 弦）：E5 = 6 弦 0 品 + 5 弦 2 品；G5 = 6 弦 3 品 + 5 弦 5 品；A5 = 6 弦 5 品 + 5 弦 7 品。',
      '右手掌根轻靠琴桥（木吉他上可以更轻），全程下拨（↓）八分音符；每一下两音同时起音、短促整齐。',
      '换和弦时左手保持同一手型整体平移；右手连续摆动，最后小节的八分休止只是「不碰弦」，拍子不能停。',
      '从 70 BPM 开始，先慢速把下拨弹匀、把每一次两音弹齐，再提速。',
    ],
    mistakes: [
      '两个音一前一后响：左手手指要同时落弦。',
      '右手扫范围太大碰到 4 弦或更细的弦，声音浑浊。',
      '掌根压得太死听不清音高；太松又变成开放音色。',
      '越弹越快、手腕发僵。',
    ],
    tab: s3Tab,
    bpmLadder: [70, 80, 90],
    defaultMinutes: 5,
    unlockAfter: ['S2'],
    masteryCriteria: '在 90 BPM 下全下拨完成 8 小节，连续 3 遍换和弦不断档、每下两音齐整、闷音干净，即掌握。',
  },
  {
    id: 'S4',
    category: 'repertoire',
    title: '五声摇滚乐句',
    level: 2,
    focus: 'Am 五声把位 1 · 交替拨弦 · 乐句',
    goal: '在第 5 品把位（Am 五声音阶把位 1）弹 8 小节摇滚乐句，把音阶练习变成可用的旋律，练跨弦交替拨弦。',
    instructions: [
      '音位（全部在 5–8 品）：6 弦 5/8 = A/C；5 弦 5/7 = D/E；4 弦 5/7 = G/A；3 弦 5/7 = C/D；2 弦 5/8 = E/G。',
      '全程交替拨弦；跨弦时拨片沿斜线穿过弦面，动作小而放松，不要「跳起来」。',
      '第 2、6 小节和第 8 小节结尾是长音落点，数满时值再收尾。',
      '先用 70 BPM 慢速把每个句子弹干净；可以用上方「A 段 / B 段」按钮分段循环，再合起来。',
    ],
    mistakes: [
      '跨弦时碰到相邻弦出现杂音：左手多余手指轻触上方弦护弦。',
      '左手手指抬得太高、离弦太远，拖慢速度。',
      '长音弹不够时值。',
      '只求快不求音色，每个音颗粒不清晰。',
    ],
    tab: s4Tab,
    bpmLadder: [70, 80, 90],
    defaultMinutes: 5,
    unlockAfter: ['S3'],
    masteryCriteria: '在 90 BPM 下完整演奏 8 小节，连续 3 遍交替拨弦方向正确、每个音清晰、长音时值饱满，即掌握。',
  },
  {
    id: 'S5',
    category: 'repertoire',
    title: '放克切分 Riff',
    level: 3,
    focus: '十六分网格 · 休止与重音',
    goal: '在 4 弦 2/5/7 品（E–G–A）上弹 4 小节十六分放克 Riff，练习十六分网格、干净休止和重音，这是拨片节奏控制的核心训练。',
    instructions: [
      '全曲都在 4 弦：2 品 = E，5 品 = G，7 品 = A；每个音都是十六分音符（每个字 0.25 拍）。',
      'TAB 中空着的位置是休止：右手保持匀速摆动但不要碰弦，拍子不能因为休止变快或变慢。',
      '每拍第 1 个音（正拍）给一点重音，其余音轻而短；右手掌根轻靠琴桥可做出短促断奏。',
      '从 60 BPM 开始，用「慢练」把休止和重音位置做准确，再回到档位提速。',
    ],
    mistakes: [
      '遇到休止就加速或直接跳过，网格乱掉。',
      '每个音一样响，没有重音起伏。',
      '手指抬太高，音与音黏在一起。',
      '手腕僵硬、靠手臂甩动。',
    ],
    tab: s5Tab,
    bpmLadder: [60, 70, 80],
    defaultMinutes: 4,
    unlockAfter: ['S4'],
    masteryCriteria: '在 80 BPM 下完整演奏 4 小节，连续 3 遍十六分网格稳定、休止干净、重音清楚，即掌握。',
  },
  {
    id: 'S6',
    category: 'repertoire',
    title: '金属风 Gallop Riff',
    level: 3,
    focus: '长-短-短节奏 · 掌根闷音 · 交替拨弦',
    goal: '用「长-短-短」（八分 + 双十六分）的 Gallop 节奏弹 4 小节闷音 Riff，练习高速拨片的均匀度与耐力。',
    instructions: [
      '每一拍弹 3 个音：八分 + 十六分 + 十六分（长-短-短），全曲 6 弦 0 / 3 / 5 品，共 4 小节。',
      '按 TAB 的箭头严格交替拨弦（↓↑↓ ↑↓↑ …）；每拍三下为一组，手腕放松、动作幅度小。',
      '右手掌根轻靠琴桥做闷音，每个音短促、有清晰音高；用耳朵检查后两下有没有抢拍。',
      '从 60 BPM 开始，先一拍一拍对准，再连成一小节、四小节。',
    ],
    mistakes: [
      '后两个十六分抢拍，变成「长-短-短」越来越赶。',
      '越弹手腕越紧，速度失控。',
      '闷音压得太死听不清音高，或太松变成开放音色。',
      '拨片幅度太大，影响速度与耐力。',
    ],
    tab: s6Tab,
    bpmLadder: [60, 65, 70],
    defaultMinutes: 4,
    unlockAfter: ['S5'],
    masteryCriteria: '在 70 BPM 下完整演奏 4 小节，连续 3 遍长短比例均匀、每拍重音在正拍，即掌握。',
  },
  {
    id: 'S7',
    category: 'repertoire',
    title: '慢板旋律（表现力）',
    level: 3,
    focus: '长音时值 · 揉弦 · 力度层次',
    goal: '用 A 小调弹一首 8 小节慢板旋律，练长音时值、轻微揉弦和强弱层次——电吉他抒情 solo 的第一步。',
    instructions: [
      '先只看节奏：二分音符要数满 2 拍，全音符数满 4 拍（第 4、8 小节的长音尤其不要提前截断）。',
      '长音后半段加入轻微揉弦：左手手指保持按弦，手腕小幅前后转动，让音高柔和波动，不要大幅摇晃。',
      '力度层次：第 1–4 小节 mp（中弱），第 5–6 小节渐强到 mf（中强），第 7–8 小节收回到 mp 结束。',
      '从 60 BPM 开始；先弹准节奏，再加揉弦与力度。',
    ],
    mistakes: [
      '长音没弹满就换下一个音。',
      '揉弦幅度太大、速度太快，听起来像发抖。',
      '一弹快就把长音缩短。',
      '从头到尾一个力度，句子没有起伏。',
    ],
    tab: s7Tab,
    bpmLadder: [60, 70, 80],
    defaultMinutes: 5,
    unlockAfter: ['S6'],
    masteryCriteria: '在 80 BPM 下完整演奏 8 小节，连续 3 遍长音时值完整、揉弦均匀、有清晰的强弱层次，即掌握。',
  },
  {
    id: 'S8',
    category: 'repertoire',
    title: '综合独奏片段',
    level: 4,
    focus: '把位连接 · 全音推弦 · 揉弦',
    goal: '把 Am 五声音阶两个把位、全音推弦、揉弦和力度控制合到一段 8 小节独奏里，作为进入电吉他学习的结业曲目。',
    instructions: [
      '第 1–3 小节在 5–8 品把位，第 5–7 小节扩展到 8–10 品；换把时左手整体移动，拇指轻贴琴颈背面。',
      '第 4 小节第 1 个音：3 弦 7 品（D）做全音推弦——把弦推到比原音高两个半音的 E，到位后轻轻揉弦，再落回原音；木吉他上推弦较吃力，可先练「推上去、稳得住、放回来」。',
      '第 8 小节的 A 音保持 4 拍，加轻微揉弦让它自然衰减收尾。',
      '全程按 TAB 箭头交替拨弦；先用「A 段 / B 段」按钮分段循环，再合起来弹整段。',
    ],
    mistakes: [
      '换把时停顿或滑到错品，句子断开。',
      '推弦推不到位或放下来时跑调。',
      '最后的 A 音没弹满、没有衰减就停手。',
      '只顾速度，忽略推弦与长音的力度起伏。',
    ],
    tab: s8Tab,
    bpmLadder: [60, 70, 80],
    defaultMinutes: 5,
    unlockAfter: ['S7'],
    masteryCriteria: '在 80 BPM 下完整演奏 8 小节，连续 3 遍推弦到位、换把连贯、长音饱满有揉弦，即掌握。',
  },

  /* ---------- 电吉他预备 ---------- */
  {
    id: 'G1',
    category: 'electric',
    title: '闷音基础',
    level: 1,
    goal: '掌握掌根闷音（palm muting）：用右手掌根轻压琴桥处，让 6 弦发出短促、紧凑的音色。',
    instructions: [
      '右手掌根轻放在琴桥（琴码）附近，压住 6 弦，只让 6 弦振动；其余弦用左手轻触消音。',
      '先在 6 弦空弦上弹八分音符，再弹 6 弦 5 品，下上交替拨弦。',
      '掌根越靠近琴桥，音色越亮；越往前，声音越短越闷，找到适合自己的位置。',
      '从 60 BPM 开始，每组 30 秒，保持手腕放松。',
    ],
    mistakes: [
      '掌根压得太死，声音没有音高感。',
      '手掌完全离开，失去闷音效果。',
      '护弦不干净，其他弦跟着共鸣。',
    ],
    tab: g1Tab,
    bpmLadder: [60, 70, 80],
    defaultMinutes: 3,
    unlockAfter: ['P3.1', 'R2'],
    masteryCriteria: '在 80 BPM 下，用节拍器完成两小节掌根闷音八分音符，连续 3 遍音色干净、无杂弦共鸣、节奏稳定，即掌握。',
  },
  {
    id: 'G2',
    category: 'electric',
    title: '力度与音色',
    level: 2,
    goal: '在同一个强力和弦（A5）上做出弱—中—强的力度层次，体会力度对音色的影响。',
    instructions: [
      '弹 A5 强力和弦：5 弦 7 品 + 4 弦 7 品，两个音一起拨响。',
      '三个小节分别用 p（弱）、mp（中）、f（强）的力度，八分音符交替拨弦。',
      '变化的是拨弦的力度与动作幅度，不是速度；强音也要干净、不爆音。',
      '从 60 BPM 开始，用耳朵听三个层次的区别。',
    ],
    mistakes: [
      '力度变大时节奏也跟着变快。',
      '强音靠压弦而不是拨弦力度。',
      '两个音没有同时响起。',
    ],
    tab: g2Tab,
    bpmLadder: [60, 70],
    defaultMinutes: 3,
    unlockAfter: ['G1'],
    masteryCriteria: '在 70 BPM 下，用节拍器完成 p / mp / f 三小节强力和弦一遍，连续 3 遍层次分明、节奏稳定，即掌握。',
  },
  {
    id: 'G3',
    category: 'electric',
    title: '推弦 / 揉弦基础',
    level: 3,
    goal: '在木吉他上初步体会推弦与揉弦的动作要领，为电吉他技法做铺垫。',
    instructions: [
      '推弦：3 弦 7 品，用无名指（可加中指、食指辅助）把弦向琴身方向推，目标是让音高升到 3 弦 8 品的音高（半音）。',
      '推弦靠手腕转动与手指力量，不是单靠手指去“抬”弦；推到目标音高后稍作停留再放回。',
      '揉弦：2 弦 8 品，按住后用手腕做小幅度、均匀的来回推动，让音高在原音附近平滑晃动。',
      '木吉他弦较硬，推弦会费力，动作幅度以不疼为准；感到手指或手腕疼痛立即停止。',
    ],
    mistakes: [
      '用指尖硬掰弦，手腕僵硬。',
      '推弦音高不准，没有达到目标音高。',
      '揉弦忽快忽慢。',
    ],
    tab: g3Tab,
    bpmLadder: [],
    defaultMinutes: 4,
    unlockAfter: ['G2'],
    masteryCriteria: '累计完成 3 次练习（可分 3 天）即掌握。',
  },
];

export const EXERCISE_MAP: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((ex) => [ex.id, ex]));