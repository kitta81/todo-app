import { Button, Group, Text } from '@mantine/core';
import type { AuthUser } from '../lib/supabase';

interface AuthButtonProps {
  user: AuthUser | null;
  loading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

// ヘッダーに置くログイン/ログアウトの部品。表示の出し分けだけを担い、認証処理は親から受け取る
export function AuthButton({ user, loading, onSignIn, onSignOut }: AuthButtonProps) {
  if (loading) {
    return (
      <Button variant="default" size="sm" disabled>
        読み込み中…
      </Button>
    );
  }
  if (user === null) {
    return (
      <Button variant="default" size="sm" onClick={onSignIn}>
        Googleでログイン
      </Button>
    );
  }
  return (
    <Group gap="xs">
      {user.email !== null && (
        <Text size="sm" c="dimmed" visibleFrom="sm">
          {user.email}
        </Text>
      )}
      <Button variant="default" size="sm" onClick={onSignOut}>
        ログアウト
      </Button>
    </Group>
  );
}
