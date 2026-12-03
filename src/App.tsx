import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  Collapse,
  Container,
  Group,
  MantineProvider,
  Menu,
  NativeSelect,
  Paper,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';

const PRIORITY_COLORS: Record<Priority, string> = {
  high: 'red',
  medium: 'yellow',
  low: 'blue',
};

export type Priority = 'high' | 'medium' | 'low';

export type Repeat = 'daily' | 'weekly' | 'monthly';

export const REPEATS: { key: Repeat; label: string }[] = [
  { key: 'daily', label: '毎日' },
  { key: 'weekly', label: '毎週' },
  { key: 'monthly', label: '毎月' },
];

function isRepeat(value: unknown): value is Repeat {
  return value === 'daily' || value === 'weekly' || value === 'monthly';
}

// 繰り返しの次回期限を計算する（基準日がない場合は今日から）
export function nextDueDate(base: string | undefined, repeat: Repeat, today: string): string {
  const [y, m, d] = (base ?? today).split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (repeat === 'daily') date.setDate(date.getDate() + 1);
  if (repeat === 'weekly') date.setDate(date.getDate() + 7);
  if (repeat === 'monthly') date.setMonth(date.getMonth() + 1);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export interface Subtask {
  id: string;
  text: string;
  done: boolean;
}

export interface TaskList {
  id: string;
  name: string;
}

export const DEFAULT_LIST_ID = 'inbox';
export const DEFAULT_LIST_NAME = 'デフォルト';

export function defaultLists(): TaskList[] {
  return [{ id: DEFAULT_LIST_ID, name: DEFAULT_LIST_NAME }];
}

export interface Task {
  id: string;
  text: string;
  done: boolean;
  due?: string;
  priority?: Priority;
  tags?: string[];
  repeat?: Repeat;
  subtasks?: Subtask[];
  // 所属リスト。undefined はデフォルトリストを表す
  listId?: string;
  pinned?: boolean;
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

export type SortKey = 'manual' | 'due' | 'priority';

const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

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

export const SCHEMA_VERSION = 4;

export interface TaskStorage {
  version: number;
  tasks: Task[];
  lists?: TaskList[];
}

export interface StorageData {
  tasks: Task[];
  lists: TaskList[];
}

// 保存データ・インポート共通のパース。形式が不正なら null を返す
export function parseStorageJson(raw: string): StorageData | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      // バージョン0（旧形式）: 配列をそのまま検証して取り込む
      return { tasks: (parsed as unknown[]).filter(isTask), lists: defaultLists() };
    }
    if (typeof parsed === 'object' && parsed !== null) {
      const data = parsed as Partial<TaskStorage>;
      if (Array.isArray(data.tasks)) {
        const tasks = (data.tasks as unknown[]).filter(isTask);
        if (data.version === SCHEMA_VERSION) {
          const lists = Array.isArray(data.lists)
            ? (data.lists as unknown[]).filter(isList)
            : [];
          // デフォルトリストは常に選択肢に残す（インポートデータに含まれない場合に補う）
          const hasInbox = lists.some((l) => l.id === DEFAULT_LIST_ID);
          const validLists = hasInbox ? lists : [...defaultLists(), ...lists];
          // 存在しないリストを指すタスクはデフォルトリスト所属に直す
          const normalized = tasks.map((t) =>
            t.listId !== undefined && !validLists.some((l) => l.id === t.listId)
              ? { ...t, listId: undefined }
              : t,
          );
          return { tasks: normalized, lists: validLists };
        }
        // v1〜v3 → v4 の移行: リスト概念がなかったため全タスクをデフォルトリスト所属とする
        if (data.version === 1 || data.version === 2 || data.version === 3) {
          return { tasks, lists: defaultLists() };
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
    if (!raw) return { tasks: [], lists: defaultLists() };
    return parseStorageJson(raw) ?? { tasks: [], lists: defaultLists() };
  } catch {
    return { tasks: [], lists: defaultLists() };
  }
}

export function loadTasks(): Task[] {
  return loadStorageData().tasks;
}

export function serializeTasks(tasks: Task[], lists: TaskList[] = defaultLists()): string {
  const data: TaskStorage = { version: SCHEMA_VERSION, tasks, lists };
  return JSON.stringify(data, null, 2);
}

export function parseTags(input: string): string[] {
  return [
    ...new Set(
      input
        .split(/[,、，]/)
        .map((t) => t.trim())
        .filter((t) => t !== ''),
    ),
  ];
}

// 検索の一致判定。大文字小文字を区別しない部分一致で、本文・タグ・サブタスクを対象にする
export function matchesQuery(task: Task, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === '') return true;
  if (task.text.toLowerCase().includes(q)) return true;
  if ((task.tags ?? []).some((tag) => tag.toLowerCase().includes(q))) return true;
  return (task.subtasks ?? []).some((s) => s.text.toLowerCase().includes(q));
}

export interface TagCount {
  tag: string;
  count: number;
}

export interface TaskStats {
  total: number;
  done: number;
  active: number;
  completionRate: number;
  overdue: number;
  dueToday: number;
  dueTomorrow: number;
  byPriority: Record<Priority, number>;
  noPriority: number;
  byTag: TagCount[];
}

// 統計表示用の集計。優先度とタグは未完了タスクのみを対象にする
export function computeTaskStats(tasks: Task[], today: string, tomorrow: string): TaskStats {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  const activeTasks = tasks.filter((t) => !t.done);
  const byPriority: Record<Priority, number> = { high: 0, medium: 0, low: 0 };
  let noPriority = 0;
  let overdue = 0;
  let dueToday = 0;
  let dueTomorrow = 0;
  const tagCounts = new Map<string, number>();
  for (const t of activeTasks) {
    if (t.priority) byPriority[t.priority] += 1;
    else noPriority += 1;
    if (t.due !== undefined && t.due < today) overdue += 1;
    if (t.due === today) dueToday += 1;
    if (t.due === tomorrow) dueTomorrow += 1;
    for (const tag of t.tags ?? []) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }
  return {
    total,
    done,
    active: activeTasks.length,
    completionRate: total === 0 ? 0 : Math.round((done / total) * 100),
    overdue,
    dueToday,
    dueTomorrow,
    byPriority,
    noPriority,
    byTag: [...tagCounts.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || (a.tag < b.tag ? -1 : 1)),
  };
}

export function saveTasks(tasks: Task[], lists: TaskList[] = defaultLists()): void {
  const data: TaskStorage = { version: SCHEMA_VERSION, tasks, lists };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export const ACTIVE_LIST_KEY = 'todo-app-active-list';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'すべて' },
  { key: 'active', label: '未完了' },
  { key: 'done', label: '完了済み' },
];

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'manual', label: '登録順' },
  { key: 'due', label: '期限順' },
  { key: 'priority', label: '優先度順' },
];

export default function App() {
  const [storageData] = useState(loadStorageData);
  const [tasks, setTasks] = useState<Task[]>(storageData.tasks);
  const [lists, setLists] = useState<TaskList[]>(storageData.lists);
  const [activeListId, setActiveListId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_LIST_KEY);
      if (saved === 'all') return 'all';
      if (saved && storageData.lists.some((l) => l.id === saved)) return saved;
    } catch {
      // 保存済みリストが読めない場合は「すべてのリスト」で開始する
    }
    return 'all';
  });
  const [newListName, setNewListName] = useState<string>('');
  const [renaming, setRenaming] = useState(false);
  const [renameInput, setRenameInput] = useState<string>('');
  const [filter, setFilter] = useState<Filter>('all');
  const [todayOnly, setTodayOnly] = useState(false);
  const [query, setQuery] = useState<string>('');
  const [sort, setSort] = useState<SortKey>('manual');
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [input, setInput] = useState<string>('');
  const [due, setDue] = useState<string>('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [tagsInput, setTagsInput] = useState<string>('');
  const [repeat, setRepeat] = useState<Repeat | ''>('');
  const [tagFilter, setTagFilter] = useState<string>('');
  const [showStats, setShowStats] = useState(false);
  const [showAddDetails, setShowAddDetails] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [manageLists, setManageLists] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  // Undo 用のスナップショット。インポートも対象になるため、タスクとリストをセットで保持する。
  // action は Undo バーの文言（削除しました／インポートしました）の出し分けに使う
  const [undoSnapshot, setUndoSnapshot] = useState<{
    tasks: Task[];
    lists: TaskList[];
    action: 'delete' | 'import';
  } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [expandedSubtasks, setExpandedSubtasks] = useState<string[]>([]);
  const [subInputs, setSubInputs] = useState<Record<string, string>>({});

  const reorderByDrag = (targetId: string) => {
    if (sort !== 'manual') return;
    if (dragId === null || dragId === targetId) return;
    const dragged = tasks.find((t) => t.id === dragId);
    const target = tasks.find((t) => t.id === targetId);
    // ピン留めの境界を越える並び替えは表示に反映されないため行わない
    if (dragged && target && (dragged.pinned ?? false) !== (target.pinned ?? false)) {
      setDragId(null);
      return;
    }
    setUndoSnapshot(null);
    setTasks((prev) => {
      const from = prev.findIndex((t) => t.id === dragId);
      const to = prev.findIndex((t) => t.id === targetId);
      if (from < 0 || to < 0) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
    setDragId(null);
  };

  useEffect(() => {
    if (undoSnapshot === null) return;
    const timer = setTimeout(() => setUndoSnapshot(null), 5000);
    return () => clearTimeout(timer);
  }, [undoSnapshot]);

  const [importError, setImportError] = useState<string | null>(null);

  const exportTasks = () => {
    const blob = new Blob([serializeTasks(tasks, lists)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'todo-app-tasks.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importTasks = async (file: File | null) => {
    if (!file) return;
    const imported = parseStorageJson(await file.text());
    if (imported === null) {
      setImportError('ファイルの形式が正しくありません');
      return;
    }
    setImportError(null);
    setUndoSnapshot({ tasks, lists, action: 'import' });
    setTasks(imported.tasks);
    setLists(imported.lists);
    setActiveListId('all');
  };

  const undoDelete = () => {
    if (undoSnapshot === null) return;
    setTasks(undoSnapshot.tasks);
    setLists(undoSnapshot.lists);
    setUndoSnapshot(null);
  };
  const [editText, setEditText] = useState<string>('');
  const [editDue, setEditDue] = useState<string>('');
  const [editPriority, setEditPriority] = useState<Priority | ''>('');
  const [editTags, setEditTags] = useState<string>('');
  const [editRepeat, setEditRepeat] = useState<Repeat | ''>('');
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);

  // キーボードショートカット: 入力欄にフォーカスがある間は発火しない
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      if (
        target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      if (editingId !== null) return;
      if (renaming) return;
      if (e.key === 'n') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === '/') {
        e.preventDefault();
        // 検索欄は普段折り畳まれているため、開いてからフォーカスする
        setSearchOpen(true);
        searchRef.current?.focus();
      } else if (e.key === '?') {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [editingId, renaming]);

  // 検索欄が開いたらフォーカスを移す（アイコンから開いた場合もショートカットと同じ挙動にする）
  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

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
      saveTasks(tasks, lists);
    } catch {
      // 保存に失敗してもアプリは動き続ける（容量超過など）
    }
  }, [tasks, lists]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_LIST_KEY, activeListId);
    } catch {
      // 選択中リストの保存に失敗しても表示は切り替える
    }
  }, [activeListId]);

  const addTask = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setUndoSnapshot(null);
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
        ...(parseTags(tagsInput).length > 0 ? { tags: parseTags(tagsInput) } : {}),
        ...(repeat ? { repeat } : {}),
        ...(activeListId !== 'all' ? { listId: activeListId } : {}),
      },
    ]);
    setInput('');
    setDue('');
    setPriority('');
    setTagsInput('');
    setRepeat('');
    inputRef.current?.focus();
  };

  const toggleTask = (id: string) => {
    setUndoSnapshot(null);
    setTasks((prev) => {
      const target = prev.find((t) => t.id === id);
      const next = prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
      // 繰り返しタスクを完了したら、次回のタスクを自動で追加する
      if (target && !target.done && target.repeat) {
        next.push({
          ...target,
          id: crypto.randomUUID(),
          done: false,
          due: nextDueDate(target.due, target.repeat, todayString()),
          // 次回分のサブタスクは未完了にリセットし、IDも振り直して引き継ぐ
          ...(target.subtasks
            ? {
                subtasks: target.subtasks.map((s) => ({
                  ...s,
                  id: crypto.randomUUID(),
                  done: false,
                })),
              }
            : {}),
        });
      }
      return next;
    });
  };

  const deleteTask = (id: string) => {
    setUndoSnapshot({ tasks, lists, action: 'delete' });
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const togglePin = (id: string) => {
    setUndoSnapshot(null);
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t)));
  };

  const toggleSubtasksOpen = (id: string) => {
    setExpandedSubtasks((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const addSubtask = (taskId: string) => {
    const text = (subInputs[taskId] ?? '').trim();
    if (!text) return;
    setUndoSnapshot(null);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: [
                ...(t.subtasks ?? []),
                { id: crypto.randomUUID(), text, done: false },
              ],
            }
          : t,
      ),
    );
    setSubInputs((prev) => ({ ...prev, [taskId]: '' }));
  };

  const toggleSubtask = (taskId: string, subId: string) => {
    setUndoSnapshot(null);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: (t.subtasks ?? []).map((s) =>
                s.id === subId ? { ...s, done: !s.done } : s,
              ),
            }
          : t,
      ),
    );
  };

  const deleteSubtask = (taskId: string, subId: string) => {
    setUndoSnapshot(null);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, subtasks: (t.subtasks ?? []).filter((s) => s.id !== subId) }
          : t,
      ),
    );
  };

  const startEdit = (task: Task) => {
    setEditingId(task.id);
    setEditText(task.text);
    setEditDue(task.due ?? '');
    setEditPriority(task.priority ?? '');
    setEditTags((task.tags ?? []).join(', '));
    setEditRepeat(task.repeat ?? '');
  };

  const saveEdit = (id: string) => {
    setUndoSnapshot(null);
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
                ...(parseTags(editTags).length > 0
                  ? { tags: parseTags(editTags) }
                  : { tags: undefined }),
                ...(editRepeat ? { repeat: editRepeat } : { repeat: undefined }),
              }
            : t,
        ),
      );
    }
    setEditingId(null);
  };

  // 日付文字列はレンダリングごとに1回だけ計算する
  const today = todayString();
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = `${tomorrowDate.getFullYear()}-${String(tomorrowDate.getMonth() + 1).padStart(2, '0')}-${String(tomorrowDate.getDate()).padStart(2, '0')}`;

  const isOverdue = (task: Task): boolean =>
    task.due !== undefined && !task.done && task.due < today;

  const isDueToday = (task: Task): boolean =>
    task.due !== undefined && !task.done && task.due === today;

  const isDueTomorrow = (task: Task): boolean =>
    task.due !== undefined && !task.done && task.due === tomorrow;

  // 「今日のタスク」: 期限切れを含む、今日以前が期限の未完了タスク
  const isTodayTask = (task: Task): boolean =>
    !task.done && task.due !== undefined && task.due <= today;

  const moveTask = (id: string, direction: -1 | 1) => {
    setUndoSnapshot(null);
    setTasks((prev) => {
      const visibleIds = prev
        .filter(inActiveList)
        .filter((t) => !todayOnly || isTodayTask(t))
        .filter((t) => {
          if (filter === 'active') return !t.done;
          if (filter === 'done') return t.done;
          return true;
        })
        .filter((t) => matchesQuery(t, query))
        .filter((t) => tagFilter === '' || (t.tags ?? []).includes(tagFilter))
        .map((t) => t.id);
      const visibleIndex = visibleIds.indexOf(id);
      const neighborId = visibleIds[visibleIndex + direction];
      if (visibleIndex < 0 || neighborId === undefined) return prev;
      const current = prev.find((t) => t.id === id);
      const neighbor = prev.find((t) => t.id === neighborId);
      // ピン留めの境界を越える移動は表示に反映されないため行わない
      if (
        !current ||
        !neighbor ||
        (current.pinned ?? false) !== (neighbor.pinned ?? false)
      ) {
        return prev;
      }
      const index = prev.findIndex((t) => t.id === id);
      const target = prev.findIndex((t) => t.id === neighborId);
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const clearCompleted = () => {
    setUndoSnapshot({ tasks, lists, action: 'delete' });
    setTasks((prev) => prev.filter((t) => !t.done));
  };

  const addList = () => {
    const name = newListName.trim();
    if (!name) return;
    const id = crypto.randomUUID();
    setLists((prev) => [...prev, { id, name }]);
    setNewListName('');
    setRenaming(false);
    setActiveListId(id);
  };

  const startRenameList = () => {
    const current = lists.find((l) => l.id === activeListId);
    if (!current) return;
    setRenameInput(current.name);
    setRenaming(true);
    setManageLists(true);
  };

  const saveRenameList = () => {
    const name = renameInput.trim();
    if (name) {
      setLists((prev) => prev.map((l) => (l.id === activeListId ? { ...l, name } : l)));
    }
    setRenaming(false);
  };

  const deleteActiveList = () => {
    // デフォルトリストは削除できない（所属先のないタスクの受け皿のため）
    if (activeListId === 'all' || activeListId === DEFAULT_LIST_ID) return;
    setUndoSnapshot(null);
    setTasks((prev) =>
      prev.map((t) => (t.listId === activeListId ? { ...t, listId: undefined } : t)),
    );
    setLists((prev) => prev.filter((l) => l.id !== activeListId));
    setRenaming(false);
    setActiveListId('all');
  };

  const inActiveList = (t: Task): boolean =>
    activeListId === 'all' || (t.listId ?? DEFAULT_LIST_ID) === activeListId;

  const listCount = (id: string): number =>
    tasks.filter((t) => (t.listId ?? DEFAULT_LIST_ID) === id).length;

  const allTags = [...new Set(tasks.flatMap((t) => t.tags ?? []))];
  const remaining = tasks.filter((t) => !t.done).length;
  const overdueCount = tasks.filter(isOverdue).length;
  const dueTodayCount = tasks.filter(isDueToday).length;
  const dueTomorrowCount = tasks.filter(isDueTomorrow).length;
  const completedCount = tasks.length - remaining;
  // 統計はパネル表示中のみ計算する
  const stats = showStats ? computeTaskStats(tasks, today, tomorrow) : undefined;
  const visibleTasks = tasks
    .filter(inActiveList)
    .filter((t) => !todayOnly || isTodayTask(t))
    .filter((t) => {
      if (filter === 'active') return !t.done;
      if (filter === 'done') return t.done;
      return true;
    })
    .filter((t) => matchesQuery(t, query))
    .filter((t) => tagFilter === '' || (t.tags ?? []).includes(tagFilter))
    .sort((a, b) => {
      // ピン留めしたタスクは並び順によらず先頭側に表示する
      const pinDiff = Number(b.pinned ?? false) - Number(a.pinned ?? false);
      if (pinDiff !== 0) return pinDiff;
      if (sort === 'manual') return 0;
      if (sort === 'due') {
        if (a.due === undefined && b.due === undefined) return 0;
        if (a.due === undefined) return 1;
        if (b.due === undefined) return -1;
        return a.due < b.due ? -1 : a.due > b.due ? 1 : 0;
      }
      if (sort === 'priority') {
        const pa = a.priority === undefined ? 3 : PRIORITY_ORDER[a.priority];
        const pb = b.priority === undefined ? 3 : PRIORITY_ORDER[b.priority];
        return pa - pb;
      }
      return 0;
    });

  // 追加フォームの詳細項目に値が入っているか（折り畳み中でも分かるようにトグルへ表示する）
  const hasAddDetails = due !== '' || priority !== '' || repeat !== '' || tagsInput.trim() !== '';

  return (
    <MantineProvider forceColorScheme={theme}>
      <Container component="main" size="sm" py={{ base: 'md', sm: 'xl' }}>
        <Group justify="space-between" mb="lg">
          <Title order={1}>TODO</Title>
          <Group gap="xs">
            <ActionIcon
              variant="default"
              size="lg"
              onClick={() => setShowShortcuts((prev) => !prev)}
              aria-label="キーボードショートカットを表示"
              aria-expanded={showShortcuts}
            >
              ⌨️
            </ActionIcon>
            <ActionIcon
              variant="default"
              size="lg"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'ライトモードに切り替え' : 'ダークモードに切り替え'}
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </ActionIcon>
          </Group>
        </Group>
        {showShortcuts && (
          <Paper
            withBorder
            p="sm"
            radius="md"
            mb="md"
            role="region"
            aria-label="キーボードショートカット一覧"
          >
            <Stack gap={4}>
              <Text size="sm">
                <b>n</b>：新規タスクの入力欄へ移動
              </Text>
              <Text size="sm">
                <b>/</b>：検索欄へ移動
              </Text>
              <Text size="sm">
                <b>?</b>：この一覧を表示・非表示
              </Text>
              <Text size="sm" c="dimmed">
                入力欄にフォーカスがある間は発火しません
              </Text>
            </Stack>
          </Paper>
        )}
        <form onSubmit={addTask}>
          <Group align="flex-end" grow={false} wrap="wrap">
            <TextInput
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="やることを入力"
              aria-label="やること"
              size="md"
              style={{ flex: '1 1 160px' }}
            />
            <Button type="submit" w={{ base: '100%', sm: 'auto' }}>
              追加
            </Button>
          </Group>
          <Button
            type="button"
            variant="subtle"
            size="sm"
            mt="xs"
            onClick={() => setShowAddDetails((prev) => !prev)}
            aria-expanded={showAddDetails}
          >
            詳細設定 {showAddDetails ? '▴' : '▸'}
            {hasAddDetails && !showAddDetails ? '（入力あり）' : ''}
          </Button>
          <Collapse expanded={showAddDetails} transitionDuration={0}>
            <Group align="flex-end" grow={false} wrap="wrap" mt="xs">
              <TextInput
                type="date"
                value={due}
                onChange={(e) => setDue(e.target.value)}
                aria-label="期限"
                size="md"
                style={{ flex: '1 1 45%' }}
              />
              <NativeSelect
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority | '')}
                aria-label="優先度"
                size="md"
                style={{ flex: '1 1 45%' }}
                data={[
                  { value: '', label: '優先度なし' },
                  ...PRIORITIES.map((p) => ({ value: p.key, label: `優先度：${p.label}` })),
                ]}
              />
              <NativeSelect
                value={repeat}
                onChange={(e) => setRepeat(e.target.value as Repeat | '')}
                aria-label="繰り返し"
                size="md"
                style={{ flex: '1 1 45%' }}
                data={[
                  { value: '', label: '繰り返しなし' },
                  ...REPEATS.map((r) => ({ value: r.key, label: r.label })),
                ]}
              />
              <TextInput
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="タグ（カンマ区切り）"
                aria-label="タグ"
                size="md"
                style={{ flex: '1 1 45%' }}
              />
            </Group>
          </Collapse>
        </form>
        <Group role="group" aria-label="リスト切り替え" mt="md" gap="xs">
          <Button
            size="sm"
            variant={activeListId === 'all' ? 'filled' : 'default'}
            aria-pressed={activeListId === 'all'}
            onClick={() => {
              setActiveListId('all');
              setRenaming(false);
            }}
          >
            すべてのリスト（{tasks.length}）
          </Button>
          {lists.map((l) => (
            <Button
              key={l.id}
              size="sm"
              variant={activeListId === l.id ? 'filled' : 'default'}
              aria-pressed={activeListId === l.id}
              aria-label={`リスト：${l.name}`}
              onClick={() => {
                setActiveListId(l.id);
                setRenaming(false);
              }}
            >
              {l.name}（{listCount(l.id)}）
            </Button>
          ))}
          <Button
            size="sm"
            variant="subtle"
            onClick={() => setManageLists((prev) => !prev)}
            aria-expanded={manageLists}
          >
            リストを管理 {manageLists ? '▴' : '▸'}
          </Button>
        </Group>
        <Collapse expanded={manageLists} transitionDuration={0}>
          <Group mt="xs" gap="xs" align="flex-end">
            <TextInput
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === 'Enter') addList();
              }}
              placeholder="新しいリスト名"
              aria-label="新しいリスト名"
              size="sm"
              style={{ flex: '1 1 140px', minWidth: 0 }}
            />
            <Button size="sm" variant="default" onClick={addList}>
              リストを追加
            </Button>
            {activeListId !== 'all' && !renaming && (
              <Button size="sm" variant="default" onClick={startRenameList}>
                リスト名を変更
              </Button>
            )}
            {activeListId !== 'all' && activeListId !== DEFAULT_LIST_ID && !renaming && (
              <Button size="sm" variant="subtle" color="red" onClick={deleteActiveList}>
                リストを削除
              </Button>
            )}
          </Group>
          {renaming && (
            <Group mt="xs" gap="xs" align="flex-end">
              <TextInput
                value={renameInput}
                onChange={(e) => setRenameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === 'Enter') saveRenameList();
                  if (e.key === 'Escape') setRenaming(false);
                }}
                aria-label="リスト名の編集"
                size="sm"
                autoFocus
                style={{ flex: '1 1 140px', minWidth: 0 }}
              />
              <Button size="sm" onClick={saveRenameList}>
                保存
              </Button>
              <Button size="sm" variant="default" onClick={() => setRenaming(false)}>
                キャンセル
              </Button>
            </Group>
          )}
        </Collapse>
        <Text role="status" mt="md">
          残り {remaining} 件
        </Text>
        <Group role="group" aria-label="ツールバー" mt="sm" gap="xs" align="center">
          {FILTERS.map((f) => (
            <Button
              key={f.key}
              type="button"
              size="sm"
              variant={filter === f.key ? 'filled' : 'default'}
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant={todayOnly ? 'filled' : 'default'}
            aria-pressed={todayOnly}
            aria-label="今日のタスクのみ表示"
            onClick={() => setTodayOnly((prev) => !prev)}
          >
            今日のタスク
          </Button>
          <Button
            type="button"
            size="sm"
            variant="subtle"
            color="red"
            onClick={clearCompleted}
            disabled={completedCount === 0}
          >
            完了を消す
          </Button>
          <ActionIcon
            variant={searchOpen || query !== '' ? 'filled' : 'default'}
            size="lg"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label={searchOpen ? '検索を閉じる' : '検索を開く'}
            aria-expanded={searchOpen}
          >
            🔍
          </ActionIcon>
          {(allTags.length > 0 || tagFilter !== '') && (
            <NativeSelect
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              aria-label="タグで絞り込み"
              size="sm"
              data={[
                { value: '', label: 'タグ：すべて' },
                ...(tagFilter !== '' && !allTags.includes(tagFilter)
                  ? [...allTags, tagFilter]
                  : allTags
                ).map((tag) => ({ value: tag, label: `タグ：${tag}` })),
              ]}
            />
          )}
          <Menu position="bottom-end">
            <Menu.Target>
              <Button
                type="button"
                size="sm"
                variant="default"
                aria-label={`並び順：${SORTS.find((s) => s.key === sort)?.label ?? ''}`}
              >
                ⇅ {SORTS.find((s) => s.key === sort)?.label}
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              {SORTS.map((s) => (
                <Menu.Item
                  key={s.key}
                  onClick={() => setSort(s.key)}
                  rightSection={sort === s.key ? '✓' : undefined}
                >
                  {s.label}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
          <ActionIcon
            variant="default"
            size="lg"
            onClick={() => setShowStats((prev) => !prev)}
            aria-label="統計を表示"
            aria-expanded={showStats}
          >
            📊
          </ActionIcon>
          <Menu position="bottom-end">
            <Menu.Target>
              <ActionIcon variant="default" size="lg" aria-label="その他">
                ⋯
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item onClick={exportTasks}>エクスポート</Menu.Item>
              <Menu.Item onClick={() => fileInputRef.current?.click()}>インポート</Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
        {searchOpen && (
          <TextInput
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="キーワードで絞り込み"
            aria-label="検索"
            size="md"
            mt="xs"
            rightSection={
              query !== '' ? (
                <ActionIcon
                  variant="subtle"
                  size="sm"
                  aria-label="検索をクリア"
                  onClick={() => setQuery('')}
                >
                  ×
                </ActionIcon>
              ) : undefined
            }
          />
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          hidden
          aria-label="インポート"
          onChange={(e) => {
            void importTasks(e.target.files?.[0] ?? null);
            e.target.value = '';
          }}
        />
        {importError !== null && (
          <Text c="red" size="sm" role="alert" mt="xs">
            {importError}
          </Text>
        )}
        {showStats && stats && (
          <Paper withBorder p="sm" radius="md" mt="sm" role="region" aria-label="統計情報">
            <Stack gap={4}>
              <Text size="sm">
                合計 {stats.total} 件（完了 {stats.done} 件 ・ 未完了 {stats.active} 件）
              </Text>
              <Text size="sm">完了率 {stats.completionRate}%</Text>
              <Text size="sm">
                期限切れ {stats.overdue} 件 ・ 今日が期限 {stats.dueToday} 件 ・ 明日が期限{' '}
                {stats.dueTomorrow} 件
              </Text>
              <Text size="sm">
                未完了の優先度：高 {stats.byPriority.high} 件 ・ 中 {stats.byPriority.medium} 件
                ・ 低 {stats.byPriority.low} 件 ・ なし {stats.noPriority} 件
              </Text>
              {stats.byTag.length > 0 && (
                <Group gap="xs">
                  {stats.byTag.map(({ tag, count }) => (
                    <Badge key={tag} color="gray" variant="outline">
                      #{tag} {count} 件
                    </Badge>
                  ))}
                </Group>
              )}
            </Stack>
          </Paper>
        )}
        {(overdueCount > 0 || dueTodayCount > 0 || dueTomorrowCount > 0) && (
          <Group gap="xs" mt="xs">
            {overdueCount > 0 && (
              <Badge color="red" variant="filled">
                期限切れ {overdueCount} 件
              </Badge>
            )}
            {dueTodayCount > 0 && (
              <Badge color="orange" variant="filled">
                今日が期限 {dueTodayCount} 件
              </Badge>
            )}
            {dueTomorrowCount > 0 && (
              <Badge color="yellow" variant="filled">
                明日が期限 {dueTomorrowCount} 件
              </Badge>
            )}
          </Group>
        )}
        {undoSnapshot !== null && (
          <Paper withBorder p="xs" radius="md" mb="md" role="alert">
            <Group justify="space-between">
              <Text size="sm">
                {undoSnapshot.action === 'import' ? 'インポートしました' : '削除しました'}
              </Text>
              <Button size="sm" variant="light" onClick={undoDelete}>
                元に戻す
              </Button>
            </Group>
          </Paper>
        )}
        <Stack
          component="ul"
          gap="xs"
          style={{ margin: '16px 0 0', padding: 0, listStyle: 'none' }}
        >
          {visibleTasks.map((task) => (
            <Paper
              component="li"
              key={task.id}
              withBorder
              p="sm"
              radius="md"
              draggable={sort === 'manual'}
              onDragStart={() => setDragId(task.id)}
              onDragEnd={() => setDragId(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => reorderByDrag(task.id)}
              style={dragId === task.id ? { opacity: 0.5 } : undefined}
            >
              <Stack gap={6}>
                <Group gap="sm" wrap="wrap">
                  <Checkbox
                    checked={task.done}
                    onChange={() => toggleTask(task.id)}
                    aria-label={`${task.text} を完了にする`}
                  />
                  {editingId === task.id ? (
                    <Stack
                      gap="xs"
                      style={{ flex: 1, minWidth: 0 }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return;
                        if (e.key === 'Enter') {
                          if ((e.target as HTMLElement).tagName === 'BUTTON') return;
                          saveEdit(task.id);
                        }
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                    >
                      <TextInput
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        aria-label={`${task.text} の編集`}
                        autoFocus
                        size="md"
                      />
                      <Group gap="xs" wrap="wrap">
                        <TextInput
                          type="date"
                          value={editDue}
                          onChange={(e) => setEditDue(e.target.value)}
                          aria-label={`${task.text} の期限の編集`}
                          size="md"
                          style={{ flex: '1 1 45%' }}
                        />
                        <NativeSelect
                          value={editPriority}
                          onChange={(e) => setEditPriority(e.target.value as Priority | '')}
                          aria-label={`${task.text} の優先度の編集`}
                          size="md"
                          style={{ flex: '1 1 45%' }}
                          data={[
                            { value: '', label: '優先度なし' },
                            ...PRIORITIES.map((p) => ({
                              value: p.key,
                              label: `優先度：${p.label}`,
                            })),
                          ]}
                        />
                      </Group>
                      <Group gap="xs" wrap="wrap">
                        <NativeSelect
                          value={editRepeat}
                          onChange={(e) => setEditRepeat(e.target.value as Repeat | '')}
                          aria-label={`${task.text} の繰り返しの編集`}
                          size="md"
                          style={{ flex: '1 1 45%' }}
                          data={[
                            { value: '', label: '繰り返しなし' },
                            ...REPEATS.map((r) => ({ value: r.key, label: r.label })),
                          ]}
                        />
                        <TextInput
                          value={editTags}
                          onChange={(e) => setEditTags(e.target.value)}
                          aria-label={`${task.text} のタグの編集`}
                          placeholder="タグ（カンマ区切り）"
                          size="md"
                          style={{ flex: '1 1 45%' }}
                        />
                      </Group>
                      <Group gap="xs">
                        <Button type="button" size="sm" onClick={() => saveEdit(task.id)}>
                          保存
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          onClick={() => setEditingId(null)}
                        >
                          キャンセル
                        </Button>
                      </Group>
                    </Stack>
                  ) : (
                    <>
                      <Text
                        onDoubleClick={() => startEdit(task)}
                        td={task.done ? 'line-through' : undefined}
                        c={task.done ? 'dimmed' : undefined}
                        style={{ flex: '1 1 120px', minWidth: 0, overflowWrap: 'anywhere' }}
                      >
                        {task.text}
                      </Text>
                      <Group gap="xs" wrap="nowrap">
                        <ActionIcon
                          variant={task.pinned ? 'filled' : 'subtle'}
                          size="lg"
                          onClick={() => togglePin(task.id)}
                          aria-label={
                            task.pinned
                              ? `${task.text} のピン留めを外す`
                              : `${task.text} をピン留め`
                          }
                          aria-pressed={task.pinned ?? false}
                        >
                          📌
                        </ActionIcon>
                        <ActionIcon
                          variant="subtle"
                          size="lg"
                          onClick={() => moveTask(task.id, -1)}
                          disabled={
                            sort !== 'manual' ||
                            visibleTasks.indexOf(task) === 0 ||
                            (!(task.pinned ?? false) &&
                              (visibleTasks[visibleTasks.indexOf(task) - 1]?.pinned ?? false))
                          }
                          aria-label={`${task.text} を上へ`}
                        >
                          ↑
                        </ActionIcon>
                        <ActionIcon
                          variant="subtle"
                          size="lg"
                          onClick={() => moveTask(task.id, 1)}
                          disabled={
                            sort !== 'manual' ||
                            visibleTasks.indexOf(task) === visibleTasks.length - 1 ||
                            ((task.pinned ?? false) &&
                              !(visibleTasks[visibleTasks.indexOf(task) + 1]?.pinned ?? false))
                          }
                          aria-label={`${task.text} を下へ`}
                        >
                          ↓
                        </ActionIcon>
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          onClick={() => startEdit(task)}
                          aria-label={`${task.text} を編集`}
                        >
                          編集
                        </Button>
                        <ActionIcon
                          variant="subtle"
                          size="lg"
                          color="red"
                          onClick={() => deleteTask(task.id)}
                          aria-label={`${task.text} を削除`}
                        >
                          ×
                        </ActionIcon>
                      </Group>
                    </>
                  )}
                </Group>
                {editingId !== task.id &&
                  (task.due ||
                    task.priority ||
                    task.repeat ||
                    (task.tags ?? []).length > 0 ||
                    activeListId === 'all') && (
                    <Group gap="xs" style={{ marginLeft: 34 }}>
                      {/* marginLeft はチェックボックス（約24px）と間隔の分で、本文の開始位置に揃えるための値 */}
                      {activeListId === 'all' && (
                        <Badge color="grape" variant="light">
                          {lists.find((l) => l.id === (task.listId ?? DEFAULT_LIST_ID))?.name ??
                            DEFAULT_LIST_NAME}
                        </Badge>
                      )}
                      {task.due && (
                        <Text
                          size="sm"
                          c={isOverdue(task) ? 'red' : isDueToday(task) ? 'orange' : 'dimmed'}
                        >
                          期限：{task.due}
                          {isOverdue(task) ? '（期限切れ）' : isDueToday(task) ? '（今日）' : ''}
                        </Text>
                      )}
                      {task.priority && (
                        <Badge color={PRIORITY_COLORS[task.priority]} variant="light">
                          優先度：{PRIORITIES.find((p) => p.key === task.priority)?.label}
                        </Badge>
                      )}
                      {task.repeat && (
                        <Badge color="teal" variant="light">
                          繰り返し：{REPEATS.find((r) => r.key === task.repeat)?.label}
                        </Badge>
                      )}
                      {(task.tags ?? []).map((tag) => (
                        <Badge key={tag} color="gray" variant="outline">
                          #{tag}
                        </Badge>
                      ))}
                    </Group>
                  )}
                {editingId !== task.id && (
                  <Stack gap={6} style={{ marginLeft: 34 }}>
                    <Group gap="xs">
                      <Button
                        type="button"
                        size="xs"
                        variant="subtle"
                        onClick={() => toggleSubtasksOpen(task.id)}
                        aria-label={`${task.text} のサブタスク`}
                        aria-expanded={expandedSubtasks.includes(task.id)}
                      >
                        {(task.subtasks ?? []).length > 0
                          ? `サブタスク（${(task.subtasks ?? []).filter((s) => s.done).length}/${(task.subtasks ?? []).length}）`
                          : 'サブタスクを追加'}
                      </Button>
                    </Group>
                    {expandedSubtasks.includes(task.id) && (
                      <Stack gap={6}>
                        {(task.subtasks ?? []).map((sub) => (
                          <Group key={sub.id} gap="sm" wrap="nowrap">
                            <Checkbox
                              checked={sub.done}
                              onChange={() => toggleSubtask(task.id, sub.id)}
                              aria-label={`${sub.text} を完了にする`}
                            />
                            <Text
                              size="sm"
                              td={sub.done ? 'line-through' : undefined}
                              c={sub.done ? 'dimmed' : undefined}
                              style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}
                            >
                              {sub.text}
                            </Text>
                            <ActionIcon
                              variant="subtle"
                              size="md"
                              color="red"
                              onClick={() => deleteSubtask(task.id, sub.id)}
                              aria-label={`${sub.text} を削除`}
                            >
                              ×
                            </ActionIcon>
                          </Group>
                        ))}
                        <Group gap="xs" wrap="nowrap">
                          <TextInput
                            value={subInputs[task.id] ?? ''}
                            onChange={(e) =>
                              setSubInputs((prev) => ({ ...prev, [task.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.nativeEvent.isComposing) return;
                              if (e.key === 'Enter') addSubtask(task.id);
                            }}
                            placeholder="サブタスクを入力"
                            aria-label={`${task.text} の新しいサブタスク`}
                            size="sm"
                            style={{ flex: 1, minWidth: 0 }}
                          />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => addSubtask(task.id)}
                            aria-label={`${task.text} にサブタスクを追加`}
                          >
                            追加
                          </Button>
                        </Group>
                      </Stack>
                    )}
                  </Stack>
                )}
              </Stack>
            </Paper>
          ))}
        </Stack>
      </Container>
    </MantineProvider>
  );
}
