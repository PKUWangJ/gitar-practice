import { useEffect, useRef, useState } from 'react';
import { StoredRecording } from '../lib/storage';
import { formatDuration, itemTitle } from '../lib/format';

interface Props {
  items: StoredRecording[];
  onDelete?: (id: string) => void;
  emptyText?: string;
  showExercise?: boolean;
}

function timeLabel(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 录音列表：播放（objectURL，卸载时 revoke）、删除 */
export default function AudioList({ items, onDelete, emptyText = '暂无录音。', showExercise = true }: Props) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const urlsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const it of items) {
      next[it.id] = urlsRef.current[it.id] ?? URL.createObjectURL(it.blob);
    }
    for (const id of Object.keys(urlsRef.current)) {
      if (!(id in next)) URL.revokeObjectURL(urlsRef.current[id]);
    }
    urlsRef.current = next;
    setUrls(next);
  }, [items]);

  useEffect(
    () => () => {
      for (const u of Object.values(urlsRef.current)) URL.revokeObjectURL(u);
      urlsRef.current = {};
    },
    [],
  );

  if (items.length === 0) {
    return <p className="muted small audio-empty">{emptyText}</p>;
  }

  return (
    <ul className="audio-list">
      {items.map((it) => (
        <li key={it.id} className="audio-item">
          <div className="audio-meta">
            <span className="audio-title">
              {showExercise ? `${itemTitle(it.exerciseId)} · ` : ''}
              {timeLabel(it.createdAt)}
            </span>
            <span className="muted small">
              {formatDuration(it.durationSec)}
              {it.bpm ? ` · ${it.bpm} BPM` : ''}
            </span>
          </div>
          <div className="audio-row">
            {urls[it.id] ? (
              <audio className="audio-player" controls preload="metadata" src={urls[it.id]} />
            ) : null}
            {onDelete && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label={`删除 ${timeLabel(it.createdAt)} 的录音`}
                onClick={() => onDelete(it.id)}
              >
                删除
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}