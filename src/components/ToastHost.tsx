import { useToastStore } from '../lib/toast';

/** 轻量 toast 容器：ok / advance / mastered / error */
export default function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  const remove = useToastStore((s) => s.remove);
  if (toasts.length === 0) return null;
  return (
    <div className="toast-host" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`} role="status" onClick={() => remove(t.id)}>
          {t.message}
        </div>
      ))}
    </div>
  );
}