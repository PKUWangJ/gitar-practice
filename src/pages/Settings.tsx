import { useCallback, useEffect, useRef, useState } from 'react';
import { pickAppState, useAppStore } from '../store';
import { buildExport, clearRecordings, deleteRecording, getAllRecordings, parseImport, StoredRecording } from '../lib/storage';
import { toast } from '../lib/toast';
import { todayStr } from '../lib/date';
import { EXERCISES } from '../data/curriculum';
import AudioList from '../components/AudioList';
import ConfirmDialog from '../components/ConfirmDialog';

export default function Settings() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const importState = useAppStore((s) => s.importState);
  const resetAll = useAppStore((s) => s.resetAll);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [recordings, setRecordings] = useState<StoredRecording[]>([]);
  const [recFilter, setRecFilter] = useState<string>('all');
  const [recError, setRecError] = useState<string | null>(null);

  const loadRecordings = useCallback(async () => {
    try {
      const all = await getAllRecordings();
      setRecordings(all.slice().sort((a, b) => b.createdAt - a.createdAt));
      setRecError(null);
    } catch (e) {
      setRecError(e instanceof Error ? e.message : '读取录音失败');
    }
  }, []);

  useEffect(() => {
    void loadRecordings();
  }, [loadRecordings]);

  const handleExport = () => {
    const json = buildExport(pickAppState(useAppStore.getState()));
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gitar-practice-${todayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast('已导出练习数据（JSON，不含录音）', 'ok');
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const data = parseImport(text);
      importState(data);
      toast('导入成功：练习进度与设置已恢复', 'ok');
    } catch (e) {
      toast(e instanceof Error ? e.message : '导入失败', 'error');
    }
  };

  const handleReset = async () => {
    setResetOpen(false);
    try {
      await clearRecordings();
    } catch {
      // 录音库清理失败不阻断状态清空
    }
    resetAll();
    toast('已清空全部数据', 'ok');
  };

  const handleDeleteRecording = async (id: string) => {
    try {
      await deleteRecording(id);
      await loadRecordings();
    } catch (e) {
      setRecError(e instanceof Error ? e.message : '删除录音失败');
    }
  };

  const exerciseIdsInRecordings = Array.from(new Set(recordings.map((r) => r.exerciseId)));
  const filtered = recFilter === 'all' ? recordings : recordings.filter((r) => r.exerciseId === recFilter);
  const recTitle = (id: string): string => EXERCISES.find((e) => e.id === id)?.title ?? '试弹任务';

  return (
    <div className="page settings">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">偏好与数据</p>
          <h1 className="page-title">设置</h1>
        </div>
      </header>

      <section className="panel">
        <h2 className="panel-title">节拍器</h2>
        <div className="set-row">
          <div>
            <div className="set-label">进入练习时默认开启节拍器</div>
            <div className="muted small">建议保持开启：节奏稳定是拨片与扫弦的基础。</div>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.metronomeDefaultOn}
              onChange={(e) => updateSettings({ metronomeDefaultOn: e.target.checked })}
              aria-label="节拍器默认开启"
            />
            <span className="switch-track" aria-hidden="true" />
          </label>
        </div>

        <div className="set-row">
          <div>
            <div className="set-label">开始前的预备拍</div>
            <div className="muted small">开始节拍器前先响 4 拍预备拍，方便跟上第一拍。</div>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.countInBeats === 4}
              onChange={(e) => updateSettings({ countInBeats: e.target.checked ? 4 : 0 })}
              aria-label="开启 4 拍预备拍"
            />
            <span className="switch-track" aria-hidden="true" />
          </label>
        </div>

        <div className="set-row">
          <div>
            <div className="set-label">节拍器音色</div>
            <div className="muted small">click：电子滴答声；木鱼：低频木质敲击声。第 1 拍均为重音。</div>
          </div>
          <div className="seg" role="radiogroup" aria-label="节拍器音色">
            <button
              type="button"
              role="radio"
              aria-checked={settings.clickSound === 'click'}
              className={`seg-btn${settings.clickSound === 'click' ? ' active' : ''}`}
              onClick={() => updateSettings({ clickSound: 'click' })}
            >
              click
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={settings.clickSound === 'wood'}
              className={`seg-btn${settings.clickSound === 'wood' ? ' active' : ''}`}
              onClick={() => updateSettings({ clickSound: 'wood' })}
            >
              木鱼
            </button>
          </div>
        </div>
      </section>

      <section className="panel">
        <h2 className="panel-title">数据</h2>
        <div className="set-actions">
          <button type="button" className="btn" onClick={handleExport}>
            导出 JSON
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            导入 JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            aria-label="选择要导入的 JSON 文件"
            onChange={(e) => {
              const f = e.target.files?.[0];
              void handleImportFile(f);
              e.target.value = '';
            }}
          />
          <button type="button" className="btn btn-danger" onClick={() => setResetOpen(true)}>
            清空全部数据
          </button>
        </div>
        <p className="muted small">
          所有进度、设置与录音只保存在本机浏览器，不会上传到任何服务器。导出的 JSON 包含练习进度、记录与设置，不包含录音。清空数据会同时删除练习进度和全部录音，且无法恢复。
        </p>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2 className="panel-title">录音管理</h2>
          <label className="select-wrap">
            <span className="muted small">按练习筛选</span>
            <select
              className="select"
              aria-label="按练习筛选录音"
              value={recFilter}
              onChange={(e) => setRecFilter(e.target.value)}
            >
              <option value="all">全部（{recordings.length}）</option>
              {exerciseIdsInRecordings.map((id) => (
                <option key={id} value={id}>
                  {id} {recTitle(id)}（{recordings.filter((r) => r.exerciseId === id).length}）
                </option>
              ))}
            </select>
          </label>
        </div>
        {recError && (
          <p className="inline-error" role="alert">
            {recError}
          </p>
        )}
        <AudioList
          items={filtered}
          onDelete={(id) => void handleDeleteRecording(id)}
          emptyText="还没有录音。在练习页点「开始录音」录一段，停止后会自动保存在这里。"
          showExercise
        />
      </section>

      <ConfirmDialog
        open={resetOpen}
        title="清空全部数据？"
        message="将删除基线评估、全部练习进度、历史记录、设置以及所有录音，且无法恢复。建议先导出 JSON 备份。"
        confirmText="确认清空"
        cancelText="取消"
        danger
        onConfirm={() => void handleReset()}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
}