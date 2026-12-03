import { Button, Collapse, Group, TextInput } from '@mantine/core';
import type { TaskList } from '../domain/types';
import { DEFAULT_LIST_ID } from '../domain/types';

interface ListManagerProps {
  lists: TaskList[];
  totalCount: number;
  activeListId: string;
  onSelectList: (id: string) => void;
  listCount: (id: string) => number;
  manageOpen: boolean;
  onToggleManage: () => void;
  newListName: string;
  onNewListNameChange: (value: string) => void;
  onAddList: () => void;
  renaming: boolean;
  renameInput: string;
  onRenameInputChange: (value: string) => void;
  onStartRename: () => void;
  onSaveRename: () => void;
  onCancelRename: () => void;
  onDeleteList: () => void;
}

// リスト切り替えボタン群と、折り畳みのリスト管理（追加・名前変更・削除）
export function ListManager({
  lists,
  totalCount,
  activeListId,
  onSelectList,
  listCount,
  manageOpen,
  onToggleManage,
  newListName,
  onNewListNameChange,
  onAddList,
  renaming,
  renameInput,
  onRenameInputChange,
  onStartRename,
  onSaveRename,
  onCancelRename,
  onDeleteList,
}: ListManagerProps) {
  return (
    <>
      <Group role="group" aria-label="リスト切り替え" mt="md" gap="xs">
        <Button
          size="sm"
          variant={activeListId === 'all' ? 'filled' : 'default'}
          aria-pressed={activeListId === 'all'}
          onClick={() => onSelectList('all')}
        >
          すべてのリスト（{totalCount}）
        </Button>
        {lists.map((l) => (
          <Button
            key={l.id}
            size="sm"
            variant={activeListId === l.id ? 'filled' : 'default'}
            aria-pressed={activeListId === l.id}
            aria-label={`リスト：${l.name}`}
            onClick={() => onSelectList(l.id)}
          >
            {l.name}（{listCount(l.id)}）
          </Button>
        ))}
        <Button size="sm" variant="subtle" onClick={onToggleManage} aria-expanded={manageOpen}>
          リストを管理 {manageOpen ? '▴' : '▸'}
        </Button>
      </Group>
      <Collapse expanded={manageOpen} transitionDuration={0}>
        <Group mt="xs" gap="xs" align="flex-end">
          <TextInput
            value={newListName}
            onChange={(e) => onNewListNameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'Enter') onAddList();
            }}
            placeholder="新しいリスト名"
            aria-label="新しいリスト名"
            size="sm"
            style={{ flex: '1 1 140px', minWidth: 0 }}
          />
          <Button size="sm" variant="default" onClick={onAddList}>
            リストを追加
          </Button>
          {activeListId !== 'all' && !renaming && (
            <Button size="sm" variant="default" onClick={onStartRename}>
              リスト名を変更
            </Button>
          )}
          {activeListId !== 'all' && activeListId !== DEFAULT_LIST_ID && !renaming && (
            <Button size="sm" variant="subtle" color="red" onClick={onDeleteList}>
              リストを削除
            </Button>
          )}
        </Group>
        {renaming && (
          <Group mt="xs" gap="xs" align="flex-end">
            <TextInput
              value={renameInput}
              onChange={(e) => onRenameInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === 'Enter') onSaveRename();
                if (e.key === 'Escape') onCancelRename();
              }}
              aria-label="リスト名の編集"
              size="sm"
              autoFocus
              style={{ flex: '1 1 140px', minWidth: 0 }}
            />
            <Button size="sm" onClick={onSaveRename}>
              保存
            </Button>
            <Button size="sm" variant="default" onClick={onCancelRename}>
              キャンセル
            </Button>
          </Group>
        )}
      </Collapse>
    </>
  );
}
