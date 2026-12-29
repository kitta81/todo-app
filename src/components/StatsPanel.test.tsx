import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { describe, it, expect, afterEach, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { StatsPanel } from './StatsPanel';
import type { TaskStats } from '../domain/types';

const stats: TaskStats = {
  total: 4,
  done: 1,
  active: 3,
  completionRate: 25,
  overdue: 1,
  overdueRate: 33,
  dueSetRate: 67,
  dueToday: 1,
  dueTomorrow: 1,
  dueThisWeek: 2,
  dueNextWeek: 3,
  noDue: 1,
  byPriority: { high: 1, medium: 0, low: 1 },
  noPriority: 1,
  tagKindCount: 2,
  byTag: [
    { tag: 'y', count: 2 },
    { tag: 'x', count: 1 },
  ],
};

function stubClipboard(value: { writeText: (text: string) => Promise<void> } | undefined): void {
  Object.defineProperty(window.navigator, 'clipboard', { value, configurable: true });
}

afterEach(() => {
  stubClipboard(undefined);
  vi.restoreAllMocks();
});

function renderPanel() {
  return render(
    <MantineProvider>
      <StatsPanel
        stats={stats}
        overdueCount={1}
        dueTodayCount={1}
        dueTomorrowCount={1}
        dueThisWeekCount={2}
      />
    </MantineProvider>,
  );
}

describe('StatsPanel のタスク統計サマリーのコピー', () => {
  it('ボタンを押すと統計サマリーがコピーされ、成功メッセージが表示される', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard({ writeText });
    renderPanel();
    await user.click(screen.getByRole('button', { name: 'タスク統計をコピー' }));
    expect(writeText).toHaveBeenCalledWith(
      [
        '合計 4 件（完了 1 件 ・ 未完了 3 件）',
        '完了率 25%',
        '期限切れ率（未完了中） 33%',
        '期限設定済み割合（未完了中） 67%',
        '期限切れ 1 件 ・ 今日が期限 1 件 ・ 明日が期限 1 件 ・ 今週が期限 2 件 ・ 来週が期限 3 件 ・ 期限なし 1 件',
        '未完了の優先度：高 1 件 ・ 中 0 件 ・ 低 1 件 ・ なし 1 件',
        'タグの種類（未完了） 2 種類',
        'タグ別（未完了）: #y 2 件、#x 1 件',
      ].join('\n'),
    );
    expect(await screen.findByText('タスク統計をコピーしました')).toBeVisible();
  });

  it('コピーに失敗した場合は失敗メッセージが表示される', async () => {
    const user = userEvent.setup();
    stubClipboard({ writeText: vi.fn().mockRejectedValue(new Error('denied')) });
    renderPanel();
    await user.click(screen.getByRole('button', { name: 'タスク統計をコピー' }));
    expect(await screen.findByText('コピーに失敗しました')).toBeVisible();
  });

  it('Clipboard API がない環境では失敗メッセージが表示される', async () => {
    const user = userEvent.setup();
    stubClipboard(undefined);
    renderPanel();
    await user.click(screen.getByRole('button', { name: 'タスク統計をコピー' }));
    expect(await screen.findByText('コピーに失敗しました')).toBeVisible();
  });
});

describe('StatsPanel の期限切れ率', () => {
  it('未完了中での期限切れ率を表示する', () => {
    renderPanel();
    expect(screen.getByText('期限切れ率（未完了中） 33%')).toBeVisible();
  });
});

describe('StatsPanel の期限設定済み割合とタグの種類数', () => {
  it('未完了中での期限設定済み割合を表示する', () => {
    renderPanel();
    expect(screen.getByText('期限設定済み割合（未完了中） 67%')).toBeVisible();
  });

  it('未完了タスクのタグの種類数を表示する', () => {
    renderPanel();
    expect(screen.getByText('タグの種類（未完了） 2 種類')).toBeVisible();
  });
});
