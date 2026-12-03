import { useEffect, useState } from 'react';
import { Button, Collapse, Group, TextInput } from '@mantine/core';
import type { TaskList } from '../domain/types';
import { DEFAULT_LIST_ID } from '../domain/types';

interface ListManagerProps {
  lists: TaskList[];
  totalCount: number;
  activeListId: string;
  onSelectList: (id: string) => void;
  listCount: (id: string) => number;
  // 追加できたら新しいリストの ID を返す（入力欄のクリアは ListManager 側で行う）
  onAddList: (name: string) => string | null;
  onRenameList: (id: string, name: string) => void;
  // 削除できたら true を返す
  onDeleteList: (id: string) => boolean;
  // 名前変更中かどうかを親へ通知する（キーボードショートカットの抑止に使う）
  onRenamingChange: (renaming: boolean) => void;
}

// リスト切り替えボタン群と、折り畳みのリスト管理（追加・名前変更・削除）。
// 管理パネルの開閉・新規リスト名・名前変更の入力はこのコンポーネントの中で管理する
export function ListManager({
  lists,
  totalCount,
  activeListId,
  onSelectList,
  listCount,
  onAddList,
  onRenameList,
  onDeleteList,
  onRenamingChange,
}: ListManagerProps) {
  const [manageOpen, setManageOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [renameInput, setRenameInput] = useState('');

  useEffect(() => {
    onRenamingChange(renaming);
  }, [renaming, onRenamingChange]);

  const handleSelectList = (id: string) => {
    setRenaming(false);
    onSelectList(id);
  };

  const handleAddList = () => {
    if (onAddList(newListName) !== null) {
      setNewListName('');
      setRenaming(false);
    }
  };

  const startRename = () => {
    const current = lists.find((l) => l.id === activeListId);
    if (!current) return;
    setRenameInput(current.name);
    setRenaming(true);
    setManageOpen(true);
  };

  const saveRename = () => {
    onRenameList(activeListId, renameInput);
    setRenaming(false);
  };

  const handleDeleteList = () => {
    if (onDeleteList(activeListId)) {
      setRenaming(false);
    }
  };

  return (
    <>
      <Group role="group" aria-label="リスト切り替え" mt="md" gap="xs">
        <Button
          size="sm"
          variant={activeListId === 'all' ? 'filled' : 'default'}
          aria-pressed={activeListId === 'all'}
          onClick={() => handleSelectList('all')}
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
            onClick={() => handleSelectList(l.id)}
          >
            {l.name}（{listCount(l.id)}）
          </Button>
        ))}
        <Button
          size="sm"
          variant="subtle"
          onClick={() => setManageOpen((prev) => !prev)}
          aria-expanded={manageOpen}
        >
          リストを管理 {manageOpen ? '▴' : '▸'}
        </Button>
      </Group>
      <Collapse expanded={manageOpen} transitionDuration={0}>
        <Group mt="xs" gap="xs" align="flex-end">
          <TextInput
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'Enter') handleAddList();
            }}
            placeholder="新しいリスト名"
            aria-label="新しいリスト名"
            size="sm"
            style={{ flex: '1 1 140px', minWidth: 0 }}
          />
          <Button size="sm" variant="default" onClick={handleAddList}>
            リストを追加
          </Button>
          {activeListId !== 'all' && !renaming && (
            <Button size="sm" variant="default" onClick={startRename}>
              リスト名を変更
            </Button>
          )}
          {activeListId !== 'all' && activeListId !== DEFAULT_LIST_ID && !renaming && (
            <Button size="sm" variant="subtle" color="red" onClick={handleDeleteList}>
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
                if (e.key === 'Enter') saveRename();
                if (e.key === 'Escape') setRenaming(false);
              }}
              aria-label="リスト名の編集"
              size="sm"
              autoFocus
              style={{ flex: '1 1 140px', minWidth: 0 }}
            />
            <Button size="sm" onClick={saveRename}>
              保存
            </Button>
            <Button size="sm" variant="default" onClick={() => setRenaming(false)}>
              キャンセル
            </Button>
          </Group>
        )}
      </Collapse>
    </>
  );
}
