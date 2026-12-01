import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import App from './App';

describe('TODOアプリ', () => {
  it('タスクを追加できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), '牛乳を買う');
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('牛乳を買う')).toBeInTheDocument();
    expect(screen.getByText('残り 1 件')).toBeInTheDocument();
  });

  it('空入力では追加されない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('残り 0 件')).toBeInTheDocument();
  });

  it('完了切り替えで残り件数が減る', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), '掃除する');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByLabelText('掃除する を完了にする'));
    expect(screen.getByText('残り 0 件')).toBeInTheDocument();
  });

  it('タスクを削除できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), '洗濯する');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByLabelText('洗濯する を削除'));
    expect(screen.queryByText('洗濯する')).not.toBeInTheDocument();
  });
});

describe('フォーカス', () => {
  it('追加後に入力欄にフォーカスが戻る', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, '本を読む');
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(input).toHaveFocus();
  });
});

describe('フィルタと一括削除', () => {
  const addTwo = async (user: ReturnType<typeof userEvent.setup>) => {
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, 'タスクA');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, 'タスクB');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByLabelText('タスクA を完了にする'));
  };

  it('未完了フィルタでは完了タスクが隠れる', async () => {
    const user = userEvent.setup();
    await addTwo(user);
    await user.click(screen.getByRole('button', { name: '未完了' }));
    expect(screen.queryByText('タスクA')).not.toBeInTheDocument();
    expect(screen.getByText('タスクB')).toBeInTheDocument();
  });

  it('完了済みフィルタでは未完了タスクが隠れる', async () => {
    const user = userEvent.setup();
    await addTwo(user);
    await user.click(screen.getByRole('button', { name: '完了済み' }));
    expect(screen.getByText('タスクA')).toBeInTheDocument();
    expect(screen.queryByText('タスクB')).not.toBeInTheDocument();
  });

  it('完了を消すと完了タスクだけが消える', async () => {
    const user = userEvent.setup();
    await addTwo(user);
    await user.click(screen.getByRole('button', { name: '完了を消す' }));
    expect(screen.queryByText('タスクA')).not.toBeInTheDocument();
    expect(screen.getByText('タスクB')).toBeInTheDocument();
    expect(screen.getByText('残り 1 件')).toBeInTheDocument();
  });
});

describe('完了を消すボタンの有効・無効', () => {
  it('完了タスクがないときは無効、あると有効になる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const clearButton = screen.getByRole('button', { name: '完了を消す' });
    expect(clearButton).toBeDisabled();
    await user.type(screen.getByLabelText('やること'), '片付け');
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(clearButton).toBeDisabled();
    await user.click(screen.getByLabelText('片付け を完了にする'));
    expect(clearButton).toBeEnabled();
  });
});
