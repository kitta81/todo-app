import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';

export type Priority = 'high' | 'medium' | 'low';

export interface Task {
  id: string;
  text: string;
  done: boolean;
  due?: string;
  priority?: Priority;
}

export const PRIORITIES: { key: Priority; label: string }[] = [
  { key: 'high', label: '高' },
  { key: 'medium', label: '中' },
  { key: 'low', label: '低' },
];

function isPriority(value: unknown): value is Priority {
  return value === 'high' || value === 'medium' || value === 'low';
}

function todayString(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export type Filter = 'all' | 'active' | 'done';

export const STORAGE_KEY = 'todo-app-tasks';
export const THEME_KEY = 'todo-app-theme';

export type Theme = 'light' | 'dark';

function loadTheme(): Theme {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(THEME_KEY);
  } catch {
    // localStorage にアクセスできない環境では OS 設定に従う
  }
  if (saved === 'dark' || saved === 'light') return saved;
  if (typeof window.matchMedia !== 'function') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function isTask(value: unknown): value is Task {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== 'string' || typeof v.text !== 'string' || typeof v.done !== 'boolean') {
    return false;
  }
  if (v.due !== undefined && typeof v.due !== 'string') return false;
  if (v.priority !== undefined && !isPriority(v.priority)) return false;
  return true;
}

export const SCHEMA_VERSION = 1;

export interface TaskStorage {
  version: number;
  tasks: Task[];
}

// 保存データの読み込み。旧形式（配列そのまま）はバージョン0として移行し、
// 未知のバージョンや壊れたデータは安全に空で開始する
export function loadTasks(): Task[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      // バージョン0（旧形式）: 配列をそのまま検証して取り込む
      return (parsed as unknown[]).filter(isTask);
    }
    if (typeof parsed === 'object' && parsed !== null) {
      const data = parsed as Partial<TaskStorage>;
      // バージョンを上げるときは、ここに旧バージョンからの移行処理を追加すること。
      // 未知の（未来の）バージョンは意味が保証できないため読み込まない。
      if (data.version === SCHEMA_VERSION && Array.isArray(data.tasks)) {
        return (data.tasks as unknown[]).filter(isTask);
      }
    }
    return [];
  } catch {
    return [];
  }
}

export function saveTasks(tasks: Task[]): void {
  const data: TaskStorage = { version: SCHEMA_VERSION, tasks };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'すべて' },
  { key: 'active', label: '未完了' },
  { key: 'done', label: '完了済み' },
];

export default function App() {
  const [tasks, setTasks] = useState<Task[]>(loadTasks);
  const [filter, setFilter] = useState<Filter>('all');
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [input, setInput] = useState<string>('');
  const [due, setDue] = useState<string>('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState<string>('');
  const [editDue, setEditDue] = useState<string>('');
  const [editPriority, setEditPriority] = useState<Priority | ''>('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // テーマの保存に失敗しても表示は切り替える
    }
  }, [theme]);

  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    try {
      saveTasks(tasks);
    } catch {
      // 保存に失敗してもアプリは動き続ける（容量超過など）
    }
  }, [tasks]);

  const addTask = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setTasks((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        text,
        done: false,
        ...(due ? { due } : {}),
        ...(priority ? { priority } : {}),
      },
    ]);
    setInput('');
    setDue('');
    setPriority('');
    inputRef.current?.focus();
  };

  const toggleTask = (id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const startEdit = (task: Task) => {
    setEditingId(task.id);
    setEditText(task.text);
    setEditDue(task.due ?? '');
    setEditPriority(task.priority ?? '');
  };

  const saveEdit = (id: string) => {
    const text = editText.trim();
    if (text) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                text,
                ...(editDue ? { due: editDue } : { due: undefined }),
                ...(editPriority ? { priority: editPriority } : { priority: undefined }),
              }
            : t,
        ),
      );
    }
    setEditingId(null);
  };

  const isOverdue = (task: Task): boolean =>
    task.due !== undefined && !task.done && task.due < todayString();

  const moveTask = (id: string, direction: -1 | 1) => {
    setTasks((prev) => {
      const visibleIds = prev
        .filter((t) => {
          if (filter === 'active') return !t.done;
          if (filter === 'done') return t.done;
          return true;
        })
        .map((t) => t.id);
      const visibleIndex = visibleIds.indexOf(id);
      const neighborId = visibleIds[visibleIndex + direction];
      if (visibleIndex < 0 || neighborId === undefined) return prev;
      const index = prev.findIndex((t) => t.id === id);
      const target = prev.findIndex((t) => t.id === neighborId);
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const clearCompleted = () => {
    setTasks((prev) => prev.filter((t) => !t.done));
  };

  const remaining = tasks.filter((t) => !t.done).length;
  const completedCount = tasks.length - remaining;
  const visibleTasks = tasks.filter((t) => {
    if (filter === 'active') return !t.done;
    if (filter === 'done') return t.done;
    return true;
  });

  return (
    <main className="app">
      <h1>TODO</h1>
      <button
        type="button"
        className="theme-toggle"
        onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        aria-label={theme === 'dark' ? 'ライトモードに切り替え' : 'ダークモードに切り替え'}
      >
        {theme === 'dark' ? '☀️ ライト' : '🌙 ダーク'}
      </button>
      <form onSubmit={addTask}>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="やることを入力"
          aria-label="やること"
        />
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="期限" />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as Priority | '')}
          aria-label="優先度"
        >
          <option value="">優先度なし</option>
          {PRIORITIES.map((p) => (
            <option key={p.key} value={p.key}>
              優先度：{p.label}
            </option>
          ))}
        </select>
        <button type="submit">追加</button>
      </form>
      <p className="remaining" role="status">
        残り {remaining} 件
      </p>
      <div className="filters" role="group" aria-label="フィルタ">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            className={filter === f.key ? 'active' : ''}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
        <button type="button" onClick={clearCompleted} disabled={completedCount === 0}>
          完了を消す
        </button>
      </div>
      <ul>
        {visibleTasks.map((task) => (
          <li key={task.id} className={task.done ? 'done' : ''}>
            <input
              type="checkbox"
              checked={task.done}
              onChange={() => toggleTask(task.id)}
              aria-label={`${task.text} を完了にする`}
            />
            {editingId === task.id ? (
              <>
                <input
                  type="text"
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === 'Enter') saveEdit(task.id);
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  aria-label={`${task.text} の編集`}
                  autoFocus
                />
                <input
                  type="date"
                  value={editDue}
                  onChange={(e) => setEditDue(e.target.value)}
                  aria-label={`${task.text} の期限の編集`}
                />
                <select
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value as Priority | '')}
                  aria-label={`${task.text} の優先度の編集`}
                >
                  <option value="">優先度なし</option>
                  {PRIORITIES.map((p) => (
                    <option key={p.key} value={p.key}>
                      優先度：{p.label}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={() => saveEdit(task.id)}>
                  保存
                </button>
                <button type="button" onClick={() => setEditingId(null)}>
                  キャンセル
                </button>
              </>
            ) : (
              <>
                <span onDoubleClick={() => startEdit(task)}>{task.text}</span>
                {task.due && (
                  <span className={task.done ? 'meta' : isOverdue(task) ? 'meta overdue' : 'meta'}>
                    期限：{task.due}
                    {isOverdue(task) && !task.done ? '（期限切れ）' : ''}
                  </span>
                )}
                {task.priority && (
                  <span className={`meta priority-${task.priority}`}>
                    優先度：{PRIORITIES.find((p) => p.key === task.priority)?.label}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => moveTask(task.id, -1)}
                  disabled={visibleTasks.indexOf(task) === 0}
                  aria-label={`${task.text} を上へ`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => moveTask(task.id, 1)}
                  disabled={visibleTasks.indexOf(task) === visibleTasks.length - 1}
                  aria-label={`${task.text} を下へ`}
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(task)}
                  aria-label={`${task.text} を編集`}
                >
                  編集
                </button>
                <button
                  type="button"
                  className="del"
                  onClick={() => deleteTask(task.id)}
                  aria-label={`${task.text} を削除`}
                >
                  ×
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
