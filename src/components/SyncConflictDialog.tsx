import { Button, Group, Modal, Stack, Text } from '@mantine/core';
import type { SyncConflictChoice } from '../hooks/useCloudSync';

interface SyncConflictDialogProps {
  opened: boolean;
  onResolve: (choice: SyncConflictChoice) => void;
}

// 同期の競合（どちらが新しいか自動判定できない場合）の確認ダイアログ。
// データを黙って捨てないため、閉じる操作では解決できない（design.md §7.5）
export function SyncConflictDialog({ opened, onResolve }: SyncConflictDialogProps) {
  return (
    <Modal
      opened={opened}
      onClose={() => undefined}
      withCloseButton={false}
      closeOnClickOutside={false}
      closeOnEscape={false}
      title="データの競合が見つかりました"
    >
      <Stack>
        <Text size="sm">
          この端末とクラウドの両方にデータがあり、どちらが新しいか自動では判断できませんでした。
          どちらのデータを残しますか？（選ばなかった方のデータは上書きされます）
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={() => onResolve('remote')}>
            クラウドのデータを残す
          </Button>
          <Button onClick={() => onResolve('local')}>この端末のデータを残す</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
