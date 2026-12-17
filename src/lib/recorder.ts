export interface RecordResult {
  blob: Blob;
  durationSec: number;
  mimeType: string;
}

/** MediaRecorder 兼容的 mimeType：webm/opus → webm → mp4（Safari） */
export function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c)) return c;
    } catch {
      // ignore
    }
  }
  return undefined;
}

/**
 * 麦克风录音封装：保留吉他原声（关闭回声消除/降噪）。
 */
export class AudioRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startTs = 0;

  get isRecording(): boolean {
    return !!this.recorder && this.recorder.state === 'recording';
  }

  async start(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('此浏览器不支持录音（需要麦克风权限）');
    }
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('此浏览器不支持 MediaRecorder 录音');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false },
    });
    const mime = pickMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    } catch {
      recorder = new MediaRecorder(stream);
    }
    this.chunks = [];
    recorder.ondataavailable = (e: BlobEvent) => {
      if (e.data && e.data.size > 0) this.chunks.push(e.data);
    };
    recorder.start();
    this.stream = stream;
    this.recorder = recorder;
    this.startTs = performance.now();
  }

  stop(): Promise<RecordResult> {
    return new Promise((resolve, reject) => {
      const rec = this.recorder;
      if (!rec) {
        reject(new Error('当前没有进行中的录音'));
        return;
      }
      const mimeType = rec.mimeType || 'audio/webm';
      rec.onstop = () => {
        const blob = new Blob(this.chunks, { type: mimeType });
        const durationSec = (performance.now() - this.startTs) / 1000;
        this.cleanup();
        if (blob.size === 0) {
          reject(new Error('没有录到音频数据'));
          return;
        }
        resolve({ blob, durationSec, mimeType });
      };
      try {
        rec.stop();
      } catch (err) {
        this.cleanup();
        reject(err instanceof Error ? err : new Error('停止录音失败'));
      }
    });
  }

  /** 放弃本次录音并释放麦克风 */
  cancel(): void {
    const rec = this.recorder;
    if (rec) {
      rec.onstop = null;
      rec.ondataavailable = null;
      try {
        if (rec.state !== 'inactive') rec.stop();
      } catch {
        // ignore
      }
    }
    this.cleanup();
  }

  private cleanup(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.recorder = null;
    this.chunks = [];
  }
}

/** 把 getUserMedia 的异常转成用户可读的中文提示 */
export function explainRecorderError(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = (err as { name?: string }).name;
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      return '未获得麦克风权限：请在浏览器地址栏允许本页面使用麦克风后重试。';
    }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      return '没有检测到可用的麦克风设备。';
    }
    if (name === 'NotReadableError' || name === 'AbortError') {
      return '麦克风被其他程序占用，暂时无法录音。';
    }
  }
  // 只透传本模块抛出的中文提示；浏览器返回的英文原始错误（如 "Not supported"）统一转成中文说明
  if (err instanceof Error && err.message && /[\u4e00-\u9fff]/.test(err.message)) return err.message;
  return '无法开始录音：当前浏览器或设备暂不支持录音，请检查麦克风权限与设备连接后重试。';
}