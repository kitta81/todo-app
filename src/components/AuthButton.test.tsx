import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MantineProvider } from '@mantine/core';
import { describe, it, expect, vi } from 'vitest';
import { AuthButton } from './AuthButton';
import type { AuthUser } from '../lib/supabase';

function renderButton(props: {
  user: AuthUser | null;
  loading: boolean;
  onSignIn?: () => void;
  onSignOut?: () => void;
}) {
  return render(
    <MantineProvider>
      <AuthButton
        user={props.user}
        loading={props.loading}
        onSignIn={props.onSignIn ?? (() => undefined)}
        onSignOut={props.onSignOut ?? (() => undefined)}
      />
    </MantineProvider>,
  );
}

describe('AuthButton', () => {
  it('読み込み中は無効化されたボタンが表示される', () => {
    renderButton({ user: null, loading: true });
    expect(screen.getByRole('button', { name: '読み込み中…' })).toBeDisabled();
  });

  it('未ログイン時は Google ログインボタンが表示され、クリックで onSignIn が呼ばれる', async () => {
    const user = userEvent.setup();
    const onSignIn = vi.fn();
    renderButton({ user: null, loading: false, onSignIn });
    await user.click(screen.getByRole('button', { name: 'Googleでログイン' }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it('ログイン中はメールアドレスとログアウトボタンが表示され、クリックで onSignOut が呼ばれる', async () => {
    const user = userEvent.setup();
    const onSignOut = vi.fn();
    renderButton({
      user: { id: 'user-1', email: 'a@example.com' },
      loading: false,
      onSignOut,
    });
    expect(screen.getByText('a@example.com')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'ログアウト' }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('メールアドレスがないユーザーでもログアウトボタンは表示される', () => {
    renderButton({ user: { id: 'user-1', email: null }, loading: false });
    expect(screen.getByRole('button', { name: 'ログアウト' })).toBeInTheDocument();
  });
});
