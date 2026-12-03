import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MantineProvider } from '@mantine/core';
import { describe, it, expect, vi } from 'vitest';
import { SyncConflictDialog } from './SyncConflictDialog';

function renderDialog(opened: boolean, onResolve: (choice: 'local' | 'remote') => void) {
  return render(
    <MantineProvider>
      <SyncConflictDialog opened={opened} onResolve={onResolve} />
    </MantineProvider>,
  );
}

describe('SyncConflictDialog', () => {
  it('開いているときは両方の選択肢が表示される', () => {
    renderDialog(true, () => undefined);
    expect(screen.getByText('データの競合が見つかりました')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'この端末のデータを残す' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'クラウドのデータを残す' })).toBeInTheDocument();
  });

  it('閉じているときは表示されない', () => {
    renderDialog(false, () => undefined);
    expect(screen.queryByText('データの競合が見つかりました')).not.toBeInTheDocument();
  });

  it('「この端末のデータを残す」で local が通知される', async () => {
    const user = userEvent.setup();
    const onResolve = vi.fn();
    renderDialog(true, onResolve);
    await user.click(screen.getByRole('button', { name: 'この端末のデータを残す' }));
    expect(onResolve).toHaveBeenCalledWith('local');
  });

  it('「クラウドのデータを残す」で remote が通知される', async () => {
    const user = userEvent.setup();
    const onResolve = vi.fn();
    renderDialog(true, onResolve);
    await user.click(screen.getByRole('button', { name: 'クラウドのデータを残す' }));
    expect(onResolve).toHaveBeenCalledWith('remote');
  });
});
