import { describe, expect, it } from 'vitest';
import { SITES, decideAction, describeResult, findOpenIssueForSite, isUp } from './check.mjs';

const todoApp = { name: 'todo-app', url: 'https://kitta81.github.io/todo-app/' };
const checkedAt = '2026-12-05T01:00:00Z';

const upResult = { status: 200, error: null };
const downResult = { status: 503, error: null };
const timeoutResult = { status: null, error: 'timeout' };

const openIssueForTodoApp = {
  number: 123,
  title: '[uptime] todo-app (https://kitta81.github.io/todo-app/) が応答していません: HTTP 503',
};

describe('SITES', () => {
  it('監視対象は公開サイト3つである', () => {
    expect(SITES).toEqual([
      { name: 'todo-app', url: 'https://kitta81.github.io/todo-app/' },
      { name: 'muse-showcase', url: 'https://kitta81.github.io/muse-showcase/' },
      { name: 'todo-dev-dashboard', url: 'https://kitta81.github.io/todo-dev-dashboard/' },
    ]);
  });
});

describe('isUp', () => {
  it('HTTP 200 は正常と判定する', () => {
    expect(isUp(upResult)).toBe(true);
  });

  it('HTTP 200 以外（503・404・301）はダウンと判定する', () => {
    expect(isUp(downResult)).toBe(false);
    expect(isUp({ status: 404, error: null })).toBe(false);
    expect(isUp({ status: 301, error: null })).toBe(false);
  });

  it('ステータスが取れない場合（タイムアウト・接続エラー）はダウンと判定する', () => {
    expect(isUp(timeoutResult)).toBe(false);
    expect(isUp({ status: null, error: 'curl exit 6' })).toBe(false);
  });
});

describe('describeResult', () => {
  it('ステータスがある場合は HTTP コードで表す', () => {
    expect(describeResult(upResult)).toBe('HTTP 200');
    expect(describeResult(downResult)).toBe('HTTP 503');
  });

  it('タイムアウトはその旨を表す', () => {
    expect(describeResult(timeoutResult)).toBe('タイムアウト（15秒）');
  });

  it('接続エラーは curl の終了コードとともに表す', () => {
    expect(describeResult({ status: null, error: 'curl exit 6' })).toBe('接続エラー（curl exit 6）');
  });
});

describe('findOpenIssueForSite', () => {
  it('タイトルにサイトの URL を含む open Issue を返す', () => {
    expect(findOpenIssueForSite([openIssueForTodoApp], todoApp)).toEqual(openIssueForTodoApp);
  });

  it('対象サイトの Issue が無ければ null を返す', () => {
    expect(findOpenIssueForSite([], todoApp)).toBeNull();
    expect(
      findOpenIssueForSite(
        [{ number: 9, title: '[uptime] muse-showcase (https://kitta81.github.io/muse-showcase/) が応答していません: HTTP 500' }],
        todoApp,
      ),
    ).toBeNull();
  });
});

describe('decideAction', () => {
  it('ダウンしていて open Issue が無ければ、Issue を新規作成する', () => {
    const action = decideAction({ site: todoApp, result: downResult, openIssue: null, checkedAt });
    expect(action.type).toBe('create');
    expect(action.labels).toEqual(['uptime']);
    // タイトルにはサイト名・URL・状態が含まれ、後の実行で同じサイトの Issue を照合できる
    expect(action.title).toContain('todo-app');
    expect(action.title).toContain('https://kitta81.github.io/todo-app/');
    expect(action.title).toContain('HTTP 503');
    expect(action.body).toContain('https://kitta81.github.io/todo-app/');
    expect(action.body).toContain('HTTP 503');
    expect(action.body).toContain(checkedAt);
  });

  it('タイムアウトでダウンした場合も、状態がタイムアウトとして Issue を作る', () => {
    const action = decideAction({ site: todoApp, result: timeoutResult, openIssue: null, checkedAt });
    expect(action.type).toBe('create');
    expect(action.title).toContain('タイムアウト（15秒）');
  });

  it('ダウンしていても open Issue が既にあれば、何もしない', () => {
    const action = decideAction({
      site: todoApp,
      result: downResult,
      openIssue: openIssueForTodoApp,
      checkedAt,
    });
    expect(action).toEqual({ type: 'none' });
  });

  it('正常で open Issue があれば、復旧コメントを付けてクローズする', () => {
    const action = decideAction({
      site: todoApp,
      result: upResult,
      openIssue: openIssueForTodoApp,
      checkedAt,
    });
    expect(action.type).toBe('close');
    expect(action.issueNumber).toBe(123);
    expect(action.comment).toContain('復旧');
    expect(action.comment).toContain(checkedAt);
  });

  it('正常で open Issue が無ければ、何もしない', () => {
    const action = decideAction({ site: todoApp, result: upResult, openIssue: null, checkedAt });
    expect(action).toEqual({ type: 'none' });
  });
});
