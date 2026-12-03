import { describe, it, expect } from 'vitest';
import {
  loadStorageData,
  parseStorageJson,
  parseTasksJson,
  serializeTasks,
  SCHEMA_VERSION,
  STORAGE_KEY,
} from './storage';
import type { Task } from './types';

describe('シリアライズとパース', () => {
  it('シリアライズとパースが往復する', () => {
    const tasks = [{ id: 'a', text: '往復タスク', done: false }];
    expect(parseTasksJson(serializeTasks(tasks))).toEqual(tasks);
    expect(parseTasksJson('{invalid')).toBeNull();
    expect(parseTasksJson('{"version": 99, "tasks": []}')).toBeNull();
  });

  it('期限の型が不正なタスクは除外され、オブジェクトでないJSONは null', () => {
    const raw = JSON.stringify({
      version: 3,
      tasks: [{ id: 'a', text: 'x', done: false, due: 123 }],
    });
    expect(parseTasksJson(raw)).toEqual([]);
    expect(parseTasksJson('"just a string"')).toBeNull();
    expect(parseTasksJson('{"version": 3}')).toBeNull();
  });
});

describe('サブタスクのスキーマ移行', () => {
  it('スキーマバージョンは5', () => {
    expect(SCHEMA_VERSION).toBe(5);
  });

  it('v2 のデータはそのまま読み込める', () => {
    const raw = JSON.stringify({
      version: 2,
      tasks: [{ id: 'a', text: '旧タスク', done: false, tags: ['x'] }],
    });
    expect(parseTasksJson(raw)).toEqual([{ id: 'a', text: '旧タスク', done: false, tags: ['x'] }]);
  });

  it('v3 のサブタスクは往復で保持される', () => {
    const tasks: Task[] = [
      {
        id: 'a',
        text: '親タスク',
        done: false,
        subtasks: [{ id: 's1', text: '子タスク', done: true }],
      },
    ];
    expect(parseTasksJson(serializeTasks(tasks))).toEqual(tasks);
  });

  it('サブタスクの形式が不正なタスクは除外される', () => {
    const raw = JSON.stringify({
      version: 3,
      tasks: [
        {
          id: 'a',
          text: '不正なタスク',
          done: false,
          subtasks: [{ id: 's1', text: '子', done: 'yes' }],
        },
      ],
    });
    expect(parseTasksJson(raw)).toEqual([]);
  });
});

describe('サブタスクの検証バリエーション', () => {
  it('サブタスクが配列でないタスクは除外される', () => {
    const raw = JSON.stringify({
      version: 3,
      tasks: [{ id: 'a', text: 'x', done: false, subtasks: 'abc' }],
    });
    expect(parseTasksJson(raw)).toEqual([]);
  });

  it('サブタスクの要素が不正なタスクは除外される', () => {
    const raw = JSON.stringify({
      version: 3,
      tasks: [
        { id: 'a', text: 'x', done: false, subtasks: [null] },
        { id: 'b', text: 'y', done: false, subtasks: [{ id: 1, text: 's', done: false }] },
      ],
    });
    expect(parseTasksJson(raw)).toEqual([]);
  });

  it('v0（配列）形式でもサブタスク付きタスクを読み込める', () => {
    const raw = JSON.stringify([
      {
        id: 'a',
        text: 'x',
        done: false,
        subtasks: [{ id: 's', text: 'sub', done: false }],
      },
    ]);
    const parsed = parseTasksJson(raw);
    expect(parsed).toHaveLength(1);
    expect(parsed?.[0].subtasks).toHaveLength(1);
  });
});

describe('複数リストのスキーマ移行', () => {
  it('v3 のデータはデフォルトリストで読み込まれる', () => {
    const raw = JSON.stringify({
      version: 3,
      tasks: [{ id: 'a', text: '旧タスク', done: false }],
    });
    const data = parseStorageJson(raw);
    expect(data?.lists).toEqual([{ id: 'inbox', name: 'デフォルト' }]);
    expect(data?.tasks).toHaveLength(1);
  });

  it('v4 ではリストと所属が往復で保持される', () => {
    const lists = [
      { id: 'inbox', name: 'デフォルト' },
      { id: 'w1', name: '仕事' },
    ];
    const tasks: Task[] = [{ id: 'a', text: '仕事タスク', done: false, listId: 'w1' }];
    const data = parseStorageJson(serializeTasks(tasks, lists));
    expect(data?.lists).toEqual(lists);
    expect(data?.tasks).toEqual(tasks);
  });

  it('存在しないリストを指すタスクはデフォルト所属に直される', () => {
    const raw = JSON.stringify({
      version: 4,
      lists: [{ id: 'inbox', name: 'デフォルト' }],
      tasks: [{ id: 'a', text: 'x', done: false, listId: 'ghost' }],
    });
    const data = parseStorageJson(raw);
    expect(data?.tasks[0].listId).toBeUndefined();
  });

  it('リストが空・不正な場合はデフォルトリストになる', () => {
    const raw = JSON.stringify({ version: 4, lists: [{ id: 1 }], tasks: [] });
    expect(parseStorageJson(raw)?.lists).toEqual([{ id: 'inbox', name: 'デフォルト' }]);
  });

  it('listId の型が不正なタスクは除外される', () => {
    const raw = JSON.stringify({
      version: 4,
      lists: [{ id: 'inbox', name: 'デフォルト' }],
      tasks: [{ id: 'a', text: 'x', done: false, listId: 42 }],
    });
    expect(parseStorageJson(raw)?.tasks).toEqual([]);
  });
});

describe('複数リストの読み込み補足', () => {
  it('v4データにデフォルトリストが含まれなければ補われる', () => {
    const raw = JSON.stringify({
      version: 4,
      lists: [{ id: 'w1', name: '仕事' }],
      tasks: [],
    });
    expect(parseStorageJson(raw)?.lists).toEqual([
      { id: 'inbox', name: 'デフォルト' },
      { id: 'w1', name: '仕事' },
    ]);
  });
});

describe('更新日時の記録（スキーマv5）', () => {
  it('v5 のデータは updatedAt が保持される', () => {
    const raw = JSON.stringify({
      version: 5,
      updatedAt: '2026-12-01T10:00:00.000Z',
      lists: [{ id: 'inbox', name: 'デフォルト' }],
      tasks: [{ id: 'a', text: 'x', done: false }],
    });
    const data = parseStorageJson(raw);
    expect(data?.updatedAt).toBe('2026-12-01T10:00:00.000Z');
    expect(data?.tasks).toHaveLength(1);
    expect(data?.lists).toEqual([{ id: 'inbox', name: 'デフォルト' }]);
  });

  it('v4 のデータは updatedAt が null（不明）で読み込まれ、タスクとリストは従来どおり取り込まれる', () => {
    const raw = JSON.stringify({
      version: 4,
      lists: [
        { id: 'inbox', name: 'デフォルト' },
        { id: 'w1', name: '仕事' },
      ],
      tasks: [{ id: 'a', text: 'x', done: false, listId: 'w1' }],
    });
    const data = parseStorageJson(raw);
    expect(data?.updatedAt).toBeNull();
    expect(data?.tasks).toHaveLength(1);
    expect(data?.lists).toHaveLength(2);
  });

  it('v5 で updatedAt が日時として解釈できない場合は null になるが、データは取り込まれる', () => {
    const raw = JSON.stringify({
      version: 5,
      updatedAt: 'not-a-date',
      tasks: [{ id: 'a', text: 'x', done: false }],
    });
    const data = parseStorageJson(raw);
    expect(data?.updatedAt).toBeNull();
    expect(data?.tasks).toHaveLength(1);
  });

  it('v5 で updatedAt が文字列でない場合は null になる', () => {
    const raw = JSON.stringify({ version: 5, updatedAt: 12345, tasks: [] });
    expect(parseStorageJson(raw)?.updatedAt).toBeNull();
  });

  it('v5 で updatedAt がない場合は null になる', () => {
    const raw = JSON.stringify({ version: 5, tasks: [] });
    expect(parseStorageJson(raw)?.updatedAt).toBeNull();
  });

  it('serializeTasks に渡した updatedAt が往復で保持される', () => {
    const tasks: Task[] = [{ id: 'a', text: 'x', done: false }];
    const data = parseStorageJson(serializeTasks(tasks, undefined, '2026-12-02T00:00:00.000Z'));
    expect(data?.updatedAt).toBe('2026-12-02T00:00:00.000Z');
    expect(data?.tasks).toEqual(tasks);
  });

  it('loadStorageData は保存済みの updatedAt を返す', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 5,
        updatedAt: '2026-12-01T00:00:00.000Z',
        tasks: [],
        lists: [{ id: 'inbox', name: 'デフォルト' }],
      }),
    );
    try {
      expect(loadStorageData().updatedAt).toBe('2026-12-01T00:00:00.000Z');
    } finally {
      localStorage.removeItem(STORAGE_KEY);
    }
  });

  it('保存データがない場合の updatedAt は null', () => {
    localStorage.removeItem(STORAGE_KEY);
    expect(loadStorageData().updatedAt).toBeNull();
  });
});
