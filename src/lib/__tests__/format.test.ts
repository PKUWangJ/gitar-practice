import { describe, expect, it } from 'vitest';
import { logExerciseSummary } from '../format';
import { explainRecorderError } from '../recorder';

describe('logExerciseSummary', () => {
  it('有 BPM 阶梯的练习显示档位、干净次数与时长', () => {
    expect(logExerciseSummary({ exerciseId: 'P1.1', bpm: 60, cleanTakes: 2, minutes: 10 })).toBe('60 BPM · 干净 2 次 · 10 分钟');
  });

  it('热身等无阶梯练习只显示时长，不出现「干净 0 次」', () => {
    expect(logExerciseSummary({ exerciseId: 'W1', bpm: 0, cleanTakes: 0, minutes: 2 })).toBe('2 分钟');
  });

  it('耳训练习只显示时长', () => {
    expect(logExerciseSummary({ exerciseId: 'E1', bpm: 0, cleanTakes: 0, minutes: 2 })).toBe('2 分钟');
  });

  it('未知练习 id 也返回可读摘要', () => {
    expect(logExerciseSummary({ exerciseId: 'UNKNOWN', bpm: 0, cleanTakes: 0, minutes: 3 })).toBe('3 分钟');
  });
});

describe('explainRecorderError', () => {
  it('权限被拒绝给出中文指引', () => {
    const err = Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' });
    expect(explainRecorderError(err)).toContain('未获得麦克风权限');
  });

  it('没有设备给出中文提示', () => {
    const err = Object.assign(new Error('Requested device not found'), { name: 'NotFoundError' });
    expect(explainRecorderError(err)).toContain('没有检测到可用的麦克风设备');
  });

  it('浏览器返回的英文原始错误不透传，转为中文说明', () => {
    expect(explainRecorderError(new Error('Not supported'))).toContain('无法开始录音');
    expect(explainRecorderError(new Error('Not supported'))).not.toContain('Not supported');
  });

  it('本模块抛出的中文错误原样返回', () => {
    expect(explainRecorderError(new Error('此浏览器不支持录音（需要麦克风权限）'))).toBe('此浏览器不支持录音（需要麦克风权限）');
  });

  it('未知类型的异常返回兜底中文提示', () => {
    expect(explainRecorderError(null)).toContain('无法开始录音');
  });
});