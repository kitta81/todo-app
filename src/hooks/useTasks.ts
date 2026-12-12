import { useEffect, useRef, useState } from 'react';
import type { Priority, Repeat, SortKey, StorageData, Task, TaskList } from '../domain/types';
import { DEFAULT_LIST_ID, defaultLists } from '../domain/types';
import { filterTasks, nextDueDate, parseTags, todayString } from '../domain/logic';
import type { TaskFilterCriteria } from '../domain/logic';
import {
  ACTIVE_LIST_KEY,
  loadStorageData,
  parseStorageJson,
  saveTasks,
  serializeTasks,
} from '../domain/storage';

export interface UndoSnapshot {
  tasks: Task[];
  lists: TaskList[];
  action: 'delete' | 'import';
}

export interface NewTaskValues {
  text: string;
  due: string;
  priority: Priority | '';
  tagsInput: string;
  repeat: Repeat | '';
}

export interface EditTaskValues {
  text: string;
  due: string;
  priority: Priority | '';
  tagsInput: string;
  repeat: Repeat | '';
}

// タスクとリストの状態管理。読み込み・保存（localStorage）・Undo もここに閉じる
export function useTasks() {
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
  // Undo 用のスナップショット。インポートも対象になるため、タスクとリストをセットで保持する。
  // action は Undo バーの文言（削除しました／インポートしました）の出し分けに使う
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  // データ全体の最終更新日時。クラウド同期の競合解決（last-write-wins）に使う
  const [dataUpdatedAt, setDataUpdatedAt] = useState<string | null>(storageData.updatedAt);

  useEffect(() => {
    if (undoSnapshot === null) return;
    const timer = setTimeout(() => setUndoSnapshot(null), 5000);
    return () => clearTimeout(timer);
  }, [undoSnapshot]);

  const isFirstRender = useRef(true);
  // インポート等で「保存時に使う更新日時」が指定された場合に保持する。次の保存で優先して使う
  const pendingUpdatedAt = useRef<string | null>(null);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const updatedAt = pendingUpdatedAt.current ?? new Date().toISOString();
    pendingUpdatedAt.current = null;
    try {
      saveTasks(tasks, lists, updatedAt);
      // 保存した日時と state を一致させる（外部システムである localStorage の鏡像として保持する）
      setDataUpdatedAt(updatedAt);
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

  // 追加できたら true を返す（呼び出し側でフォームをクリアするため）
  const addTask = (values: NewTaskValues): boolean => {
    setUndoSnapshot(null);
    const text = values.text.trim();
    if (!text) return false;
    setTasks((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        text,
        done: false,
        ...(values.due ? { due: values.due } : {}),
        ...(values.priority ? { priority: values.priority } : {}),
        ...(parseTags(values.tagsInput).length > 0 ? { tags: parseTags(values.tagsInput) } : {}),
        ...(values.repeat ? { repeat: values.repeat } : {}),
        ...(activeListId !== 'all' ? { listId: activeListId } : {}),
      },
    ]);
    return true;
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

  const updateTask = (id: string, values: EditTaskValues) => {
    setUndoSnapshot(null);
    const text = values.text.trim();
    if (!text) return;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              text,
              ...(values.due ? { due: values.due } : { due: undefined }),
              ...(values.priority ? { priority: values.priority } : { priority: undefined }),
              ...(parseTags(values.tagsInput).length > 0
                ? { tags: parseTags(values.tagsInput) }
                : { tags: undefined }),
              ...(values.repeat ? { repeat: values.repeat } : { repeat: undefined }),
            }
          : t,
      ),
    );
  };

  // 追加できたら true を返す（呼び出し側で入力欄をクリアするため）
  const addSubtask = (taskId: string, rawText: string): boolean => {
    const text = rawText.trim();
    if (!text) return false;
    setUndoSnapshot(null);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: [...(t.subtasks ?? []), { id: crypto.randomUUID(), text, done: false }],
            }
          : t,
      ),
    );
    return true;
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
        t.id === taskId ? { ...t, subtasks: (t.subtasks ?? []).filter((s) => s.id !== subId) } : t,
      ),
    );
  };

  const moveTask = (id: string, direction: -1 | 1, criteria: TaskFilterCriteria) => {
    setUndoSnapshot(null);
    setTasks((prev) => {
      const visibleIds = filterTasks(prev, criteria).map((t) => t.id);
      const visibleIndex = visibleIds.indexOf(id);
      const neighborId = visibleIds[visibleIndex + direction];
      if (visibleIndex < 0 || neighborId === undefined) return prev;
      const current = prev.find((t) => t.id === id);
      const neighbor = prev.find((t) => t.id === neighborId);
      // ピン留めの境界を越える移動は表示に反映されないため行わない
      if (!current || !neighbor || (current.pinned ?? false) !== (neighbor.pinned ?? false)) {
        return prev;
      }
      const index = prev.findIndex((t) => t.id === id);
      const target = prev.findIndex((t) => t.id === neighborId);
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  // ドラッグ＆ドロップの並び替え。ドラッグ中 ID の管理は呼び出し側で行う
  const reorderByDrag = (dragId: string | null, targetId: string, sort: SortKey) => {
    if (sort !== 'manual') return;
    if (dragId === null || dragId === targetId) return;
    const dragged = tasks.find((t) => t.id === dragId);
    const target = tasks.find((t) => t.id === targetId);
    // ピン留めの境界を越える並び替えは表示に反映されないため行わない
    if (dragged && target && (dragged.pinned ?? false) !== (target.pinned ?? false)) {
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
  };

  const clearCompleted = () => {
    setUndoSnapshot({ tasks, lists, action: 'delete' });
    setTasks((prev) => prev.filter((t) => !t.done));
  };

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
    try {
      const imported = parseStorageJson(await file.text());
      if (imported === null) {
        setImportError('ファイルの形式が正しくありません');
        return;
      }
      setImportError(null);
      setUndoSnapshot({ tasks, lists, action: 'import' });
      // インポート元の更新日時を引き継ぐ（v5 ファイルの場合）。なければ次の保存で現在時刻が付く
      pendingUpdatedAt.current = imported.updatedAt;
      setTasks(imported.tasks);
      setLists(imported.lists);
      setActiveListId('all');
    } catch {
      // ファイルの読み込み自体に失敗した場合も、形式エラーとして扱う
      setImportError('ファイルの形式が正しくありません');
    }
  };

  const undoDelete = () => {
    if (undoSnapshot === null) return;
    setTasks(undoSnapshot.tasks);
    setLists(undoSnapshot.lists);
    setUndoSnapshot(null);
  };

  // クラウドから取得したデータでローカルを置き換える（同期の取り込み）。
  // 更新日時もそのまま引き継ぎ、保存内容にも反映させる。
  // 配列はコピーして渡す（同じ参照だと React が変更なしと判断し、保存 effect が走らないため）
  const adoptData = (data: StorageData) => {
    setUndoSnapshot(null);
    pendingUpdatedAt.current = data.updatedAt;
    setTasks([...data.tasks]);
    setLists([...data.lists]);
    setActiveListId((prev) =>
      prev === 'all' || data.lists.some((l) => l.id === prev) ? prev : 'all',
    );
  };

  // ログアウト時にゲスト状態（空）へ戻す。端末に前ユーザーのデータを残さないため
  const resetToGuest = () => {
    setUndoSnapshot(null);
    setImportError(null);
    pendingUpdatedAt.current = null;
    setTasks([]);
    setLists(defaultLists());
    setActiveListId('all');
  };

  // 追加できたら新しいリストの ID を返す（呼び出し側でフォームをクリアするため）
  const addList = (name: string): string | null => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const id = crypto.randomUUID();
    setLists((prev) => [...prev, { id, name: trimmed }]);
    setActiveListId(id);
    return id;
  };

  const renameList = (id: string, name: string) => {
    const trimmed = name.trim();
    if (trimmed) {
      setLists((prev) => prev.map((l) => (l.id === id ? { ...l, name: trimmed } : l)));
    }
  };

  // 削除できたら true を返す
  const deleteList = (id: string): boolean => {
    // デフォルトリストは削除できない（所属先のないタスクの受け皿のため）
    if (id === 'all' || id === DEFAULT_LIST_ID) return false;
    setUndoSnapshot(null);
    setTasks((prev) => prev.map((t) => (t.listId === id ? { ...t, listId: undefined } : t)));
    setLists((prev) => prev.filter((l) => l.id !== id));
    setActiveListId('all');
    return true;
  };

  const listCount = (id: string): number =>
    tasks.filter((t) => (t.listId ?? DEFAULT_LIST_ID) === id).length;

  return {
    tasks,
    lists,
    dataUpdatedAt,
    activeListId,
    setActiveListId,
    undoSnapshot,
    importError,
    addTask,
    toggleTask,
    deleteTask,
    togglePin,
    updateTask,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    moveTask,
    reorderByDrag,
    clearCompleted,
    exportTasks,
    importTasks,
    undoDelete,
    adoptData,
    resetToGuest,
    addList,
    renameList,
    deleteList,
    listCount,
  };
}
