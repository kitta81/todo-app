import { act, renderHook } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useTasks } from './useTasks';
import { STORAGE_KEY } from '../domain/storage';

beforeEach(() => {
  localStorage.clear();
});

const emptyValues = { due: '', priority: '' as const, tagsInput: '', repeat: '' as const };

describe('useTasks', () => {
  it('初期状態は空のタスクとデフォルトリスト', () => {
    const { result } = renderHook(() => useTasks());
    expect(result.current.tasks).toEqual([]);
    expect(result.current.lists).toEqual([{ id: 'inbox', name: 'デフォルト' }]);
    expect(result.current.activeListId).toBe('all');
    expect(result.current.undoSnapshot).toBeNull();
  });

  it('addTask で追加され、localStorage に保存される', () => {
    const { result } = renderHook(() => useTasks());
    let added = false;
    act(() => {
      added = result.current.addTask({ ...emptyValues, text: '買い物' });
    });
    expect(added).toBe(true);
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.tasks[0]).toMatchObject({ text: '買い物', done: false });
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      tasks: { text: string }[];
    };
    expect(saved.tasks[0].text).toBe('買い物');
  });

  it('空白だけのタスクは追加されない', () => {
    const { result } = renderHook(() => useTasks());
    let added = true;
    act(() => {
      added = result.current.addTask({ ...emptyValues, text: '  ' });
    });
    expect(added).toBe(false);
    expect(result.current.tasks).toEqual([]);
  });

  it('deleteTask のあと undoDelete で復元される', () => {
    const { result } = renderHook(() => useTasks());
    act(() => {
      result.current.addTask({ ...emptyValues, text: '消すタスク' });
    });
    const id = result.current.tasks[0].id;
    act(() => {
      result.current.deleteTask(id);
    });
    expect(result.current.tasks).toEqual([]);
    expect(result.current.undoSnapshot?.action).toBe('delete');
    act(() => {
      result.current.undoDelete();
    });
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.tasks[0].text).toBe('消すタスク');
    expect(result.current.undoSnapshot).toBeNull();
  });

  it('繰り返しタスクを完了すると次回分が未完了で作られる', () => {
    const { result } = renderHook(() => useTasks());
    act(() => {
      result.current.addTask({
        ...emptyValues,
        text: '週次レポート',
        due: '2026-01-05',
        repeat: 'weekly',
      });
    });
    const id = result.current.tasks[0].id;
    act(() => {
      result.current.toggleTask(id);
    });
    expect(result.current.tasks).toHaveLength(2);
    expect(result.current.tasks[0].done).toBe(true);
    expect(result.current.tasks[1]).toMatchObject({ text: '週次レポート', done: false });
  });

  it('リストの追加・名前変更・削除ができる', () => {
    const { result } = renderHook(() => useTasks());
    let newId: string | null = null;
    act(() => {
      newId = result.current.addList('仕事');
    });
    expect(newId).not.toBeNull();
    expect(result.current.lists.map((l) => l.name)).toEqual(['デフォルト', '仕事']);
    expect(result.current.activeListId).toBe(newId);
    act(() => {
      result.current.renameList(newId as string, '仕事用');
    });
    expect(result.current.lists[1].name).toBe('仕事用');
    let deleted = false;
    act(() => {
      deleted = result.current.deleteList(newId as string);
    });
    expect(deleted).toBe(true);
    expect(result.current.lists).toEqual([{ id: 'inbox', name: 'デフォルト' }]);
    expect(result.current.activeListId).toBe('all');
  });

  it('デフォルトリストは削除できない', () => {
    const { result } = renderHook(() => useTasks());
    let deleted = true;
    act(() => {
      deleted = result.current.deleteList('inbox');
    });
    expect(deleted).toBe(false);
    expect(result.current.lists).toEqual([{ id: 'inbox', name: 'デフォルト' }]);
  });

  it('ファイルの読み込みに失敗したインポートは形式エラーになる', async () => {
    const { result } = renderHook(() => useTasks());
    const file = new File(['x'], 'tasks.json', { type: 'application/json' });
    vi.spyOn(file, 'text').mockRejectedValue(new Error('read error'));
    await act(async () => {
      await result.current.importTasks(file);
    });
    expect(result.current.importError).toBe('ファイルの形式が正しくありません');
    expect(result.current.tasks).toEqual([]);
  });

  it('保存済みデータの updatedAt が dataUpdatedAt の初期値として返る', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 5,
        updatedAt: '2026-12-01T09:00:00.000Z',
        tasks: [],
        lists: [{ id: 'inbox', name: 'デフォルト' }],
      }),
    );
    const { result } = renderHook(() => useTasks());
    expect(result.current.dataUpdatedAt).toBe('2026-12-01T09:00:00.000Z');
  });

  it('データがない場合の dataUpdatedAt は null で、変更すると保存内容とあわせて更新される', () => {
    const { result } = renderHook(() => useTasks());
    expect(result.current.dataUpdatedAt).toBeNull();
    act(() => {
      result.current.addTask({ ...emptyValues, text: '買い物' });
    });
    expect(result.current.dataUpdatedAt).not.toBeNull();
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      version: number;
      updatedAt?: string;
    };
    expect(saved.version).toBe(5);
    expect(saved.updatedAt).toBe(result.current.dataUpdatedAt);
  });

  it('v5 ファイルをインポートすると、ファイルの updatedAt が保持される', async () => {
    const { result } = renderHook(() => useTasks());
    const file = new File(
      [
        JSON.stringify({
          version: 5,
          updatedAt: '2026-11-20T08:30:00.000Z',
          tasks: [{ id: 'a', text: '取り込んだタスク', done: false }],
          lists: [{ id: 'inbox', name: 'デフォルト' }],
        }),
      ],
      'tasks.json',
      { type: 'application/json' },
    );
    await act(async () => {
      await result.current.importTasks(file);
    });
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.dataUpdatedAt).toBe('2026-11-20T08:30:00.000Z');
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as { updatedAt?: string };
    expect(saved.updatedAt).toBe('2026-11-20T08:30:00.000Z');
  });

  it('adoptData でデータと更新日時がそのまま置き換わり、保存内容にも反映される', () => {
    const { result } = renderHook(() => useTasks());
    act(() => {
      result.current.addTask({ ...emptyValues, text: '元のタスク' });
    });
    act(() => {
      result.current.adoptData({
        tasks: [{ id: 'r1', text: 'クラウドのタスク', done: true }],
        lists: [{ id: 'inbox', name: 'デフォルト' }],
        updatedAt: '2026-12-01T12:00:00.000Z',
      });
    });
    expect(result.current.tasks).toEqual([{ id: 'r1', text: 'クラウドのタスク', done: true }]);
    expect(result.current.dataUpdatedAt).toBe('2026-12-01T12:00:00.000Z');
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as { updatedAt?: string };
    expect(saved.updatedAt).toBe('2026-12-01T12:00:00.000Z');
  });

  it('adoptData で同じ配列参照でも、更新日時が変われば保存が走る', () => {
    const { result } = renderHook(() => useTasks());
    act(() => {
      result.current.addTask({ ...emptyValues, text: '元のタスク' });
    });
    const tasks = result.current.tasks;
    const lists = result.current.lists;
    act(() => {
      result.current.adoptData({
        tasks,
        lists,
        updatedAt: '2026-12-05T00:00:00.000Z',
      });
    });
    // 同じ配列参照でも、新しい配列として扱われて保存 effect が走ること
    expect(result.current.dataUpdatedAt).toBe('2026-12-05T00:00:00.000Z');
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as { updatedAt?: string };
    expect(saved.updatedAt).toBe('2026-12-05T00:00:00.000Z');
  });

  it('resetToGuest で空のゲスト状態に戻る', () => {
    const { result } = renderHook(() => useTasks());
    act(() => {
      result.current.addTask({ ...emptyValues, text: '消えるタスク' });
    });
    act(() => {
      result.current.deleteTask(result.current.tasks[0].id);
    });
    expect(result.current.undoSnapshot).not.toBeNull();
    act(() => {
      result.current.resetToGuest();
    });
    expect(result.current.tasks).toEqual([]);
    expect(result.current.lists).toEqual([{ id: 'inbox', name: 'デフォルト' }]);
    expect(result.current.activeListId).toBe('all');
    expect(result.current.undoSnapshot).toBeNull();
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as { tasks: unknown[] };
    expect(saved.tasks).toEqual([]);
  });
});
