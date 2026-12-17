import { TabMeasure, TabScore } from '../types';

export const TAB_TOP_PAD = 52;
export const TAB_STRING_AREA = 80;
export const TAB_BOTTOM_PAD = 46;
export const TAB_HEIGHT = TAB_TOP_PAD + TAB_STRING_AREA + TAB_BOTTOM_PAD; // 178

export const TAB_LABEL_W = 22;
export const TAB_PAD_LEFT = 12;
export const TAB_ROW_GAP = 14;

const MIN_UNIT = 56;
/** 一行最多压缩到的比例：再小就该换行，而不是继续缩字 */
export const TAB_MIN_PACK_SCALE = 0.75;
/** 谱面较短时最多放大到的比例，避免单小节被拉得过大 */
export const TAB_MAX_SCALE = 1.25;
/** 首次渲染（尚未测量容器宽度）时的默认可用宽度 */
export const TAB_FALLBACK_WIDTH = 680;

export type TabSection = 'all' | 'A' | 'B';

export interface TabPlacedMeasure {
  measure: TabMeasure;
  absIndex: number;
  /** 相对所在行内容区（弦名标签之后）的起点 */
  x0: number;
  width: number;
  unit: number;
}

export interface TabRow {
  measures: TabPlacedMeasure[];
  /** 该行自然宽度（含左侧弦名标签列） */
  width: number;
}

export interface TabLayout {
  rows: TabRow[];
  /** 最宽一行的自然宽度，即整张 SVG 的 viewBox 宽度 */
  maxRowWidth: number;
  /** 整张 SVG 的自然高度（各行 + 行距） */
  height: number;
  /** 统一缩放比例，所有行一致 */
  scale: number;
  renderWidth: number;
  renderHeight: number;
  totalMeasures: number;
}

/**
 * 将 TAB 按「整页多行」排布：按容器可用宽度把连续小节折行，整张谱用同一个缩放比例
 * 完整显示在一张 SVG 里，不产生内部横向滚动条。
 */
export function layoutTab(score: TabScore, section: TabSection, containerWidth: number): TabLayout | null {
  const total = score.measures.length;
  const cut = Math.ceil(total / 2);
  const picked = score.measures
    .map((measure, absIndex) => ({ measure, absIndex }))
    .filter(({ absIndex }) => section === 'all' || (section === 'A' ? absIndex < cut : absIndex >= cut));

  if (picked.length === 0) return null;

  const natural = picked.map(({ measure, absIndex }) => {
    const unit = Math.max(MIN_UNIT, (measure.events.length * 24) / measure.beats);
    // 小节宽 = 12（左内边距） + beats * unit + 14（右侧留白）
    const width = TAB_PAD_LEFT + measure.beats * unit + 14;
    return { measure, absIndex, unit, width };
  });

  const usable = containerWidth > 0 ? containerWidth : TAB_FALLBACK_WIDTH;
  const packLimit = usable / TAB_MIN_PACK_SCALE;

  const groups: typeof natural[] = [];
  let cur: typeof natural = [];
  let curWidth = TAB_LABEL_W;
  for (const item of natural) {
    if (cur.length > 0 && curWidth + item.width > packLimit) {
      groups.push(cur);
      cur = [];
      curWidth = TAB_LABEL_W;
    }
    cur.push(item);
    curWidth += item.width;
  }
  if (cur.length > 0) groups.push(cur);

  const rows: TabRow[] = groups.map((group) => {
    let x = 0;
    const measures = group.map((item) => {
      const placed: TabPlacedMeasure = { ...item, x0: x };
      x += item.width;
      return placed;
    });
    return { measures, width: TAB_LABEL_W + x };
  });

  const maxRowWidth = Math.max(...rows.map((r) => r.width));
  const scale = Math.min(TAB_MAX_SCALE, usable / maxRowWidth);
  const height = rows.length * TAB_HEIGHT + (rows.length - 1) * TAB_ROW_GAP;

  return {
    rows,
    maxRowWidth,
    height,
    scale,
    renderWidth: Math.floor(maxRowWidth * scale),
    renderHeight: Math.floor(height * scale),
    totalMeasures: natural.length,
  };
}