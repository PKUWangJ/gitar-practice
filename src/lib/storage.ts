import {
  AppState,
  DEFAULT_SETTINGS,
  ExerciseState,
  PracticeLog,
  RepetitionEntry,
  Settings,
} from '../types';

const DB_NAME = 'gitar-practice';
const DB_VERSION = 1;
const STORE_NAME = 'recordings';

export interface StoredRecording {
  id: string;
  exerciseId: string;
  date: string;
  blob: Blob;
  durationSec: number;
  bpm?: number;
  createdAt: number;
}

export function genId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('此浏览器不支持本地录音存储（IndexedDB）'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('无法打开本地录音数据库'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('录音数据库操作失败'));
    tx.onabort = () => reject(tx.error ?? new Error('录音数据库操作被中断'));
  });
}

export async function putRecording(rec: StoredRecording): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).put(rec);
  await txDone(tx);
  db.close();
}

export async function getAllRecordings(): Promise<StoredRecording[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const list = (req.result as StoredRecording[]).slice().sort((a, b) => a.createdAt - b.createdAt);
      db.close();
      resolve(list);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('读取录音失败'));
    };
  });
}

export async function deleteRecording(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).delete(id);
  await txDone(tx);
  db.close();
}

export async function clearRecordings(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).clear();
  await txDone(tx);
  db.close();
}

/** 导出 AppState JSON（不含录音） */
export function buildExport(state: AppState): string {
  const data: AppState = {
    version: state.version,
    profile: state.profile,
    exerciseStates: state.exerciseStates,
    logs: state.logs,
    practiceDays: state.practiceDays,
    repertoire: state.repertoire,
    settings: state.settings,
  };
  return JSON.stringify(data, null, 2);
}

/** 校验并解析导入文件；version 不匹配时拒绝 */
export function parseImport(text: string): AppState {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('文件内容不是有效的 JSON');
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('文件格式不正确');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) {
    throw new Error(`数据版本不匹配（文件版本：${String(obj.version ?? '未知')}），当前应用仅支持版本 1。`);
  }
  if (
    !('profile' in obj) ||
    (obj.profile !== null && (typeof obj.profile !== 'object' || Array.isArray(obj.profile)))
  ) {
    throw new Error('文件中缺少有效的档案信息（profile）');
  }
  if (typeof obj.exerciseStates !== 'object' || obj.exerciseStates === null || Array.isArray(obj.exerciseStates)) {
    throw new Error('文件中缺少练习状态（exerciseStates）');
  }
  if (!Array.isArray(obj.logs)) throw new Error('文件中缺少练习记录（logs）');
  if (!Array.isArray(obj.practiceDays)) throw new Error('文件中缺少练习日期（practiceDays）');
  if (typeof obj.repertoire !== 'object' || obj.repertoire === null || Array.isArray(obj.repertoire)) {
    throw new Error('文件中缺少复习记录（repertoire）');
  }
  const settingsPatch =
    typeof obj.settings === 'object' && obj.settings !== null
      ? (obj.settings as Partial<Settings>)
      : {};
  return {
    version: 1,
    profile: obj.profile as AppState['profile'],
    exerciseStates: obj.exerciseStates as Record<string, ExerciseState>,
    logs: obj.logs as PracticeLog[],
    practiceDays: obj.practiceDays as string[],
    repertoire: obj.repertoire as Record<string, RepetitionEntry>,
    settings: { ...DEFAULT_SETTINGS, ...settingsPatch },
  };
}