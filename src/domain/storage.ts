import type {
  Priority,
  Repeat,
  StorageData,
  Subtask,
  Task,
  TaskList,
  TaskStorage,
  Theme,
} from './types';
import { DEFAULT_LIST_ID, defaultLists } from './types';

export const STORAGE_KEY = 'todo-app-tasks';
export const THEME_KEY = 'todo-app-theme';
export const ACTIVE_LIST_KEY = 'todo-app-active-list';

export const SCHEMA_VERSION = 5;

// 更新日時の検証。日時として解釈できる文字列ならそのまま、そうでなければ null（不明）
function parseUpdatedAt(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return Number.isNaN(Date.parse(value)) ? null : value;
}

function isRepeat(value: unknown): value is Repeat {
  return value === 'daily' || value === 'weekly' || value === 'monthly';
}

function isPriority(value: unknown): value is Priority {
  return value === 'high' || value === 'medium' || value === 'low';
}

function isSubtask(value: unknown): value is Subtask {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === 'string' && typeof v.text === 'string' && typeof v.done === 'boolean';
}

function isTask(value: unknown): value is Task {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== 'string' || typeof v.text !== 'string' || typeof v.done !== 'boolean') {
    return false;
  }
  if (v.due !== undefined && typeof v.due !== 'string') return false;
  if (v.priority !== undefined && !isPriority(v.priority)) return false;
  if (
    v.tags !== undefined &&
    (!Array.isArray(v.tags) || v.tags.some((t) => typeof t !== 'string'))
  ) {
    return false;
  }
  if (v.repeat !== undefined && !isRepeat(v.repeat)) return false;
  if (
    v.subtasks !== undefined &&
    (!Array.isArray(v.subtasks) || v.subtasks.some((s) => !isSubtask(s)))
  ) {
    return false;
  }
  if (v.listId !== undefined && typeof v.listId !== 'string') return false;
  if (v.pinned !== undefined && typeof v.pinned !== 'boolean') return false;
  return true;
}

function isList(value: unknown): value is TaskList {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === 'string' && typeof v.name === 'string' && v.name.trim() !== '';
}

export function loadTheme(): Theme {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(THEME_KEY);
  } catch {
    // localStorage にアクセスできない環境では OS 設定に従う
  }
  if (saved === 'dark' || saved === 'light') return saved;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// 保存データ・インポート共通のパース。形式が不正なら null を返す
export function parseStorageJson(raw: string): StorageData | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      // バージョン0（旧形式）: 配列をそのまま検証して取り込む。更新日時は不明
      return { tasks: (parsed as unknown[]).filter(isTask), lists: defaultLists(), updatedAt: null };
    }
    if (typeof parsed === 'object' && parsed !== null) {
      const data = parsed as Partial<TaskStorage>;
      if (Array.isArray(data.tasks)) {
        const tasks = (data.tasks as unknown[]).filter(isTask);
        if (data.version === SCHEMA_VERSION || data.version === 4) {
          const lists = Array.isArray(data.lists) ? (data.lists as unknown[]).filter(isList) : [];
          // デフォルトリストは常に選択肢に残す（インポートデータに含まれない場合に補う）
          const hasInbox = lists.some((l) => l.id === DEFAULT_LIST_ID);
          const validLists = hasInbox ? lists : [...defaultLists(), ...lists];
          // 存在しないリストを指すタスクはデフォルトリスト所属に直す
          const normalized = tasks.map((t) =>
            t.listId !== undefined && !validLists.some((l) => l.id === t.listId)
              ? { ...t, listId: undefined }
              : t,
          );
          // 更新日時は v5 でのみ記録される。v4 以前は不明（null）
          const updatedAt = data.version === SCHEMA_VERSION ? parseUpdatedAt(data.updatedAt) : null;
          return { tasks: normalized, lists: validLists, updatedAt };
        }
        // v1〜v3 → v5 の移行: リスト概念がなかったため全タスクをデフォルトリスト所属とする
        if (data.version === 1 || data.version === 2 || data.version === 3) {
          return { tasks, lists: defaultLists(), updatedAt: null };
        }
      }
    }
    // 未知の（未来の）バージョンは意味が保証できないため読み込まない
    return null;
  } catch {
    return null;
  }
}

export function parseTasksJson(raw: string): Task[] | null {
  const data = parseStorageJson(raw);
  return data === null ? null : data.tasks;
}

// 保存データの読み込み。読めない場合は安全に空で開始する
export function loadStorageData(): StorageData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { tasks: [], lists: defaultLists(), updatedAt: null };
    return parseStorageJson(raw) ?? { tasks: [], lists: defaultLists(), updatedAt: null };
  } catch {
    return { tasks: [], lists: defaultLists(), updatedAt: null };
  }
}

export function loadTasks(): Task[] {
  return loadStorageData().tasks;
}

export function serializeTasks(
  tasks: Task[],
  lists: TaskList[] = defaultLists(),
  updatedAt: string = new Date().toISOString(),
): string {
  const data: TaskStorage = { version: SCHEMA_VERSION, tasks, lists, updatedAt };
  return JSON.stringify(data, null, 2);
}

export function saveTasks(
  tasks: Task[],
  lists: TaskList[] = defaultLists(),
  updatedAt: string = new Date().toISOString(),
): void {
  const data: TaskStorage = { version: SCHEMA_VERSION, tasks, lists, updatedAt };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
