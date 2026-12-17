import { METRONOME_MAX, METRONOME_MIN, slowPracticeBpm } from '../lib/progression';

export { METRONOME_MIN, METRONOME_MAX };

interface Props {
  bpm: number;
  /** 当前档位 BPM（用于提示是否正在慢练） */
  targetBpm?: number;
  running: boolean;
  countingIn: boolean;
  /** 当前拍（0-3），未运行为 null */
  beat: number | null;
  onToggle: () => void;
  onBpmChange: (bpm: number) => void;
}

function clamp(v: number): number {
  return Math.min(METRONOME_MAX, Math.max(METRONOME_MIN, Math.round(v)));
}

/** 节拍器展示组件：纯展示 + 回调，音频调度由 MetronomeEngine 负责 */
export default function Metronome({ bpm, targetBpm, running, countingIn, beat, onToggle, onBpmChange }: Props) {
  const slow = targetBpm !== undefined && bpm < targetBpm;
  const slowPreset = targetBpm !== undefined ? slowPracticeBpm(targetBpm) : undefined;
  return (
    <div className="metronome" aria-label="节拍器">
      <div className="metro-row">
        <div className="metro-bpm">
          <button
            type="button"
            className="step-btn"
            aria-label="降低 1 BPM"
            disabled={bpm <= METRONOME_MIN}
            onClick={() => onBpmChange(clamp(bpm - 1))}
          >
            −
          </button>
          <div className="metro-value">
            <strong>{bpm}</strong>
            <span>BPM</span>
          </div>
          <button
            type="button"
            className="step-btn"
            aria-label="提高 1 BPM"
            disabled={bpm >= METRONOME_MAX}
            onClick={() => onBpmChange(clamp(bpm + 1))}
          >
            +
          </button>
        </div>
        <button
          type="button"
          className={`btn ${running ? 'btn-stop' : 'btn-primary'}`}
          aria-label={running ? '停止节拍器' : '开始节拍器'}
          onClick={onToggle}
        >
          {running ? '■ 停止' : '▶ 开始'}
        </button>
      </div>

      <input
        className="metro-slider"
        type="range"
        min={METRONOME_MIN}
        max={METRONOME_MAX}
        step={1}
        value={bpm}
        aria-label="节拍器速度"
        onChange={(e) => onBpmChange(clamp(Number(e.target.value)))}
      />

      <div className="metro-row metro-foot">
        <div className="metro-beats" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`beat-dot${i === 0 ? ' accent' : ''}${running && beat === i ? ' on' : ''}`}
            />
          ))}
        </div>
        <span className="metro-status">
          {running ? (countingIn ? '预备拍…' : '进行中 · 4/4') : '已停止'}
        </span>
      </div>

      {slowPreset !== undefined && targetBpm !== undefined && (
        <div className="metro-presets" role="group" aria-label="慢练快捷速度">
          <button
            type="button"
            className={`btn btn-sm${bpm === slowPreset ? ' active-preset' : ''}`}
            aria-pressed={bpm === slowPreset}
            disabled={bpm === slowPreset}
            onClick={() => onBpmChange(slowPreset)}
            title="约当前档位的 75%，用于先慢速把动作做对"
          >
            慢练 {slowPreset}（约 75%）
          </button>
          <button
            type="button"
            className={`btn btn-sm${bpm === targetBpm ? ' active-preset' : ''}`}
            aria-pressed={bpm === targetBpm}
            disabled={bpm === targetBpm}
            onClick={() => onBpmChange(targetBpm)}
            title="回到当前档位速度，用于记录干净次数"
          >
            回到档位 {targetBpm}
          </button>
        </div>
      )}

      {targetBpm !== undefined && (
        <p className={`metro-hint${slow ? ' warn' : ''}`}>
          {slow ? `慢练中：当前 ${bpm} BPM，低于档位 ${targetBpm} BPM（不计入干净次数）` : `当前档位：${targetBpm} BPM`}
        </p>
      )}
    </div>
  );
}