import type { FormEvent, RefObject } from 'react';
import { Button, Collapse, Group, NativeSelect, TextInput } from '@mantine/core';
import type { Priority, Repeat } from '../domain/types';
import { PRIORITIES, REPEATS } from '../domain/types';

interface TaskFormProps {
  inputRef: RefObject<HTMLInputElement | null>;
  input: string;
  onInputChange: (value: string) => void;
  due: string;
  onDueChange: (value: string) => void;
  priority: Priority | '';
  onPriorityChange: (value: Priority | '') => void;
  repeat: Repeat | '';
  onRepeatChange: (value: Repeat | '') => void;
  tagsInput: string;
  onTagsInputChange: (value: string) => void;
  showDetails: boolean;
  onToggleDetails: () => void;
  hasDetails: boolean;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

// タスク追加フォーム。詳細項目（期限・優先度・繰り返し・タグ）は折り畳みに格納する
export function TaskForm({
  inputRef,
  input,
  onInputChange,
  due,
  onDueChange,
  priority,
  onPriorityChange,
  repeat,
  onRepeatChange,
  tagsInput,
  onTagsInputChange,
  showDetails,
  onToggleDetails,
  hasDetails,
  onSubmit,
}: TaskFormProps) {
  return (
    <form onSubmit={onSubmit}>
      <Group align="flex-end" grow={false} wrap="wrap">
        <TextInput
          ref={inputRef}
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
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
        onClick={onToggleDetails}
        aria-expanded={showDetails}
      >
        詳細設定 {showDetails ? '▴' : '▸'}
        {hasDetails && !showDetails ? '（入力あり）' : ''}
      </Button>
      <Collapse expanded={showDetails} transitionDuration={0}>
        <Group align="flex-end" grow={false} wrap="wrap" mt="xs">
          <TextInput
            type="date"
            value={due}
            onChange={(e) => onDueChange(e.target.value)}
            aria-label="期限"
            size="md"
            style={{ flex: '1 1 45%' }}
          />
          <NativeSelect
            value={priority}
            onChange={(e) => onPriorityChange(e.target.value as Priority | '')}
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
            onChange={(e) => onRepeatChange(e.target.value as Repeat | '')}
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
            onChange={(e) => onTagsInputChange(e.target.value)}
            placeholder="タグ（カンマ区切り）"
            aria-label="タグ"
            size="md"
            style={{ flex: '1 1 45%' }}
          />
        </Group>
      </Collapse>
    </form>
  );
}
