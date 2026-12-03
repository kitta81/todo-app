import { useEffect, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  Group,
  NativeSelect,
  Paper,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import type { Priority, Repeat, SortKey, Task, TaskList as TaskListData } from '../domain/types';
import {
  DEFAULT_LIST_ID,
  DEFAULT_LIST_NAME,
  PRIORITIES,
  PRIORITY_COLORS,
  REPEATS,
} from '../domain/types';
import { isDueToday, isOverdue } from '../domain/logic';
import type { EditTaskValues } from '../hooks/useTasks';

interface TaskListProps {
  tasks: Task[];
  sort: SortKey;
  today: string;
  activeListId: string;
  lists: TaskListData[];
  // 編集中かどうかを親へ通知する（キーボードショートカットの抑止に使う）
  onEditingChange: (editing: boolean) => void;
  onUpdateTask: (id: string, values: EditTaskValues) => void;
  onToggleTask: (id: string) => void;
  onTogglePin: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onMoveTask: (id: string, direction: -1 | 1) => void;
  onReorder: (draggedId: string, targetId: string) => void;
  // 追加できたら true を返す（入力欄のクリアは TaskList 側で行う）
  onAddSubtask: (taskId: string, text: string) => boolean;
  onToggleSubtask: (taskId: string, subId: string) => void;
  onDeleteSubtask: (taskId: string, subId: string) => void;
}

// タスク一覧。各行の編集フォーム・サブタスク欄・ドラッグ状態はこのコンポーネントの中で管理する
export function TaskList({
  tasks,
  sort,
  today,
  activeListId,
  lists,
  onEditingChange,
  onUpdateTask,
  onToggleTask,
  onTogglePin,
  onDeleteTask,
  onMoveTask,
  onReorder,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
}: TaskListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editDue, setEditDue] = useState('');
  const [editPriority, setEditPriority] = useState<Priority | ''>('');
  const [editTags, setEditTags] = useState('');
  const [editRepeat, setEditRepeat] = useState<Repeat | ''>('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [expandedSubtasks, setExpandedSubtasks] = useState<string[]>([]);
  const [subInputs, setSubInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    onEditingChange(editingId !== null);
  }, [editingId, onEditingChange]);

  const startEdit = (task: Task) => {
    setEditingId(task.id);
    setEditText(task.text);
    setEditDue(task.due ?? '');
    setEditPriority(task.priority ?? '');
    setEditTags((task.tags ?? []).join(', '));
    setEditRepeat(task.repeat ?? '');
  };

  const saveEdit = (id: string) => {
    onUpdateTask(id, {
      text: editText,
      due: editDue,
      priority: editPriority,
      tagsInput: editTags,
      repeat: editRepeat,
    });
    setEditingId(null);
  };

  const handleDrop = (targetId: string) => {
    if (dragId !== null) onReorder(dragId, targetId);
    setDragId(null);
  };

  const toggleSubtasksOpen = (id: string) => {
    setExpandedSubtasks((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleAddSubtask = (taskId: string) => {
    if (onAddSubtask(taskId, subInputs[taskId] ?? '')) {
      setSubInputs((prev) => ({ ...prev, [taskId]: '' }));
    }
  };

  return (
    <Stack component="ul" gap="xs" style={{ margin: '16px 0 0', padding: 0, listStyle: 'none' }}>
      {tasks.map((task, index) => (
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
          onDrop={() => handleDrop(task.id)}
          style={dragId === task.id ? { opacity: 0.5 } : undefined}
        >
          <Stack gap={6}>
            <Group gap="sm" wrap="wrap">
              <Checkbox
                checked={task.done}
                onChange={() => onToggleTask(task.id)}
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
                      onClick={() => onTogglePin(task.id)}
                      aria-label={
                        task.pinned ? `${task.text} のピン留めを外す` : `${task.text} をピン留め`
                      }
                      aria-pressed={task.pinned ?? false}
                    >
                      📌
                    </ActionIcon>
                    <ActionIcon
                      variant="subtle"
                      size="lg"
                      onClick={() => onMoveTask(task.id, -1)}
                      disabled={
                        sort !== 'manual' ||
                        index === 0 ||
                        (!(task.pinned ?? false) && (tasks[index - 1]?.pinned ?? false))
                      }
                      aria-label={`${task.text} を上へ`}
                    >
                      ↑
                    </ActionIcon>
                    <ActionIcon
                      variant="subtle"
                      size="lg"
                      onClick={() => onMoveTask(task.id, 1)}
                      disabled={
                        sort !== 'manual' ||
                        index === tasks.length - 1 ||
                        ((task.pinned ?? false) && !(tasks[index + 1]?.pinned ?? false))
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
                      onClick={() => onDeleteTask(task.id)}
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
                      c={
                        isOverdue(task, today)
                          ? 'red'
                          : isDueToday(task, today)
                            ? 'orange'
                            : 'dimmed'
                      }
                    >
                      期限：{task.due}
                      {isOverdue(task, today)
                        ? '（期限切れ）'
                        : isDueToday(task, today)
                          ? '（今日）'
                          : ''}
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
                          onChange={() => onToggleSubtask(task.id, sub.id)}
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
                          onClick={() => onDeleteSubtask(task.id, sub.id)}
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
                          if (e.key === 'Enter') handleAddSubtask(task.id);
                        }}
                        placeholder="サブタスクを入力"
                        aria-label={`${task.text} の新しいサブタスク`}
                        size="sm"
                        style={{ flex: 1, minWidth: 0 }}
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleAddSubtask(task.id)}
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
  );
}
