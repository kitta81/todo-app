import { useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import { Button, Collapse, Group, NativeSelect, TextInput } from '@mantine/core';
import type { Priority, Repeat } from '../domain/types';
import { PRIORITIES, REPEATS } from '../domain/types';
import type { NewTaskValues } from '../hooks/useTasks';

interface TaskFormProps {
  inputRef: RefObject<HTMLInputElement | null>;
  // 追加できたら true を返す。成功時のクリアと入力欄への再フォーカスは TaskForm 側で行う
  onAddTask: (values: NewTaskValues) => boolean;
}

// タスク追加フォーム。入力値と詳細項目（期限・優先度・繰り返し・タグ）の折り畳みはこのコンポーネントの中で管理する
export function TaskForm({ inputRef, onAddTask }: TaskFormProps) {
  const [input, setInput] = useState('');
  const [due, setDue] = useState('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [repeat, setRepeat] = useState<Repeat | ''>('');
  const [tagsInput, setTagsInput] = useState('');
  const [showDetails, setShowDetails] = useState(false);

  // 詳細項目に値が入っているか（折り畳み中でも分かるようにトグルへ表示する）
  const hasDetails = due !== '' || priority !== '' || repeat !== '' || tagsInput.trim() !== '';

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (onAddTask({ text: input, due, priority, tagsInput, repeat })) {
      setInput('');
      setDue('');
      setPriority('');
      setTagsInput('');
      setRepeat('');
      inputRef.current?.focus();
    }
  };

  return (
    <form onSubmit={handleSubmit}>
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
        onClick={() => setShowDetails((prev) => !prev)}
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
  );
}
