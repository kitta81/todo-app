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

interface TaskListProps {
  tasks: Task[];
  sort: SortKey;
  today: string;
  activeListId: string;
  lists: TaskListData[];
  editingId: string | null;
  editText: string;
  onEditTextChange: (value: string) => void;
  editDue: string;
  onEditDueChange: (value: string) => void;
  editPriority: Priority | '';
  onEditPriorityChange: (value: Priority | '') => void;
  editTags: string;
  onEditTagsChange: (value: string) => void;
  editRepeat: Repeat | '';
  onEditRepeatChange: (value: Repeat | '') => void;
  onStartEdit: (task: Task) => void;
  onSaveEdit: (id: string) => void;
  onCancelEdit: () => void;
  onToggleTask: (id: string) => void;
  onTogglePin: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onMoveTask: (id: string, direction: -1 | 1) => void;
  dragId: string | null;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
  onDrop: (targetId: string) => void;
  expandedSubtasks: string[];
  onToggleSubtasks: (id: string) => void;
  subInputs: Record<string, string>;
  onSubInputChange: (taskId: string, value: string) => void;
  onAddSubtask: (taskId: string) => void;
  onToggleSubtask: (taskId: string, subId: string) => void;
  onDeleteSubtask: (taskId: string, subId: string) => void;
}

// タスク一覧。各行には編集フォームとサブタスク欄も含む
export function TaskList({
  tasks,
  sort,
  today,
  activeListId,
  lists,
  editingId,
  editText,
  onEditTextChange,
  editDue,
  onEditDueChange,
  editPriority,
  onEditPriorityChange,
  editTags,
  onEditTagsChange,
  editRepeat,
  onEditRepeatChange,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onToggleTask,
  onTogglePin,
  onDeleteTask,
  onMoveTask,
  dragId,
  onDragStart,
  onDragEnd,
  onDrop,
  expandedSubtasks,
  onToggleSubtasks,
  subInputs,
  onSubInputChange,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
}: TaskListProps) {
  return (
    <Stack component="ul" gap="xs" style={{ margin: '16px 0 0', padding: 0, listStyle: 'none' }}>
      {tasks.map((task) => (
        <Paper
          component="li"
          key={task.id}
          withBorder
          p="sm"
          radius="md"
          draggable={sort === 'manual'}
          onDragStart={() => onDragStart(task.id)}
          onDragEnd={onDragEnd}
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => onDrop(task.id)}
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
                      onSaveEdit(task.id);
                    }
                    if (e.key === 'Escape') onCancelEdit();
                  }}
                >
                  <TextInput
                    value={editText}
                    onChange={(e) => onEditTextChange(e.target.value)}
                    aria-label={`${task.text} の編集`}
                    autoFocus
                    size="md"
                  />
                  <Group gap="xs" wrap="wrap">
                    <TextInput
                      type="date"
                      value={editDue}
                      onChange={(e) => onEditDueChange(e.target.value)}
                      aria-label={`${task.text} の期限の編集`}
                      size="md"
                      style={{ flex: '1 1 45%' }}
                    />
                    <NativeSelect
                      value={editPriority}
                      onChange={(e) => onEditPriorityChange(e.target.value as Priority | '')}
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
                      onChange={(e) => onEditRepeatChange(e.target.value as Repeat | '')}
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
                      onChange={(e) => onEditTagsChange(e.target.value)}
                      aria-label={`${task.text} のタグの編集`}
                      placeholder="タグ（カンマ区切り）"
                      size="md"
                      style={{ flex: '1 1 45%' }}
                    />
                  </Group>
                  <Group gap="xs">
                    <Button type="button" size="sm" onClick={() => onSaveEdit(task.id)}>
                      保存
                    </Button>
                    <Button type="button" size="sm" variant="default" onClick={onCancelEdit}>
                      キャンセル
                    </Button>
                  </Group>
                </Stack>
              ) : (
                <>
                  <Text
                    onDoubleClick={() => onStartEdit(task)}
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
                        tasks.indexOf(task) === 0 ||
                        (!(task.pinned ?? false) &&
                          (tasks[tasks.indexOf(task) - 1]?.pinned ?? false))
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
                        tasks.indexOf(task) === tasks.length - 1 ||
                        ((task.pinned ?? false) &&
                          !(tasks[tasks.indexOf(task) + 1]?.pinned ?? false))
                      }
                      aria-label={`${task.text} を下へ`}
                    >
                      ↓
                    </ActionIcon>
                    <Button
                      type="button"
                      size="sm"
                      variant="default"
                      onClick={() => onStartEdit(task)}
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
                    onClick={() => onToggleSubtasks(task.id)}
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
                        onChange={(e) => onSubInputChange(task.id, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.nativeEvent.isComposing) return;
                          if (e.key === 'Enter') onAddSubtask(task.id);
                        }}
                        placeholder="サブタスクを入力"
                        aria-label={`${task.text} の新しいサブタスク`}
                        size="sm"
                        style={{ flex: 1, minWidth: 0 }}
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => onAddSubtask(task.id)}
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
