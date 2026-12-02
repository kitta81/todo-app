import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';

export interface Task {
  id: string;
  text: string;
  done: boolean;
}

export type Filter = 'all' | 'active' | 'done';

export const STORAGE_KEY = 'todo-app-tasks';

function isTask(value: unknown): value is Task {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === 'string' && typeof v.text === 'string' && typeof v.done === 'boolean';
}

export function loadTasks(): Task[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as unknown[]).filter(isTask);
  } catch {
    return [];
  }
}

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'すべて' },
  { key: 'active', label: '未完了' },
  { key: 'done', label: '完了済み' },
];

export default function App() {
  const [tasks, setTasks] = useState<Task[]>(loadTasks);
  const [filter, setFilter] = useState<Filter>('all');
  const [input, setInput] = useState<string>('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState<string>('');
  const inputRef = useRef<HTMLInputElement>(null);

  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // 保存に失敗してもアプリは動き続ける（容量超過など）
    }
  }, [tasks]);

  const addTask = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setTasks((prev) => [...prev, { id: crypto.randomUUID(), text, done: false }]);
    setInput('');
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
  };

  const saveEdit = (id: string) => {
    const text = editText.trim();
    if (text) {
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, text } : t)));
    }
    setEditingId(null);
  };

  const moveTask = (id: string, direction: -1 | 1) => {
    setTasks((prev) => {
      const visibleIds = prev.filter((t) => {
        if (filter === 'active') return !t.done;
        if (filter === 'done') return t.done;
        return true;
      }).map((t) => t.id);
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
      <form onSubmit={addTask}>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="やることを入力"
          aria-label="やること"
        />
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
