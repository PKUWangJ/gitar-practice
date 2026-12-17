import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioRecorder, explainRecorderError } from '../lib/recorder';
import { deleteRecording, genId, getAllRecordings, putRecording, StoredRecording } from '../lib/storage';
import { formatDuration } from '../lib/format';
import { toast } from '../lib/toast';
import AudioList from './AudioList';

interface Props {
  exerciseId: string;
  date: string;
  bpm?: number;
}

const MAX_SECONDS = 300;

/**
 * 录音区：录制 / 停止自动保存到 IndexedDB / 回放 / 删除；
 * 单条上限 5 分钟自动停止；权限或设备错误只做行内提示，不阻断练习流程。
 */
export default function Recorder({ exerciseId, date, bpm }: Props) {
  const recRef = useRef<AudioRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef(0);
  const stopRef = useRef<(auto?: boolean) => Promise<void>>(async () => {});

  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<StoredRecording[]>([]);

  const load = useCallback(async () => {
    try {
      const all = await getAllRecordings();
      setItems(all.filter((r) => r.exerciseId === exerciseId && r.date === date));
    } catch {
      // 列表读取失败不阻断练习
    }
  }, [exerciseId, date]);

  useEffect(() => {
    setItems([]);
    setError(null);
    setElapsed(0);
    void load();
  }, [load]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stop = useCallback(
    async (auto = false) => {
      clearTimer();
      const rec = recRef.current;
      if (!rec) return;
      recRef.current = null;
      setRecording(false);
      try {
        const res = await rec.stop();
        if (res.durationSec < 0.4) {
          setError('录音太短（不足 0.4 秒），未保存。');
        } else {
          await putRecording({
            id: genId('rec'),
            exerciseId,
            date,
            blob: res.blob,
            durationSec: res.durationSec,
            bpm,
            createdAt: Date.now(),
          });
          setError(null);
          toast(auto ? '已达 5 分钟上限，录音已自动保存' : '录音已保存', 'ok');
          await load();
        }
      } catch (e) {
        setError(explainRecorderError(e));
      } finally {
        setElapsed(0);
      }
    },
    [exerciseId, date, bpm, load, clearTimer],
  );
  stopRef.current = stop;

  const start = useCallback(async () => {
    setError(null);
    const rec = new AudioRecorder();
    try {
      await rec.start();
    } catch (e) {
      setError(explainRecorderError(e));
      return;
    }
    recRef.current = rec;
    startRef.current = performance.now();
    setElapsed(0);
    setRecording(true);
    clearTimer();
    timerRef.current = window.setInterval(() => {
      const s = (performance.now() - startRef.current) / 1000;
      setElapsed(s);
      if (s >= MAX_SECONDS) {
        void stopRef.current(true);
      }
    }, 200);
  }, [clearTimer]);

  useEffect(
    () => () => {
      clearTimer();
      if (recRef.current) {
        recRef.current.cancel();
        recRef.current = null;
      }
    },
    [clearTimer],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      try {
        await deleteRecording(id);
        await load();
      } catch (e) {
        setError(e instanceof Error ? e.message : '删除录音失败');
      }
    },
    [load],
  );

  return (
    <div className="recorder">
      <div className="recorder-row">
        {recording ? (
          <button type="button" className="btn btn-stop" aria-label="停止并保存录音" onClick={() => void stop(false)}>
            ■ 停止并保存（{formatDuration(elapsed)}）
          </button>
        ) : (
          <button type="button" className="btn" aria-label="开始录音" onClick={() => void start()}>
            ● 开始录音
          </button>
        )}
        <span className="muted small">用录音回听自检；单条上限 5 分钟，仅保存在本机。</span>
      </div>
      {recording && (
        <div className="rec-progress" aria-hidden="true">
          <span className="rec-dot" />
          <div className="rec-bar">
            <span style={{ width: `${Math.min(100, (elapsed / MAX_SECONDS) * 100)}%` }} />
          </div>
          <span className="muted small">{formatDuration(elapsed)} / 5:00</span>
        </div>
      )}
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      <AudioList items={items} onDelete={(id) => void handleDelete(id)} emptyText="本项今天还没有录音。" showExercise={false} />
    </div>
  );
}