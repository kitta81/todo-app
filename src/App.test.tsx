import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import App, { computeTaskStats, parseTasksJson, parseStorageJson, serializeTasks, SCHEMA_VERSION } from './App';
import type { Task } from './App';

beforeEach(() => {
  localStorage.clear();
});

type User = ReturnType<typeof userEvent.setup>;

// 追加フォームの詳細設定（期限・優先度・繰り返し・タグ）を開く
const openAddDetails = async (user: User) => {
  const toggle = screen.getByRole('button', { name: /詳細設定/ });
  if (toggle.getAttribute('aria-expanded') !== 'true') {
    await user.click(toggle);
  }
};

// 検索欄を開く（既に開いている場合は何もしない）
const openSearch = async (user: User) => {
  const toggle = screen.queryByLabelText('検索を開く');
  if (toggle) {
    await user.click(toggle);
  }
};

// リスト管理（追加・名前変更・削除）を開く
const openListManager = async (user: User) => {
  const toggle = screen.getByRole('button', { name: /リストを管理/ });
  if (toggle.getAttribute('aria-expanded') !== 'true') {
    await user.click(toggle);
  }
};

// 並び順をメニューから選ぶ（ドロップダウンは非同期にマウントされるため findByRole で待つ）
const chooseSort = async (user: User, label: '登録順' | '期限順' | '優先度順') => {
  await user.click(screen.getByLabelText(/並び順/));
  await user.click(await screen.findByRole('menuitem', { name: new RegExp(label) }));
};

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
    await openAddDetails(user);
    await user.type(screen.getByLabelText('タグ'), '買い物');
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

describe('localStorage への永続化', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('追加したタスクが保存され、再表示でも残る', async () => {
    const user = userEvent.setup();
    const first = render(<App />);
    await user.type(screen.getByLabelText('やること'), '保存されるタスク');
    await user.click(screen.getByRole('button', { name: '追加' }));
    const saved = JSON.parse(localStorage.getItem('todo-app-tasks') ?? '{}') as {
      version: number;
      tasks: Task[];
    };
    expect(saved.version).toBe(4);
    expect(saved.tasks).toHaveLength(1);
    expect(saved.tasks[0].text).toBe('保存されるタスク');
    first.unmount();
    render(<App />);
    expect(screen.getByText('保存されるタスク')).toBeInTheDocument();
  });

  it('保存済みデータが初期表示される', () => {
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify([{ id: 'a', text: '前回のタスク', done: true }]),
    );
    render(<App />);
    expect(screen.getByText('前回のタスク')).toBeInTheDocument();
    expect(screen.getByText('残り 0 件')).toBeInTheDocument();
  });

  it('バージョン1形式のデータが初期表示される', () => {
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify({
        version: 1,
        tasks: [{ id: 'a', text: '現行形式のタスク', done: false }],
      }),
    );
    render(<App />);
    expect(screen.getByText('現行形式のタスク')).toBeInTheDocument();
  });

  it('未知のバージョンのデータは取り込まない', () => {
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify({
        version: 99,
        tasks: [{ id: 'a', text: '未来のタスク', done: false }],
      }),
    );
    render(<App />);
    expect(screen.getByText('残り 0 件')).toBeInTheDocument();
  });

  it('不正なデータでも空で始まる', () => {
    localStorage.setItem('todo-app-tasks', '{not json');
    render(<App />);
    expect(screen.getByText('残り 0 件')).toBeInTheDocument();
  });

  it('形式の違うデータは取り込まない', () => {
    localStorage.setItem('todo-app-tasks', JSON.stringify([{ id: 1, text: 'x' }, 'junk', null]));
    render(<App />);
    expect(screen.getByText('残り 0 件')).toBeInTheDocument();
  });
});

describe('編集と並び替え', () => {
  const addTwo = async (user: ReturnType<typeof userEvent.setup>) => {
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, 'タスクA');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, 'タスクB');
    await user.click(screen.getByRole('button', { name: '追加' }));
  };

  it('タスクを編集して保存できる', async () => {
    const user = userEvent.setup();
    await addTwo(user);
    await user.click(screen.getByRole('button', { name: 'タスクA を編集' }));
    const editInput = screen.getByLabelText('タスクA の編集');
    await user.clear(editInput);
    await user.type(editInput, 'タスクA改');
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(screen.getByText('タスクA改')).toBeInTheDocument();
    expect(screen.queryByText('タスクA')).not.toBeInTheDocument();
  });

  it('空文字では保存されず元の文言が残る', async () => {
    const user = userEvent.setup();
    await addTwo(user);
    await user.click(screen.getByRole('button', { name: 'タスクA を編集' }));
    const editInput = screen.getByLabelText('タスクA の編集');
    await user.clear(editInput);
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(screen.getByText('タスクA')).toBeInTheDocument();
  });

  it('上下ボタンで並び替えできる', async () => {
    const user = userEvent.setup();
    await addTwo(user);
    await user.click(screen.getByRole('button', { name: 'タスクB を上へ' }));
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('タスクB');
    expect(items[1]).toHaveTextContent('タスクA');
  });
});

describe('編集のキー操作とダブルクリック', () => {
  it('Enterで保存できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), 'タスクA');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByRole('button', { name: 'タスクA を編集' }));
    const editInput = screen.getByLabelText('タスクA の編集');
    await user.clear(editInput);
    await user.type(editInput, 'タスクA改{enter}');
    expect(screen.getByText('タスクA改')).toBeInTheDocument();
  });

  it('Escapeでキャンセルできる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), 'タスクA');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByRole('button', { name: 'タスクA を編集' }));
    const editInput = screen.getByLabelText('タスクA の編集');
    await user.clear(editInput);
    await user.type(editInput, '書き換え{escape}');
    expect(screen.getByText('タスクA')).toBeInTheDocument();
    expect(screen.queryByText('書き換え')).not.toBeInTheDocument();
  });

  it('編集時にタグ欄でEnterを押しても保存できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, '牛乳を買う');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByRole('button', { name: '牛乳を買う を編集' }));
    const tagsInput = screen.getByLabelText('牛乳を買う のタグの編集');
    await user.type(tagsInput, '買い物{Enter}');
    expect(screen.queryByLabelText('牛乳を買う のタグの編集')).not.toBeInTheDocument();
    expect(screen.getByText('#買い物')).toBeInTheDocument();
  });

  it('ダブルクリックで編集を始められる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), 'タスクA');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.dblClick(screen.getByText('タスクA'));
    expect(screen.getByLabelText('タスクA の編集')).toBeInTheDocument();
  });

  it('下ボタンでも並び替えできる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, 'タスクA');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, 'タスクB');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByRole('button', { name: 'タスクA を下へ' }));
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('タスクB');
    expect(items[1]).toHaveTextContent('タスクA');
  });
});

describe('期限と優先度', () => {
  it('期限と優先度を指定して追加できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), 'レポート提出');
    await openAddDetails(user);
    fireEvent.change(screen.getByLabelText('期限'), { target: { value: '2999-12-31' } });
    await user.selectOptions(screen.getByLabelText('優先度'), 'high');
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('期限：2999-12-31')).toBeInTheDocument();
    expect(screen.getByText('優先度：高', { selector: 'span' })).toBeInTheDocument();
  });

  it('期限切れの未完了タスクは期限切れと表示される', () => {
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify([{ id: 'a', text: '昔のタスク', done: false, due: '2000-01-01' }]),
    );
    render(<App />);
    expect(screen.getByText('期限：2000-01-01（期限切れ）')).toBeInTheDocument();
  });

  it('完了済みなら期限切れ表示にならない', () => {
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify([{ id: 'a', text: '終わったタスク', done: true, due: '2000-01-01' }]),
    );
    render(<App />);
    expect(screen.getByText('期限：2000-01-01')).toBeInTheDocument();
    expect(screen.queryByText(/期限切れ/)).not.toBeInTheDocument();
  });

  it('編集で期限と優先度を変更できる', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify([{ id: 'a', text: '編集対象', done: false }]),
    );
    render(<App />);
    await user.click(screen.getByRole('button', { name: '編集対象 を編集' }));
    fireEvent.change(screen.getByLabelText('編集対象 の期限の編集'), {
      target: { value: '2999-01-01' },
    });
    await user.selectOptions(screen.getByLabelText('編集対象 の優先度の編集'), 'low');
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(screen.getByText('期限：2999-01-01')).toBeInTheDocument();
    expect(screen.getByText('優先度：低', { selector: 'span' })).toBeInTheDocument();
  });
});

describe('レビュー指摘への対応', () => {
  it('フィルタ適用中でも表示上の隣と入れ替わる', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify([
        { id: 'a', text: 'タスクA', done: false },
        { id: 'b', text: 'タスクB', done: true },
        { id: 'c', text: 'タスクC', done: false },
      ]),
    );
    render(<App />);
    await user.click(screen.getByRole('button', { name: '未完了' }));
    await user.click(screen.getByRole('button', { name: 'タスクC を上へ' }));
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('タスクC');
    expect(items[1]).toHaveTextContent('タスクA');
  });

  it('IME入力中のEnterでは保存されない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), 'タスクA');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByRole('button', { name: 'タスクA を編集' }));
    const editInput = screen.getByLabelText('タスクA の編集');
    fireEvent.keyDown(editInput, { key: 'Enter', isComposing: true });
    expect(screen.getByLabelText('タスクA の編集')).toBeInTheDocument();
  });
});

describe('ダークモード', () => {
  afterEach(() => {
    delete document.documentElement.dataset.theme;
  });

  it('ボタンで切り替えでき、選択が保存される', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'ダークモードに切り替え' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('todo-app-theme')).toBe('dark');
    await user.click(screen.getByRole('button', { name: 'ライトモードに切り替え' }));
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('保存済みのテーマが初期表示に反映される', () => {
    localStorage.setItem('todo-app-theme', 'dark');
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});

describe('カバレッジ補完', () => {
  it('優先度「中」が表示され、不正な優先度のデータは取り込まれない', () => {
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify([
        { id: 'a', text: '中のタスク', done: false, priority: 'medium' },
        { id: 'b', text: '不正なタスク', done: false, priority: 'urgent' },
      ]),
    );
    render(<App />);
    expect(screen.getByText('優先度：中', { selector: 'span' })).toBeInTheDocument();
    expect(screen.queryByText('不正なタスク')).not.toBeInTheDocument();
  });

  it('OSがダーク設定なら初期表示がダークになる', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: (query: string) => ({
        matches: true,
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }),
    });
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe('dark');
    delete document.documentElement.dataset.theme;
  });

  it('キャンセルボタンで編集を取りやめられる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), 'タスクA');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByRole('button', { name: 'タスクA を編集' }));
    const editInput = screen.getByLabelText('タスクA の編集');
    await user.clear(editInput);
    await user.type(editInput, '書き換え');
    await user.click(screen.getByRole('button', { name: 'キャンセル' }));
    expect(screen.getByText('タスクA')).toBeInTheDocument();
    expect(screen.queryByLabelText('タスクA の編集')).not.toBeInTheDocument();
  });
});

describe('検索とソート', () => {
  it('キーワードで絞り込める', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, '牛乳を買う');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '掃除する');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await openSearch(user);
    await user.type(screen.getByLabelText('検索'), '牛乳');
    expect(screen.getByText('牛乳を買う')).toBeInTheDocument();
    expect(screen.queryByText('掃除する')).not.toBeInTheDocument();
  });

  it('期限順に並び替えられる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await openAddDetails(user);
    await user.type(input, '遅いタスク');
    fireEvent.change(screen.getByLabelText('期限'), { target: { value: '2999-12-31' } });
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '早いタスク');
    fireEvent.change(screen.getByLabelText('期限'), { target: { value: '2999-01-01' } });
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '期限なしタスク');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await chooseSort(user, '期限順');
    const items = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(items[0]).toContain('早いタスク');
    expect(items[1]).toContain('遅いタスク');
    expect(items[2]).toContain('期限なしタスク');
  });

  it('優先度順に並び替えられる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await openAddDetails(user);
    await user.type(input, '低優先タスク');
    await user.selectOptions(screen.getByLabelText('優先度'), 'low');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '高優先タスク');
    await user.selectOptions(screen.getByLabelText('優先度'), 'high');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '優先度なしタスク');
    await user.selectOptions(screen.getByLabelText('優先度'), '');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await chooseSort(user, '優先度順');
    const items = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(items[0]).toContain('高優先タスク');
    expect(items[1]).toContain('低優先タスク');
    expect(items[2]).toContain('優先度なしタスク');
  });
});

describe('検索の対象範囲', () => {
  it('大文字小文字を区別せずに本文を検索できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, 'Buy Milk');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '掃除する');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await openSearch(user);
    await user.type(screen.getByLabelText('検索'), 'buy');
    expect(screen.getByText('Buy Milk')).toBeInTheDocument();
    expect(screen.queryByText('掃除する')).not.toBeInTheDocument();
    // 大文字の検索語でも一致する
    await user.clear(screen.getByLabelText('検索'));
    await user.type(screen.getByLabelText('検索'), 'MILK');
    expect(screen.getByText('Buy Milk')).toBeInTheDocument();
    expect(screen.queryByText('掃除する')).not.toBeInTheDocument();
  });

  it('タグ名でも検索できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, '週末の用事');
    await openAddDetails(user);
    await user.type(screen.getByLabelText('タグ'), 'Shopping');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '平日の用事');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await openSearch(user);
    // タグへの部分一致も大文字小文字を区別しない
    await user.type(screen.getByLabelText('検索'), 'shop');
    expect(screen.getByText('週末の用事')).toBeInTheDocument();
    expect(screen.queryByText('平日の用事')).not.toBeInTheDocument();
  });

  it('サブタスクの文言でも検索できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, '旅行の準備');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '日常の用事');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByLabelText('旅行の準備 のサブタスク'));
    await user.type(screen.getByLabelText('旅行の準備 の新しいサブタスク'), 'Passport を更新');
    await user.click(screen.getByLabelText('旅行の準備 にサブタスクを追加'));
    await openSearch(user);
    // サブタスクへの部分一致も大文字小文字を区別しない
    await user.type(screen.getByLabelText('検索'), 'passport');
    expect(screen.getByText('旅行の準備')).toBeInTheDocument();
    expect(screen.queryByText('日常の用事')).not.toBeInTheDocument();
  });
});

describe('検索中の並び替え（レビュー指摘への対応）', () => {
  it('検索で絞り込んでいる状態でも表示上の隣と入れ替わる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, '対象A');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '無関係');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '対象B');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await openSearch(user);
    await user.type(screen.getByLabelText('検索'), '対象');
    await user.click(screen.getByRole('button', { name: '対象B を上へ' }));
    const items = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(items[0]).toContain('対象B');
    expect(items[1]).toContain('対象A');
  });
});

describe('期限リマインダー', () => {
  const dateString = (offsetDays: number): string => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${month}-${day}`;
  };

  it('期限切れと今日が期限の件数がサマリーに表示される', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await openAddDetails(user);
    await user.type(input, '昨日期限のタスク');
    fireEvent.change(screen.getByLabelText('期限'), { target: { value: dateString(-1) } });
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '今日期限のタスク');
    fireEvent.change(screen.getByLabelText('期限'), { target: { value: dateString(0) } });
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '明日期限のタスク');
    fireEvent.change(screen.getByLabelText('期限'), { target: { value: dateString(1) } });
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('期限切れ 1 件')).toBeInTheDocument();
    expect(screen.getByText('今日が期限 1 件')).toBeInTheDocument();
    expect(screen.getByText('明日が期限 1 件')).toBeInTheDocument();
    expect(screen.getByText(/（今日）/)).toBeInTheDocument();
  });
});

describe('削除の取り消し', () => {
  it('削除したタスクを元に戻せる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), '消すタスク');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByLabelText('消すタスク を削除'));
    expect(screen.queryByText('消すタスク')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '元に戻す' }));
    expect(screen.getByText('消すタスク')).toBeInTheDocument();
  });

  it('完了の一括削除も元に戻せる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), '終わったタスク');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByLabelText('終わったタスク を完了にする'));
    await user.click(screen.getByRole('button', { name: '完了を消す' }));
    expect(screen.queryByText('終わったタスク')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '元に戻す' }));
    expect(screen.getByText('終わったタスク')).toBeInTheDocument();
  });
});

describe('削除の取り消しの無効化（レビュー指摘への対応）', () => {
  it('削除後に別の変更をすると元に戻せなくなる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, '消すタスク');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByLabelText('消すタスク を削除'));
    expect(screen.getByRole('button', { name: '元に戻す' })).toBeInTheDocument();
    await user.type(input, '新しいタスク');
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.queryByRole('button', { name: '元に戻す' })).not.toBeInTheDocument();
    expect(screen.getByText('新しいタスク')).toBeInTheDocument();
  });
});

describe('エクスポートとインポート', () => {
  it('シリアライズとパースが往復する', async () => {
    const { serializeTasks, parseTasksJson } = await import('./App');
    const tasks = [{ id: 'a', text: '往復タスク', done: false }];
    expect(parseTasksJson(serializeTasks(tasks))).toEqual(tasks);
    expect(parseTasksJson('{invalid')).toBeNull();
    expect(parseTasksJson('{"version": 99, "tasks": []}')).toBeNull();
  });

  it('ファイルをインポートするとタスクが置き換わる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const file = new File(
      [JSON.stringify({ version: 1, tasks: [{ id: 'x', text: '取り込んだタスク', done: false }] })],
      'tasks.json',
      { type: 'application/json' },
    );
    await user.upload(screen.getByLabelText('インポート'), file);
    expect(await screen.findByText('取り込んだタスク')).toBeInTheDocument();
  });

  it('形式の違うファイルはエラーになる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const file = new File(['{"foo": 1}'], 'bad.json', { type: 'application/json' });
    await user.upload(screen.getByLabelText('インポート'), file);
    expect(await screen.findByText('ファイルの形式が正しくありません')).toBeInTheDocument();
  });
});

describe('インポートの取り消し', () => {
  it('インポートを元に戻すとタスクとリストの両方が復元される', async () => {
    const user = userEvent.setup();
    render(<App />);
    // リスト「買い物」を追加し（追加したリストが選択状態になる）、そのリストにタスクを入れる
    await openListManager(user);
    await user.type(screen.getByLabelText('新しいリスト名'), '買い物');
    await user.click(screen.getByRole('button', { name: 'リストを追加' }));
    await user.type(screen.getByLabelText('やること'), '元のタスク');
    await user.click(screen.getByRole('button', { name: '追加' }));
    // 別のリスト構成を含むファイルをインポートすると、タスクとリストが丸ごと置き換わる
    const file = new File(
      [
        JSON.stringify({
          version: 4,
          lists: [
            { id: 'inbox', name: 'デフォルト' },
            { id: 'work', name: '仕事' },
          ],
          tasks: [{ id: 'x', text: '取り込んだタスク', done: false, listId: 'work' }],
        }),
      ],
      'tasks.json',
      { type: 'application/json' },
    );
    await user.upload(screen.getByLabelText('インポート'), file);
    expect(await screen.findByText('取り込んだタスク')).toBeInTheDocument();
    // Undo バーの文言はインポート用になる（「削除しました」にはならない）
    expect(screen.getByText('インポートしました')).toBeInTheDocument();
    expect(screen.queryByText('削除しました')).not.toBeInTheDocument();
    expect(screen.getByLabelText('リスト：仕事')).toBeInTheDocument();
    expect(screen.queryByLabelText('リスト：買い物')).not.toBeInTheDocument();
    // 元に戻すと、インポート前のタスクとリスト構成の両方に戻る
    await user.click(screen.getByRole('button', { name: '元に戻す' }));
    expect(screen.getByLabelText('リスト：買い物')).toBeInTheDocument();
    expect(screen.queryByLabelText('リスト：仕事')).not.toBeInTheDocument();
    expect(screen.queryByText('取り込んだタスク')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /すべてのリスト/ }));
    expect(screen.getByText('元のタスク')).toBeInTheDocument();
  });
});

describe('タグ', () => {
  it('タグを付けて追加でき、バッジが表示される', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), 'タグ付きタスク');
    await openAddDetails(user);
    await user.type(screen.getByLabelText('タグ'), '仕事, 家事');
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('#仕事')).toBeInTheDocument();
    expect(screen.getByText('#家事')).toBeInTheDocument();
  });

  it('タグで絞り込める', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await openAddDetails(user);
    await user.type(input, '仕事タスク');
    await user.type(screen.getByLabelText('タグ'), '仕事');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '家事タスク');
    await user.type(screen.getByLabelText('タグ'), '家事');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.selectOptions(screen.getByLabelText('タグで絞り込み'), '仕事');
    expect(screen.getByText('仕事タスク')).toBeInTheDocument();
    expect(screen.queryByText('家事タスク')).not.toBeInTheDocument();
  });

  it('バージョン1形式のデータも移行して読み込める', () => {
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify({
        version: 1,
        tasks: [{ id: 'a', text: '旧形式タスク', done: false }],
      }),
    );
    render(<App />);
    expect(screen.getByText('旧形式タスク')).toBeInTheDocument();
  });
});

describe('タグの追加対応（レビュー指摘とカバレッジ）', () => {
  it('全角カンマと読点でも区切れて、重複は除かれる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), '区切りテスト');
    await openAddDetails(user);
    await user.type(screen.getByLabelText('タグ'), '仕事，家事、仕事');
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('#仕事')).toBeInTheDocument();
    expect(screen.getByText('#家事')).toBeInTheDocument();
    expect(screen.getAllByText('#仕事')).toHaveLength(1);
  });

  it('タグを編集できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), '編集タグタスク');
    await openAddDetails(user);
    await user.type(screen.getByLabelText('タグ'), '仕事');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByRole('button', { name: '編集タグタスク を編集' }));
    const tagsInput = screen.getByLabelText('編集タグタスク のタグの編集');
    await user.clear(tagsInput);
    await user.type(tagsInput, '家事');
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(screen.getByText('#家事')).toBeInTheDocument();
    expect(screen.queryByText('#仕事')).not.toBeInTheDocument();
  });

  it('絞り込み中のタグが消えてもセレクトが残り、解除できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), '唯一のタグタスク');
    await openAddDetails(user);
    await user.type(screen.getByLabelText('タグ'), '仕事');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.selectOptions(screen.getByLabelText('タグで絞り込み'), '仕事');
    await user.click(screen.getByLabelText('唯一のタグタスク を削除'));
    const select = screen.getByLabelText('タグで絞り込み');
    expect(select).toBeInTheDocument();
    await user.selectOptions(select, '');
    expect(screen.queryByText('唯一のタグタスク')).not.toBeInTheDocument();
  });

  it('タグの形式が違うデータは取り込まない', () => {
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify({
        version: 2,
        tasks: [{ id: 'a', text: '不正タグタスク', done: false, tags: [1, 2] }],
      }),
    );
    render(<App />);
    expect(screen.queryByText('不正タグタスク')).not.toBeInTheDocument();
  });
});

describe('繰り返しタスク', () => {
  it('毎週タスクを完了すると翌週のタスクが作られる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), '週次レポート');
    await openAddDetails(user);
    fireEvent.change(screen.getByLabelText('期限'), { target: { value: '2026-01-05' } });
    await user.selectOptions(screen.getByLabelText('繰り返し'), 'weekly');
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('繰り返し：毎週')).toBeInTheDocument();
    await user.click(screen.getByLabelText('週次レポート を完了にする'));
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(screen.getByText(/期限：2026-01-12/)).toBeInTheDocument();
    expect(screen.getByText('残り 1 件')).toBeInTheDocument();
  });

  it('繰り返しの形式が違うデータは取り込まない', () => {
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify({
        version: 2,
        tasks: [{ id: 'a', text: '不正な繰り返し', done: false, repeat: 'yearly' }],
      }),
    );
    render(<App />);
    expect(screen.queryByText('不正な繰り返し')).not.toBeInTheDocument();
  });
});

describe('nextDueDate の計算', () => {
  it('毎日・毎週・毎月の次回期限を計算できる', async () => {
    const { nextDueDate } = await import('./App');
    expect(nextDueDate('2026-01-05', 'daily', '2026-01-01')).toBe('2026-01-06');
    expect(nextDueDate('2026-01-05', 'weekly', '2026-01-01')).toBe('2026-01-12');
    expect(nextDueDate('2026-01-05', 'monthly', '2026-01-01')).toBe('2026-02-05');
    expect(nextDueDate(undefined, 'daily', '2026-01-01')).toBe('2026-01-02');
    expect(nextDueDate('2026-01-31', 'monthly', '2026-01-01')).toBe('2026-03-03');
  });
});

describe('ドラッグ＆ドロップ並び替え', () => {
  it('ドラッグして別のタスクの上にドロップすると順序が変わる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, 'タスクA');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, 'タスクB');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, 'タスクC');
    await user.click(screen.getByRole('button', { name: '追加' }));
    const items = screen.getAllByRole('listitem');
    fireEvent.dragStart(items[2]);
    fireEvent.dragOver(items[0]);
    fireEvent.drop(items[0]);
    const after = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(after[0]).toContain('タスクC');
    expect(after[1]).toContain('タスクA');
    expect(after[2]).toContain('タスクB');
  });
});

describe('キーボードショートカット', () => {
  it('n キーで新規タスク入力欄にフォーカスが移る', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.keyboard('n');
    expect(screen.getByLabelText('やること')).toHaveFocus();
  });

  it('/ キーで検索欄にフォーカスが移る', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.keyboard('/');
    expect(screen.getByLabelText('検索')).toHaveFocus();
  });

  it('入力欄にフォーカスがある間は n キーでフォーカスが移らない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await openSearch(user);
    const search = screen.getByLabelText('検索');
    await user.click(search);
    await user.keyboard('n');
    expect(search).toHaveFocus();
    expect(screen.getByLabelText('やること')).not.toHaveFocus();
  });

  it('? キーでショートカット一覧が表示・非表示になる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.keyboard('?');
    expect(screen.getByLabelText('キーボードショートカット一覧')).toBeInTheDocument();
    await user.keyboard('?');
    expect(screen.queryByLabelText('キーボードショートカット一覧')).not.toBeInTheDocument();
  });

  it('ボタンでもショートカット一覧を表示できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByLabelText('キーボードショートカットを表示'));
    expect(screen.getByLabelText('キーボードショートカット一覧')).toBeInTheDocument();
    expect(screen.getByText(/新規タスクの入力欄へ移動/)).toBeInTheDocument();
  });

  it('Ctrl 併用時は発火しない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.keyboard('{Control>}n{/Control}');
    expect(screen.getByLabelText('やること')).not.toHaveFocus();
  });
});

describe('統計集計', () => {
  const today = '2026-12-03';
  const tomorrow = '2026-12-04';

  it('空の場合はすべて0', () => {
    const s = computeTaskStats([], today, tomorrow);
    expect(s.total).toBe(0);
    expect(s.completionRate).toBe(0);
    expect(s.byTag).toEqual([]);
  });

  it('件数・完了率・期限・優先度・タグを集計する', () => {
    const tasks: Task[] = [
      { id: '1', text: 'a', done: true, priority: 'high', tags: ['x'] },
      { id: '2', text: 'b', done: false, due: '2026-12-02', priority: 'high', tags: ['x', 'y'] },
      { id: '3', text: 'c', done: false, due: '2026-12-03', priority: 'low', tags: ['y'] },
      { id: '4', text: 'd', done: false, due: '2026-12-04', tags: ['w'] },
    ];
    const s = computeTaskStats(tasks, today, tomorrow);
    expect(s.total).toBe(4);
    expect(s.done).toBe(1);
    expect(s.active).toBe(3);
    expect(s.completionRate).toBe(25);
    expect(s.overdue).toBe(1);
    expect(s.dueToday).toBe(1);
    expect(s.dueTomorrow).toBe(1);
    expect(s.byPriority).toEqual({ high: 1, medium: 0, low: 1 });
    expect(s.noPriority).toBe(1);
    expect(s.byTag).toEqual([
      { tag: 'y', count: 2 },
      { tag: 'w', count: 1 },
      { tag: 'x', count: 1 },
    ]);
  });
});

describe('統計表示', () => {
  it('統計パネルを開くと集計が表示される', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, 'タスクA');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, 'タスクB');
    await openAddDetails(user);
    await user.type(screen.getByLabelText('タグ'), '買い物');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByLabelText('タスクA を完了にする'));
    expect(screen.queryByLabelText('統計情報')).not.toBeInTheDocument();
    await user.click(screen.getByLabelText('統計を表示'));
    const panel = screen.getByLabelText('統計情報');
    expect(panel).toHaveTextContent('合計 2 件');
    expect(panel).toHaveTextContent('完了率 50%');
    expect(panel).toHaveTextContent('#買い物 1 件');
    await user.click(screen.getByLabelText('統計を表示'));
    expect(screen.queryByLabelText('統計情報')).not.toBeInTheDocument();
  });
});

describe('サブタスクのスキーマ移行', () => {
  it('スキーマバージョンは4', () => {
    expect(SCHEMA_VERSION).toBe(4);
  });

  it('v2 のデータはそのまま読み込める', () => {
    const raw = JSON.stringify({
      version: 2,
      tasks: [{ id: 'a', text: '旧タスク', done: false, tags: ['x'] }],
    });
    expect(parseTasksJson(raw)).toEqual([
      { id: 'a', text: '旧タスク', done: false, tags: ['x'] },
    ]);
  });

  it('v3 のサブタスクは往復で保持される', () => {
    const tasks: Task[] = [
      {
        id: 'a',
        text: '親タスク',
        done: false,
        subtasks: [{ id: 's1', text: '子タスク', done: true }],
      },
    ];
    expect(parseTasksJson(serializeTasks(tasks))).toEqual(tasks);
  });

  it('サブタスクの形式が不正なタスクは除外される', () => {
    const raw = JSON.stringify({
      version: 3,
      tasks: [
        {
          id: 'a',
          text: '不正なタスク',
          done: false,
          subtasks: [{ id: 's1', text: '子', done: 'yes' }],
        },
      ],
    });
    expect(parseTasksJson(raw)).toEqual([]);
  });
});

describe('サブタスク操作', () => {
  it('サブタスクの追加・完了・削除と進捗表示ができる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), '旅行の準備');
    await user.click(screen.getByRole('button', { name: '追加' }));
    const toggle = screen.getByLabelText('旅行の準備 のサブタスク');
    await user.click(toggle);
    const subInput = screen.getByLabelText('旅行の準備 の新しいサブタスク');
    await user.click(screen.getByLabelText('旅行の準備 にサブタスクを追加'));
    expect(toggle).toHaveTextContent('サブタスクを追加');
    await user.type(subInput, 'パスポート確認');
    await user.click(screen.getByLabelText('旅行の準備 にサブタスクを追加'));
    await user.type(subInput, '荷物詰め{enter}');
    expect(toggle).toHaveTextContent('サブタスク（0/2）');
    await user.click(screen.getByLabelText('パスポート確認 を完了にする'));
    expect(toggle).toHaveTextContent('サブタスク（1/2）');
    await user.click(screen.getByLabelText('荷物詰め を削除'));
    expect(toggle).toHaveTextContent('サブタスク（1/1）');
    expect(screen.queryByText('荷物詰め')).not.toBeInTheDocument();
    await user.click(toggle);
    expect(screen.queryByLabelText('旅行の準備 の新しいサブタスク')).not.toBeInTheDocument();
  });

  it('繰り返しタスクの次回分ではサブタスクが未完了にリセットされる', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify({
        version: 3,
        tasks: [
          {
            id: 'r1',
            text: '週次レビュー',
            done: false,
            repeat: 'weekly',
            due: '2026-12-03',
            subtasks: [{ id: 's1', text: '資料作成', done: true }],
          },
        ],
      }),
    );
    render(<App />);
    await user.click(screen.getByLabelText('週次レビュー を完了にする'));
    const saved = parseTasksJson(localStorage.getItem('todo-app-tasks') ?? '');
    expect(saved).not.toBeNull();
    expect(saved).toHaveLength(2);
    const next = (saved ?? []).find((t) => !t.done);
    expect(next?.subtasks).toHaveLength(1);
    expect(next?.subtasks?.[0].text).toBe('資料作成');
    expect(next?.subtasks?.[0].done).toBe(false);
    // サブタスクのIDは次回分で振り直される
    expect(next?.subtasks?.[0].id).not.toBe('s1');
  });
});

describe('サブタスクの検証バリエーション', () => {
  it('サブタスクが配列でないタスクは除外される', () => {
    const raw = JSON.stringify({
      version: 3,
      tasks: [{ id: 'a', text: 'x', done: false, subtasks: 'abc' }],
    });
    expect(parseTasksJson(raw)).toEqual([]);
  });

  it('サブタスクの要素が不正なタスクは除外される', () => {
    const raw = JSON.stringify({
      version: 3,
      tasks: [
        { id: 'a', text: 'x', done: false, subtasks: [null] },
        { id: 'b', text: 'y', done: false, subtasks: [{ id: 1, text: 's', done: false }] },
      ],
    });
    expect(parseTasksJson(raw)).toEqual([]);
  });

  it('v0（配列）形式でもサブタスク付きタスクを読み込める', () => {
    const raw = JSON.stringify([
      {
        id: 'a',
        text: 'x',
        done: false,
        subtasks: [{ id: 's', text: 'sub', done: false }],
      },
    ]);
    const parsed = parseTasksJson(raw);
    expect(parsed).toHaveLength(1);
    expect(parsed?.[0].subtasks).toHaveLength(1);
  });
});

describe('エクスポート', () => {
  it('エクスポートボタンでダウンロード用URLが作られる', async () => {
    const user = userEvent.setup();
    const createUrl = vi.fn(() => 'blob:mock');
    const revokeUrl = vi.fn();
    URL.createObjectURL = createUrl;
    URL.revokeObjectURL = revokeUrl;
    render(<App />);
    await user.type(screen.getByLabelText('やること'), '書き出すタスク');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByLabelText('その他'));
    await user.click(await screen.findByRole('menuitem', { name: 'エクスポート' }));
    expect(createUrl).toHaveBeenCalledTimes(1);
    expect(revokeUrl).toHaveBeenCalledWith('blob:mock');
  });
});

describe('カバレッジ補強', () => {
  it('期限の型が不正なタスクは除外され、オブジェクトでないJSONは null', () => {
    const raw = JSON.stringify({
      version: 3,
      tasks: [{ id: 'a', text: 'x', done: false, due: 123 }],
    });
    expect(parseTasksJson(raw)).toEqual([]);
    expect(parseTasksJson('"just a string"')).toBeNull();
    expect(parseTasksJson('{"version": 3}')).toBeNull();
  });

  it('関係ないキーではショートカットは発火しない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.keyboard('x');
    expect(screen.getByLabelText('やること')).not.toHaveFocus();
    expect(screen.queryByLabelText('キーボードショートカット一覧')).not.toBeInTheDocument();
  });

  it('編集中はボタンにフォーカスがあってもショートカットは発火しない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), '編集するタスク');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByLabelText('編集するタスク を編集'));
    const cancel = screen.getByRole('button', { name: 'キャンセル' });
    cancel.focus();
    await user.keyboard('n');
    expect(screen.getByLabelText('やること')).not.toHaveFocus();
    expect(screen.getByLabelText('編集するタスク の編集')).toBeInTheDocument();
  });

  it('編集で繰り返しを設定できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('やること'), '繰り返したいタスク');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByLabelText('繰り返したいタスク を編集'));
    await user.selectOptions(screen.getByLabelText('繰り返したいタスク の繰り返しの編集'), 'weekly');
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(screen.getByText('繰り返し：毎週')).toBeInTheDocument();
  });

  it('期限順ソートでは期限なしタスクが後ろに並ぶ', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify({
        version: 3,
        tasks: [
          { id: 'a', text: '期限A', done: false, due: '2026-12-05' },
          { id: 'b', text: '期限なしB', done: false },
          { id: 'c', text: '期限なしC', done: false },
          { id: 'd', text: '期限D', done: false, due: '2026-12-01' },
        ],
      }),
    );
    render(<App />);
    await chooseSort(user, '期限順');
    const items = screen.getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining('期限D'),
      expect.stringContaining('期限A'),
      expect.stringContaining('期限なしB'),
      expect.stringContaining('期限なしC'),
    ]);
  });
});

describe('複数リストのスキーマ移行', () => {
  it('v3 のデータはデフォルトリストで読み込まれる', () => {
    const raw = JSON.stringify({
      version: 3,
      tasks: [{ id: 'a', text: '旧タスク', done: false }],
    });
    const data = parseStorageJson(raw);
    expect(data?.lists).toEqual([{ id: 'inbox', name: 'デフォルト' }]);
    expect(data?.tasks).toHaveLength(1);
  });

  it('v4 ではリストと所属が往復で保持される', () => {
    const lists = [
      { id: 'inbox', name: 'デフォルト' },
      { id: 'w1', name: '仕事' },
    ];
    const tasks: Task[] = [{ id: 'a', text: '仕事タスク', done: false, listId: 'w1' }];
    const data = parseStorageJson(serializeTasks(tasks, lists));
    expect(data?.lists).toEqual(lists);
    expect(data?.tasks).toEqual(tasks);
  });

  it('存在しないリストを指すタスクはデフォルト所属に直される', () => {
    const raw = JSON.stringify({
      version: 4,
      lists: [{ id: 'inbox', name: 'デフォルト' }],
      tasks: [{ id: 'a', text: 'x', done: false, listId: 'ghost' }],
    });
    const data = parseStorageJson(raw);
    expect(data?.tasks[0].listId).toBeUndefined();
  });

  it('リストが空・不正な場合はデフォルトリストになる', () => {
    const raw = JSON.stringify({ version: 4, lists: [{ id: 1 }], tasks: [] });
    expect(parseStorageJson(raw)?.lists).toEqual([{ id: 'inbox', name: 'デフォルト' }]);
  });

  it('listId の型が不正なタスクは除外される', () => {
    const raw = JSON.stringify({
      version: 4,
      lists: [{ id: 'inbox', name: 'デフォルト' }],
      tasks: [{ id: 'a', text: 'x', done: false, listId: 42 }],
    });
    expect(parseStorageJson(raw)?.tasks).toEqual([]);
  });
});

describe('複数リスト操作', () => {
  const addListViaUi = async (
    user: ReturnType<typeof userEvent.setup>,
    name: string,
  ) => {
    await openListManager(user);
    await user.type(screen.getByLabelText('新しいリスト名'), name);
    await user.click(screen.getByRole('button', { name: 'リストを追加' }));
  };

  it('リストを追加して切り替えるとタスクが振り分けられる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await addListViaUi(user, '仕事');
    // 追加したリストが選択された状態でタスクを追加する
    await user.type(screen.getByLabelText('やること'), '仕事タスク');
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('仕事タスク')).toBeInTheDocument();
    await user.click(screen.getByLabelText('リスト：デフォルト'));
    expect(screen.queryByText('仕事タスク')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /すべてのリスト/ }));
    expect(screen.getByText('仕事タスク')).toBeInTheDocument();
    expect(screen.getByText('仕事', { selector: 'span' })).toBeInTheDocument();
  });

  it('リスト名を変更できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await addListViaUi(user, '仕事');
    await user.click(screen.getByRole('button', { name: 'リスト名を変更' }));
    const input = screen.getByLabelText('リスト名の編集');
    await user.clear(input);
    await user.type(input, '業務');
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(screen.getByLabelText('リスト：業務')).toBeInTheDocument();
  });

  it('リストを削除するとタスクがデフォルトリストへ移る', async () => {
    const user = userEvent.setup();
    render(<App />);
    await addListViaUi(user, '買い物');
    await user.type(screen.getByLabelText('やること'), '牛乳');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.click(screen.getByRole('button', { name: 'リストを削除' }));
    expect(screen.queryByLabelText('リスト：買い物')).not.toBeInTheDocument();
    await user.click(screen.getByLabelText('リスト：デフォルト'));
    expect(screen.getByText('牛乳')).toBeInTheDocument();
  });

  it('デフォルトリストは削除できない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByLabelText('リスト：デフォルト'));
    await openListManager(user);
    expect(screen.queryByRole('button', { name: 'リストを削除' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'リスト名を変更' })).toBeInTheDocument();
  });

  it('選択中のリストは再表示後も維持される', async () => {
    const user = userEvent.setup();
    const first = render(<App />);
    await addListViaUi(user, '仕事');
    first.unmount();
    render(<App />);
    expect(screen.getByLabelText('リスト：仕事')).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('複数リスト操作の補足', () => {
  it('空の名前ではリストが追加されない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await openListManager(user);
    await user.click(screen.getByRole('button', { name: 'リストを追加' }));
    expect(screen.getAllByRole('button', { name: /リスト：/ })).toHaveLength(1);
  });

  it('リスト名変更で空にすると元の名前のままになる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await openListManager(user);
    await user.type(screen.getByLabelText('新しいリスト名'), '仕事');
    await user.click(screen.getByRole('button', { name: 'リストを追加' }));
    await user.click(screen.getByRole('button', { name: 'リスト名を変更' }));
    const input = screen.getByLabelText('リスト名の編集');
    await user.clear(input);
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(screen.getByLabelText('リスト：仕事')).toBeInTheDocument();
  });

  it('リスト名変更はEscapeでキャンセルできる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await openListManager(user);
    await user.type(screen.getByLabelText('新しいリスト名'), '仕事');
    await user.click(screen.getByRole('button', { name: 'リストを追加' }));
    await user.click(screen.getByRole('button', { name: 'リスト名を変更' }));
    await user.type(screen.getByLabelText('リスト名の編集'), '変更中{escape}');
    expect(screen.queryByLabelText('リスト名の編集')).not.toBeInTheDocument();
    expect(screen.getByLabelText('リスト：仕事')).toBeInTheDocument();
  });

  it('v4ファイルをインポートするとリストも取り込まれる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const file = new File(
      [
        JSON.stringify({
          version: 4,
          lists: [
            { id: 'inbox', name: 'デフォルト' },
            { id: 'h1', name: '趣味' },
          ],
          tasks: [{ id: 't1', text: '趣味タスク', done: false, listId: 'h1' }],
        }),
      ],
      'tasks.json',
      { type: 'application/json' },
    );
    await user.upload(screen.getByLabelText('インポート'), file);
    expect(await screen.findByLabelText('リスト：趣味')).toBeInTheDocument();
    expect(screen.getByText('趣味タスク')).toBeInTheDocument();
  });
});

describe('複数リストの読み込み補足', () => {
  it('v4データにデフォルトリストが含まれなければ補われる', () => {
    const raw = JSON.stringify({
      version: 4,
      lists: [{ id: 'w1', name: '仕事' }],
      tasks: [],
    });
    expect(parseStorageJson(raw)?.lists).toEqual([
      { id: 'inbox', name: 'デフォルト' },
      { id: 'w1', name: '仕事' },
    ]);
  });
});

describe('ピン留め', () => {
  it('ピン留めしたタスクが先頭に表示され、解除すると戻る', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, 'タスクA');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, 'タスクB');
    await user.click(screen.getByRole('button', { name: '追加' }));
    const order = () =>
      screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(order()[0]).toContain('タスクA');
    await user.click(screen.getByLabelText('タスクB をピン留め'));
    expect(order()[0]).toContain('タスクB');
    await user.click(screen.getByLabelText('タスクB のピン留めを外す'));
    expect(order()[0]).toContain('タスクA');
  });

  it('ピン留めは期限順でも先頭に表示される', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify({
        version: 4,
        lists: [{ id: 'inbox', name: 'デフォルト' }],
        tasks: [
          { id: 'a', text: '期限が早い', done: false, due: '2026-12-01' },
          { id: 'b', text: 'ピン留めタスク', done: false, due: '2026-12-20', pinned: true },
        ],
      }),
    );
    render(<App />);
    await chooseSort(user, '期限順');
    const items = screen.getAllByRole('listitem');
    expect(items[0].textContent).toContain('ピン留めタスク');
  });

  it('pinned の型が不正なタスクは除外される', () => {
    const raw = JSON.stringify({
      version: 4,
      lists: [{ id: 'inbox', name: 'デフォルト' }],
      tasks: [{ id: 'a', text: 'x', done: false, pinned: 'yes' }],
    });
    expect(parseStorageJson(raw)?.tasks).toEqual([]);
  });
});

describe('ピン留めと並び替えの境界', () => {
  const seed = () => {
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify({
        version: 4,
        lists: [{ id: 'inbox', name: 'デフォルト' }],
        tasks: [
          { id: 'a', text: 'タスクA', done: false, pinned: true },
          { id: 'b', text: 'タスクB', done: false },
          { id: 'c', text: 'タスクC', done: false },
        ],
      }),
    );
  };

  it('境界を越える移動ボタンは無効になり、境界内では動く', async () => {
    const user = userEvent.setup();
    seed();
    render(<App />);
    expect(screen.getByLabelText('タスクB を上へ')).toBeDisabled();
    expect(screen.getByLabelText('タスクA を下へ')).toBeDisabled();
    await user.click(screen.getByLabelText('タスクC を上へ'));
    const order = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(order[0]).toContain('タスクA');
    expect(order[1]).toContain('タスクC');
    expect(order[2]).toContain('タスクB');
  });

  it('境界を越えるドラッグ＆ドロップは無効', () => {
    seed();
    render(<App />);
    const items = screen.getAllByRole('listitem');
    fireEvent.dragStart(items[2]);
    fireEvent.dragOver(items[0]);
    fireEvent.drop(items[0]);
    const order = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(order[0]).toContain('タスクA');
    expect(order[2]).toContain('タスクC');
  });
});

describe('今日のタスク絞り込み', () => {
  const fmt = (d: Date): string =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  it('期限切れと今日が期限の未完了タスクだけが残る', async () => {
    const user = userEvent.setup();
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const tomorrowD = new Date(now);
    tomorrowD.setDate(now.getDate() + 1);
    localStorage.setItem(
      'todo-app-tasks',
      JSON.stringify({
        version: 4,
        lists: [{ id: 'inbox', name: 'デフォルト' }],
        tasks: [
          { id: '1', text: '期限切れタスク', done: false, due: fmt(yesterday) },
          { id: '2', text: '今日が期限のタスク', done: false, due: fmt(now) },
          { id: '3', text: '明日のタスク', done: false, due: fmt(tomorrowD) },
          { id: '4', text: '期限なしタスク', done: false },
          { id: '5', text: '完了済みの当日タスク', done: true, due: fmt(now) },
        ],
      }),
    );
    render(<App />);
    await user.click(screen.getByLabelText('今日のタスクのみ表示'));
    expect(screen.getByText('期限切れタスク')).toBeInTheDocument();
    expect(screen.getByText('今日が期限のタスク')).toBeInTheDocument();
    expect(screen.queryByText('明日のタスク')).not.toBeInTheDocument();
    expect(screen.queryByText('期限なしタスク')).not.toBeInTheDocument();
    expect(screen.queryByText('完了済みの当日タスク')).not.toBeInTheDocument();
    await user.click(screen.getByLabelText('今日のタスクのみ表示'));
    expect(screen.getByText('明日のタスク')).toBeInTheDocument();
  });
});

describe('ファーストビューの整理', () => {
  it('詳細設定は初期状態では閉じていて、開くと詳細項目を入力できる', async () => {
    const user = userEvent.setup();
    render(<App />);
    const toggle = screen.getByRole('button', { name: /詳細設定/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    // Collapse は中身をマウントしたまま隠すため、可視性で判定する
    expect(screen.getByLabelText('期限')).not.toBeVisible();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('期限')).toBeVisible();
    expect(screen.getByLabelText('優先度')).toBeInTheDocument();
    expect(screen.getByLabelText('繰り返し')).toBeInTheDocument();
    expect(screen.getByLabelText('タグ')).toBeInTheDocument();
  });

  it('詳細項目の入力途中の値は折り畳んでも保持され、入力ありと表示される', async () => {
    const user = userEvent.setup();
    render(<App />);
    await openAddDetails(user);
    await user.type(screen.getByLabelText('タグ'), '買い物');
    const toggle = screen.getByRole('button', { name: /詳細設定/ });
    await user.click(toggle);
    expect(toggle).toHaveTextContent('（入力あり）');
    await user.click(toggle);
    expect(screen.getByLabelText('タグ')).toHaveValue('買い物');
    // 保持された値のまま追加するとタグが付く
    await user.type(screen.getByLabelText('やること'), '牛乳');
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('#買い物')).toBeInTheDocument();
  });

  it('検索はアイコンから開閉でき、閉じても絞り込みは維持される', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText('やること');
    await user.type(input, '牛乳を買う');
    await user.click(screen.getByRole('button', { name: '追加' }));
    await user.type(input, '掃除する');
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.queryByLabelText('検索')).not.toBeInTheDocument();
    await openSearch(user);
    await user.type(screen.getByLabelText('検索'), '牛乳');
    expect(screen.queryByText('掃除する')).not.toBeInTheDocument();
    // 閉じてもクエリは保持され、絞り込みが続く
    await user.click(screen.getByLabelText('検索を閉じる'));
    expect(screen.queryByLabelText('検索')).not.toBeInTheDocument();
    expect(screen.queryByText('掃除する')).not.toBeInTheDocument();
    // 開き直してクリアすると絞り込みが解除される
    await openSearch(user);
    await user.click(screen.getByLabelText('検索をクリア'));
    expect(screen.getByText('掃除する')).toBeInTheDocument();
  });

  it('並び順ボタンには現在の並び順が表示される', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByLabelText(/並び順/)).toHaveTextContent('登録順');
    expect(screen.getByLabelText(/並び順/)).toHaveAttribute('aria-label', '並び順：登録順');
    await chooseSort(user, '期限順');
    expect(screen.getByLabelText(/並び順/)).toHaveTextContent('期限順');
    expect(screen.getByLabelText(/並び順/)).toHaveAttribute('aria-label', '並び順：期限順');
  });

  it('その他メニューのインポートでファイル選択が開く', async () => {
    const user = userEvent.setup();
    render(<App />);
    const fileInput = screen.getByLabelText('インポート');
    const clickSpy = vi.spyOn(fileInput, 'click');
    await user.click(screen.getByLabelText('その他'));
    await user.click(await screen.findByRole('menuitem', { name: 'インポート' }));
    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();
  });

  it('リスト管理は初期状態では閉じている', async () => {
    const user = userEvent.setup();
    render(<App />);
    const toggle = screen.getByRole('button', { name: /リストを管理/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByLabelText('新しいリスト名')).not.toBeVisible();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('新しいリスト名')).toBeVisible();
  });
});
