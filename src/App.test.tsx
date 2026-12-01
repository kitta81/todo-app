import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import App from './App';

describe('TODOアプリ', () => {
  it('タスクを追加できる', async () => {
    render(<App />);
    await userEvent.type(screen.getByLabelText('やること'), '牛乳を買う');
    await userEvent.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('牛乳を買う')).toBeInTheDocument();
    expect(screen.getByText('残り 1 件')).toBeInTheDocument();
  });

  it('空入力では追加されない', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('残り 0 件')).toBeInTheDocument();
  });

  it('完了切り替えで残り件数が減る', async () => {
    render(<App />);
    await userEvent.type(screen.getByLabelText('やること'), '掃除する');
    await userEvent.click(screen.getByRole('button', { name: '追加' }));
    await userEvent.click(screen.getByLabelText('掃除する を完了にする'));
    expect(screen.getByText('残り 0 件')).toBeInTheDocument();
  });

  it('タスクを削除できる', async () => {
    render(<App />);
    await userEvent.type(screen.getByLabelText('やること'), '洗濯する');
    await userEvent.click(screen.getByRole('button', { name: '追加' }));
    await userEvent.click(screen.getByLabelText('洗濯する を削除'));
    expect(screen.queryByText('洗濯する')).not.toBeInTheDocument();
  });
});

describe('フォーカス', () => {
  it('追加後に入力欄にフォーカスが戻る', async () => {
    render(<App />);
    const input = screen.getByLabelText('やること');
    await userEvent.type(input, '本を読む');
    await userEvent.click(screen.getByRole('button', { name: '追加' }));
    expect(input).toHaveFocus();
  });
});
