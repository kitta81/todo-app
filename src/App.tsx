import { useEffect, useRef, useState } from 'react';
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
import type { Theme } from './domain/types';
import {
  compareTasks,
  computeTaskStats,
  filterTasks,
  endOfWeekString,
  isDueToday,
  isDueThisWeek,
  isDueTomorrow,
  isOverdue,
  todayString,
} from './domain/logic';
import { THEME_KEY, loadTheme } from './domain/storage';
import type { SupabaseClientLike } from './lib/supabase';
import { loadSupabaseClient } from './lib/supabase';
import { useAuth } from './hooks/useAuth';
import { useCloudSync } from './hooks/useCloudSync';
import { useTasks } from './hooks/useTasks';
import { useViewSettings } from './hooks/useViewSettings';
import { AuthButton } from './components/AuthButton';
import { ListManager } from './components/ListManager';
import { SyncConflictDialog } from './components/SyncConflictDialog';
import { StatsPanel } from './components/StatsPanel';
import { TaskForm } from './components/TaskForm';
import { TaskList } from './components/TaskList';
import { Toolbar } from './components/Toolbar';

export default function App() {
  const {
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
  } = useTasks();
  const view = useViewSettings();
  const auth = useAuth();
  // 同期用クライアントは、ログイン機能が有効な場合だけ読み込む（supabase-js は動的 import）
  const [syncClient, setSyncClient] = useState<SupabaseClientLike | null>(null);
  useEffect(() => {
    if (!auth.configured) return;
    let cancelled = false;
    void loadSupabaseClient().then((client) => {
      if (!cancelled) setSyncClient(client);
    });
    return () => {
      cancelled = true;
    };
  }, [auth.configured]);
  const sync = useCloudSync({
    user: auth.user,
    client: syncClient,
    data: { tasks, lists, updatedAt: dataUpdatedAt },
    onAdoptRemote: adoptData,
  });
  // ログアウト時はアカウントのデータを端末に残さず、ゲスト状態に戻す
  const handleSignOut = async () => {
    await auth.signOut();
    resetToGuest();
  };
  const { filter, todayOnly, query, tagFilter, sort, searchOpen, setSearchOpen, showStats } =
    view;
  // App に残す画面側の状態は、全体にまたがるもの（テーマ、ショートカット一覧の開閉）と、
  // キーボードショートカットの抑止に使うフラグだけ。フラグは子コンポーネントから通知を受ける
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [taskEditing, setTaskEditing] = useState(false);
  const [listRenaming, setListRenaming] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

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
      if (taskEditing) return;
      if (listRenaming) return;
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
  }, [taskEditing, listRenaming, setSearchOpen]);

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

  // 日付文字列はレンダリングごとに1回だけ計算する
  const today = todayString();
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = `${tomorrowDate.getFullYear()}-${String(tomorrowDate.getMonth() + 1).padStart(2, '0')}-${String(tomorrowDate.getDate()).padStart(2, '0')}`;

  const handleMoveTask = (id: string, direction: -1 | 1) => {
    moveTask(id, direction, { activeListId, todayOnly, filter, query, tagFilter, today });
  };

  const handleReorder = (draggedId: string, targetId: string) => {
    reorderByDrag(draggedId, targetId, sort);
  };

  const allTags = [...new Set(tasks.flatMap((t) => t.tags ?? []))];
  const remaining = tasks.filter((t) => !t.done).length;
  const overdueCount = tasks.filter((t) => isOverdue(t, today)).length;
  const dueTodayCount = tasks.filter((t) => isDueToday(t, today)).length;
  const dueTomorrowCount = tasks.filter((t) => isDueTomorrow(t, tomorrow)).length;
  const endOfWeek = endOfWeekString(today);
  const dueThisWeekCount = tasks.filter((t) => isDueThisWeek(t, today, endOfWeek)).length;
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

  return (
    <MantineProvider forceColorScheme={theme}>
      <Container component="main" size="sm" py={{ base: 'md', sm: 'xl' }}>
        <Group justify="space-between" mb="lg">
          <Title order={1}>TODO</Title>
          <Group gap="xs">
            {auth.configured && (
              <AuthButton
                user={auth.user}
                loading={auth.loading}
                onSignIn={() => void auth.signIn()}
                onSignOut={() => void handleSignOut()}
              />
            )}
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
        <TaskForm inputRef={inputRef} onAddTask={addTask} />
        <SyncConflictDialog opened={sync.conflict !== null} onResolve={sync.resolveConflict} />
        <ListManager
          lists={lists}
          totalCount={tasks.length}
          activeListId={activeListId}
          onSelectList={setActiveListId}
          listCount={listCount}
          onAddList={addList}
          onRenameList={renameList}
          onDeleteList={deleteList}
          onRenamingChange={setListRenaming}
        />
        <Toolbar
          remaining={remaining}
          view={view}
          onClearCompleted={clearCompleted}
          clearCompletedDisabled={completedCount === 0}
          searchRef={searchRef}
          allTags={allTags}
          onExport={exportTasks}
          onImportFile={importTasks}
          importError={importError}
        />
        <StatsPanel
          stats={stats}
          overdueCount={overdueCount}
          dueTodayCount={dueTodayCount}
          dueTomorrowCount={dueTomorrowCount}
          dueThisWeekCount={dueThisWeekCount}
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
          onEditingChange={setTaskEditing}
          onUpdateTask={updateTask}
          onToggleTask={toggleTask}
          onTogglePin={togglePin}
          onDeleteTask={deleteTask}
          onMoveTask={handleMoveTask}
          onReorder={handleReorder}
          onAddSubtask={addSubtask}
          onToggleSubtask={toggleSubtask}
          onDeleteSubtask={deleteSubtask}
        />
      </Container>
    </MantineProvider>
  );
}
