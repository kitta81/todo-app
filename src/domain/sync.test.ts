import { describe, it, expect } from 'vitest';
import { resolveInitialSync } from './sync';
import type { StorageData } from './types';
import { defaultLists } from './types';

function localData(tasks: { id: string; text: string; done: boolean }[], updatedAt: string | null): StorageData {
  return { tasks, lists: defaultLists(), updatedAt };
}

const sampleTask = { id: 'a', text: 'タスク', done: false };

describe('resolveInitialSync（初回ログイン時の同期判定）', () => {
  it('クラウドが空でローカルにデータがあれば upload', () => {
    expect(resolveInitialSync(localData([sampleTask], '2026-12-02T00:00:00.000Z'), null)).toBe(
      'upload',
    );
  });

  it('クラウドが空でローカルも空なら none', () => {
    expect(resolveInitialSync(localData([], null), null)).toBe('none');
  });

  it('ローカルが空（タスクなし）なら、クラウドのデータを取り込む download', () => {
    const remote = {
      data: localData([sampleTask], '2026-12-01T00:00:00.000Z'),
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    expect(resolveInitialSync(localData([], null), remote)).toBe('download');
    expect(resolveInitialSync(localData([], '2026-12-03T00:00:00.000Z'), remote)).toBe('download');
  });

  it('クラウドの方が新しければ download', () => {
    const remote = {
      data: localData([sampleTask], '2026-12-03T00:00:00.000Z'),
      updatedAt: '2026-12-03T00:00:00.000Z',
    };
    expect(resolveInitialSync(localData([sampleTask], '2026-12-02T00:00:00.000Z'), remote)).toBe(
      'download',
    );
  });

  it('ローカルの方が新しければ upload', () => {
    const remote = {
      data: localData([sampleTask], '2026-12-01T00:00:00.000Z'),
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    expect(resolveInitialSync(localData([sampleTask], '2026-12-02T00:00:00.000Z'), remote)).toBe(
      'upload',
    );
  });

  it('更新日時が一致すれば none', () => {
    const remote = {
      data: localData([sampleTask], '2026-12-02T00:00:00.000Z'),
      updatedAt: '2026-12-02T00:00:00.000Z',
    };
    expect(resolveInitialSync(localData([sampleTask], '2026-12-02T00:00:00.000Z'), remote)).toBe(
      'none',
    );
  });

  it('ローカルの更新日時が不明（旧形式）で両方にデータがあれば conflict', () => {
    const remote = {
      data: localData([sampleTask], '2026-12-01T00:00:00.000Z'),
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    expect(resolveInitialSync(localData([sampleTask], null), remote)).toBe('conflict');
  });

  it('日時として解釈できない値があれば conflict', () => {
    const remote = { data: localData([sampleTask], null), updatedAt: 'not-a-date' };
    expect(resolveInitialSync(localData([sampleTask], '2026-12-02T00:00:00.000Z'), remote)).toBe(
      'conflict',
    );
  });
});
