import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ActionIcon,
  Button,
  Container,
  Group,
  MantineProvider,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import type { Filter, Priority, Repeat, SortKey, Task, Theme } from './domain/types';
import {
  compareTasks,
  computeTaskStats,
  filterTasks,
  isDueToday,
  isDueTomorrow,
  isOverdue,
  todayString,
} from './domain/logic';
import { THEME_KEY, loadTheme } from './domain/storage';
import { useTasks } from './hooks/useTasks';
import { ListManager } from './components/ListManager';
import { StatsPanel } from './components/StatsPanel';
import { TaskForm } from './components/TaskForm';
import { TaskList } from './components/TaskList';
import { Toolbar } from './components/Toolbar';

export default function App() {
  const {
    tasks,
    lists,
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
    addList,
    renameList,
    deleteList,
    listCount,
  } = useTasks();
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
  const [dragId, setDragId] = useState<string | null>(null);
  const [expandedSubtasks, setExpandedSubtasks] = useState<string[]>([]);
  const [subInputs, setSubInputs] = useState<Record<string, string>>({});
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

  const handleAddTask = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (addTask({ text: input, due, priority, tagsInput, repeat })) {
      setInput('');
      setDue('');
      setPriority('');
      setTagsInput('');
      setRepeat('');
      inputRef.current?.focus();
    }
  };

  const toggleSubtasksOpen = (id: string) => {
    setExpandedSubtasks((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleAddSubtask = (taskId: string) => {
    if (addSubtask(taskId, subInputs[taskId] ?? '')) {
      setSubInputs((prev) => ({ ...prev, [taskId]: '' }));
    }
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
    updateTask(id, {
      text: editText,
      due: editDue,
      priority: editPriority,
      tagsInput: editTags,
      repeat: editRepeat,
    });
    setEditingId(null);
  };

  // 日付文字列はレンダリングごとに1回だけ計算する
  const today = todayString();
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = `${tomorrowDate.getFullYear()}-${String(tomorrowDate.getMonth() + 1).padStart(2, '0')}-${String(tomorrowDate.getDate()).padStart(2, '0')}`;

  const handleMoveTask = (id: string, direction: -1 | 1) => {
    moveTask(id, direction, { activeListId, todayOnly, filter, query, tagFilter, today });
  };

  const handleDrop = (targetId: string) => {
    reorderByDrag(dragId, targetId, sort);
    setDragId(null);
  };

  const handleSelectList = (id: string) => {
    setActiveListId(id);
    setRenaming(false);
  };

  const handleAddList = () => {
    if (addList(newListName) !== null) {
      setNewListName('');
      setRenaming(false);
    }
  };

  const startRenameList = () => {
    const current = lists.find((l) => l.id === activeListId);
    if (!current) return;
    setRenameInput(current.name);
    setRenaming(true);
    setManageLists(true);
  };

  const saveRenameList = () => {
    renameList(activeListId, renameInput);
    setRenaming(false);
  };

  const handleDeleteList = () => {
    if (deleteList(activeListId)) {
      setRenaming(false);
    }
  };

  const allTags = [...new Set(tasks.flatMap((t) => t.tags ?? []))];
  const remaining = tasks.filter((t) => !t.done).length;
  const overdueCount = tasks.filter((t) => isOverdue(t, today)).length;
  const dueTodayCount = tasks.filter((t) => isDueToday(t, today)).length;
  const dueTomorrowCount = tasks.filter((t) => isDueTomorrow(t, tomorrow)).length;
  const completedCount = tasks.length - remaining;
  // 統計はパネル表示中のみ計算する
  const stats = showStats ? computeTaskStats(tasks, today, tomorrow) : undefined;
  const visibleTasks = filterTasks(tasks, {
    activeListId,
    todayOnly,
    filter,
    query,
    tagFilter,
    today,
  }).sort((a, b) => compareTasks(a, b, sort));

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
        <TaskForm
          inputRef={inputRef}
          input={input}
          onInputChange={setInput}
          due={due}
          onDueChange={setDue}
          priority={priority}
          onPriorityChange={setPriority}
          repeat={repeat}
          onRepeatChange={setRepeat}
          tagsInput={tagsInput}
          onTagsInputChange={setTagsInput}
          showDetails={showAddDetails}
          onToggleDetails={() => setShowAddDetails((prev) => !prev)}
          hasDetails={hasAddDetails}
          onSubmit={handleAddTask}
        />
        <ListManager
          lists={lists}
          totalCount={tasks.length}
          activeListId={activeListId}
          onSelectList={handleSelectList}
          listCount={listCount}
          manageOpen={manageLists}
          onToggleManage={() => setManageLists((prev) => !prev)}
          newListName={newListName}
          onNewListNameChange={setNewListName}
          onAddList={handleAddList}
          renaming={renaming}
          renameInput={renameInput}
          onRenameInputChange={setRenameInput}
          onStartRename={startRenameList}
          onSaveRename={saveRenameList}
          onCancelRename={() => setRenaming(false)}
          onDeleteList={handleDeleteList}
        />
        <Toolbar
          remaining={remaining}
          filter={filter}
          onFilterChange={setFilter}
          todayOnly={todayOnly}
          onToggleTodayOnly={() => setTodayOnly((prev) => !prev)}
          onClearCompleted={clearCompleted}
          clearCompletedDisabled={completedCount === 0}
          searchOpen={searchOpen}
          onToggleSearch={() => setSearchOpen((prev) => !prev)}
          query={query}
          onQueryChange={setQuery}
          searchRef={searchRef}
          allTags={allTags}
          tagFilter={tagFilter}
          onTagFilterChange={setTagFilter}
          sort={sort}
          onSortChange={setSort}
          showStats={showStats}
          onToggleStats={() => setShowStats((prev) => !prev)}
          onExport={exportTasks}
          onImportClick={() => fileInputRef.current?.click()}
          fileInputRef={fileInputRef}
          onImportFile={importTasks}
          importError={importError}
        />
        <StatsPanel
          stats={stats}
          overdueCount={overdueCount}
          dueTodayCount={dueTodayCount}
          dueTomorrowCount={dueTomorrowCount}
        />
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
        <TaskList
          tasks={visibleTasks}
          sort={sort}
          today={today}
          activeListId={activeListId}
          lists={lists}
          editingId={editingId}
          editText={editText}
          onEditTextChange={setEditText}
          editDue={editDue}
          onEditDueChange={setEditDue}
          editPriority={editPriority}
          onEditPriorityChange={setEditPriority}
          editTags={editTags}
          onEditTagsChange={setEditTags}
          editRepeat={editRepeat}
          onEditRepeatChange={setEditRepeat}
          onStartEdit={startEdit}
          onSaveEdit={saveEdit}
          onCancelEdit={() => setEditingId(null)}
          onToggleTask={toggleTask}
          onTogglePin={togglePin}
          onDeleteTask={deleteTask}
          onMoveTask={handleMoveTask}
          dragId={dragId}
          onDragStart={setDragId}
          onDragEnd={() => setDragId(null)}
          onDrop={handleDrop}
          expandedSubtasks={expandedSubtasks}
          onToggleSubtasks={toggleSubtasksOpen}
          subInputs={subInputs}
          onSubInputChange={(taskId, value) =>
            setSubInputs((prev) => ({ ...prev, [taskId]: value }))
          }
          onAddSubtask={handleAddSubtask}
          onToggleSubtask={toggleSubtask}
          onDeleteSubtask={deleteSubtask}
        />
      </Container>
    </MantineProvider>
  );
}
