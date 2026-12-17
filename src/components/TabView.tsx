import { TabEvent, TabMeasure, TabScore } from '../types';

export const TAB_TOP_PAD = 52;
export const TAB_STRING_AREA = 80;
export const TAB_BOTTOM_PAD = 46;
export const TAB_HEIGHT = TAB_TOP_PAD + TAB_STRING_AREA + TAB_BOTTOM_PAD; // 178

const STRING_GAP = TAB_STRING_AREA / 5; // 16
const PAD_LEFT = 12;
const MIN_UNIT = 56;
const LABEL_W = 22;
const STEM_LEN = 28;

const STRING_LABELS_TOP_DOWN = ['e', 'B', 'G', 'D', 'A', 'E'];

/** i：0 = 低音 E（最下），5 = 高音 e（最上） */
function stringY(i: number): number {
  return TAB_TOP_PAD + (5 - i) * STRING_GAP;
}

const DOTTED_DURATIONS = [0.375, 0.75, 1.5, 3, 6, 12];

function isTriplet(d: number): boolean {
  return Math.abs(d - 1 / 3) < 0.02;
}

function isDotted(d: number): boolean {
  return DOTTED_DURATIONS.some((x) => Math.abs(x - d) < 0.01);
}

/** 符尾数量：四分及以上 0，八分 1，十六分 2 */
function flagCount(d: number): number {
  if (d >= 0.9) return 0;
  if (d >= 0.4) return 1;
  return 2;
}

function fmt(n: number): string {
  return String(Math.round(n * 100) / 100);
}

interface Props {
  score: TabScore;
  section?: 'all' | 'A' | 'B';
  ariaLabel?: string;
}

interface Placed {
  measure: TabMeasure;
  absIndex: number;
  x0: number;
  width: number;
  unit: number;
}

/**
 * TAB 六线谱（只读 SVG）。规范见开发说明 §10：
 * 低音弦在下，左侧弦名 E A D G B e；品数字号 15 + 白色遮罩；
 * 符干从最高音弦上方 28px；八分 1 旗 / 十六分 2 旗；三连音 1 旗并在拍首标 "3"；
 * 附点画 dot；拨片方向 ↓↑ 画在最底弦下方 22px；和弦标注在 y=15；每 4 小节在底部标小节号。
 */
export default function TabView({ score, section = 'all', ariaLabel }: Props) {
  const total = score.measures.length;
  const cut = Math.ceil(total / 2);
  const picked = score.measures
    .map((m, i) => ({ m, absIndex: i }))
    .filter(({ absIndex }) => section === 'all' || (section === 'A' ? absIndex < cut : absIndex >= cut));

  if (picked.length === 0) return null;

  const placed: Placed[] = [];
  let cursor = 0;
  for (const { m, absIndex } of picked) {
    const unit = Math.max(MIN_UNIT, (m.events.length * 24) / m.beats);
    // 小节宽 = 12（左内边距） + beats * unit + 14（右侧留白）
    const w = PAD_LEFT + m.beats * unit + 14;
    placed.push({ measure: m, absIndex, x0: cursor, width: w, unit });
    cursor += w;
  }
  const totalWidth = cursor + LABEL_W;

  return (
    <div className="tab-scroll" role="region" aria-label={ariaLabel ?? '六线谱'} tabIndex={0}>
      <svg
        className="tab-svg"
        viewBox={`0 0 ${fmt(totalWidth)} ${TAB_HEIGHT}`}
        width={Math.round(totalWidth)}
        height={TAB_HEIGHT}
        role="img"
        aria-label={ariaLabel ?? '吉他六线谱'}
      >
        {/* 左侧弦名：从上到下 e B G D A E */}
        {STRING_LABELS_TOP_DOWN.map((name, idx) => {
          const i = 5 - idx;
          return (
            <text
              key={name + idx}
              x={LABEL_W - 8}
              y={stringY(i) + 4}
              textAnchor="middle"
              className="tab-stringname"
            >
              {name}
            </text>
          );
        })}

        <g transform={`translate(${LABEL_W}, 0)`}>
          {/* 六根弦线 + 小节线 + 小节号 */}
          {placed.map((p) => {
            const endX = p.x0 + p.width;
            const showNum = p.absIndex % 4 === 0;
            return (
              <g key={p.absIndex}>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <line
                    key={i}
                    x1={p.x0}
                    x2={endX}
                    y1={stringY(i)}
                    y2={stringY(i)}
                    className="tab-string"
                  />
                ))}
                <line
                  x1={p.x0}
                  x2={p.x0}
                  y1={stringY(5) - 6}
                  y2={stringY(0) + 6}
                  className="tab-bar"
                />
                <line
                  x1={endX}
                  x2={endX}
                  y1={stringY(5) - 6}
                  y2={stringY(0) + 6}
                  className="tab-bar"
                />
                {showNum && (
                  <text x={p.x0 + 3} y={TAB_HEIGHT - 6} className="tab-measurenum" textAnchor="start">
                    {p.absIndex + 1}
                  </text>
                )}
              </g>
            );
          })}

          {/* 音符 */}
          {placed.map((p) =>
            p.measure.events.map((e, ei) => (
              <EventGlyph key={`${p.absIndex}-${ei}`} event={e} x0={p.x0} unit={p.unit} />
            )),
          )}
        </g>
      </svg>
    </div>
  );
}

function EventGlyph({ event, x0, unit }: { event: TabEvent; x0: number; unit: number }) {
  const x = x0 + PAD_LEFT + event.t * unit + 4;
  const played = event.frets
    .map((f, i) => ({ f, i }))
    .filter((n): n is { f: number; i: number } => n.f !== null);

  // 最高音弦（i 最大 → y 最小）
  let topY = stringY(5);
  if (played.length > 0) {
    topY = Math.min(...played.map((n) => stringY(n.i)));
  }
  const stemTop = topY - STEM_LEN;
  const flags = isTriplet(event.d) ? 1 : flagCount(event.d);
  const triplet = isTriplet(event.d);
  const tripletHead = triplet && Math.abs(event.t * 3 - Math.round(event.t * 3)) < 0.01;
  const dotted = isDotted(event.d);
  const midY = TAB_TOP_PAD + TAB_STRING_AREA / 2;

  return (
    <g>
      {/* 品数字 + 白色遮罩 */}
      {played.map(({ f, i }) => {
        const y = stringY(i);
        const text = String(f);
        const maskW = text.length * 8.5 + 6;
        return (
          <g key={i}>
            <rect
              x={x - maskW / 2}
              y={y - 10}
              width={maskW}
              height={20}
              rx={2}
              className="tab-mask"
            />
            <text x={x} y={y + 5} textAnchor="middle" className="tab-fret">
              {text}
            </text>
          </g>
        );
      })}

      {/* 符干 */}
      {played.length > 0 && (
        <line x1={x} x2={x} y1={topY} y2={stemTop} className="tab-stem" />
      )}

      {/* 符尾 */}
      {played.length > 0 &&
        Array.from({ length: flags }, (_, k) => {
          const y = stemTop + k * 7;
          return (
            <path
              key={k}
              d={`M ${fmt(x)} ${fmt(y)} Q ${fmt(x + 10)} ${fmt(y + 6)} ${fmt(x + 7)} ${fmt(y + 16)}`}
              className="tab-flag"
            />
          );
        })}

      {/* 三连音标记：每个拍首标 3 */}
      {triplet && tripletHead && (
        <text x={x + 4} y={stringY(5) - 12} className="tab-ornament" textAnchor="middle">
          3
        </text>
      )}

      {/* 附点 */}
      {dotted && <circle cx={x + 12} cy={midY} r={2.2} className="tab-dot" />}

      {/* 拨片方向 */}
      {event.stroke && (
        <text x={x} y={stringY(0) + 22} textAnchor="middle" className="tab-stroke">
          {event.stroke === 'down' ? '↓' : '↑'}
        </text>
      )}

      {/* 和弦等标注 */}
      {event.label && (
        <text x={x} y={15} textAnchor="middle" className="tab-label">
          {event.label}
        </text>
      )}
    </g>
  );
}