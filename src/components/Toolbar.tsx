import type { RefObject } from 'react';
import { ActionIcon, Button, Group, Menu, NativeSelect, Text, TextInput } from '@mantine/core';
import type { Filter, SortKey } from '../domain/types';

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

interface ToolbarProps {
  remaining: number;
  filter: Filter;
  onFilterChange: (filter: Filter) => void;
  todayOnly: boolean;
  onToggleTodayOnly: () => void;
  onClearCompleted: () => void;
  clearCompletedDisabled: boolean;
  searchOpen: boolean;
  onToggleSearch: () => void;
  query: string;
  onQueryChange: (value: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  allTags: string[];
  tagFilter: string;
  onTagFilterChange: (value: string) => void;
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
  showStats: boolean;
  onToggleStats: () => void;
  onExport: () => void;
  onImportClick: () => void;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onImportFile: (file: File | null) => void;
  importError: string | null;
}

// 残り件数、絞り込み・検索・並び替え・統計・エクスポート/インポートのツールバー
export function Toolbar({
  remaining,
  filter,
  onFilterChange,
  todayOnly,
  onToggleTodayOnly,
  onClearCompleted,
  clearCompletedDisabled,
  searchOpen,
  onToggleSearch,
  query,
  onQueryChange,
  searchRef,
  allTags,
  tagFilter,
  onTagFilterChange,
  sort,
  onSortChange,
  showStats,
  onToggleStats,
  onExport,
  onImportClick,
  fileInputRef,
  onImportFile,
  importError,
}: ToolbarProps) {
  return (
    <>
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
            onClick={() => onFilterChange(f.key)}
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
          onClick={onToggleTodayOnly}
        >
          今日のタスク
        </Button>
        <Button
          type="button"
          size="sm"
          variant="subtle"
          color="red"
          onClick={onClearCompleted}
          disabled={clearCompletedDisabled}
        >
          完了を消す
        </Button>
        <ActionIcon
          variant={searchOpen || query !== '' ? 'filled' : 'default'}
          size="lg"
          onClick={onToggleSearch}
          aria-label={searchOpen ? '検索を閉じる' : '検索を開く'}
          aria-expanded={searchOpen}
        >
          🔍
        </ActionIcon>
        {(allTags.length > 0 || tagFilter !== '') && (
          <NativeSelect
            value={tagFilter}
            onChange={(e) => onTagFilterChange(e.target.value)}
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
                onClick={() => onSortChange(s.key)}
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
          onClick={onToggleStats}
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
            <Menu.Item onClick={onExport}>エクスポート</Menu.Item>
            <Menu.Item onClick={onImportClick}>インポート</Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </Group>
      {searchOpen && (
        <TextInput
          ref={searchRef}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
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
                onClick={() => onQueryChange('')}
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
          void onImportFile(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
      />
      {importError !== null && (
        <Text c="red" size="sm" role="alert" mt="xs">
          {importError}
        </Text>
      )}
    </>
  );
}
