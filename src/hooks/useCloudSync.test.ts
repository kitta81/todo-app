import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Mock } from 'vitest';
import { useCloudSync } from './useCloudSync';
import type { AuthUser, SupabaseClientLike, UserDataRow } from '../lib/supabase';
import type { StorageData, TaskStorage } from '../domain/types';
import { defaultLists } from '../domain/types';

const testUser: AuthUser = { id: 'user-1', email: 'a@example.com' };

interface FakeClient extends SupabaseClientLike {
  fetchUserData: Mock<(userId: string) => Promise<UserDataRow | null>>;
  upsertUserData: Mock<(userId: string, row: UserDataRow) => Promise<void>>;
}

function fakeClient(): FakeClient {
  return {
    getSessionUser: vi.fn(async () => null),
    onAuthStateChange: vi.fn(() => () => undefined),
    signInWithGoogle: vi.fn(async () => undefined),
    signOut: vi.fn(async () => undefined),
    fetchUserData: vi.fn(async () => null),
    upsertUserData: vi.fn(async () => undefined),
  } as FakeClient;
}

function storageData(
  tasks: StorageData['tasks'],
  updatedAt: string | null,
): StorageData {
  return { tasks, lists: defaultLists(), updatedAt };
}

function remoteRow(tasks: TaskStorage['tasks'], updatedAt: string): UserDataRow {
  return {
    schemaVersion: 5,
    data: { version: 5, tasks, lists: defaultLists(), updatedAt },
    updatedAt,
  };
}

const localTask = { id: 'a', text: 'ローカルのタスク', done: false };
const remoteTask = { id: 'b', text: 'クラウドのタスク', done: false };

function baseProps(client: FakeClient) {
  return {
    user: testUser,
    client,
    data: storageData([localTask], '2026-12-02T00:00:00.000Z'),
    onAdoptRemote: vi.fn(),
  };
}

beforeEach(() => {
  vi.useRealTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useCloudSync の初回同期', () => {
  it('未ログインなら何もしない', async () => {
    const client = fakeClient();
    renderHook(() =>
      useCloudSync({ user: null, client, data: storageData([localTask], null), onAdoptRemote: vi.fn() }),
    );
    await act(async () => undefined);
    expect(client.fetchUserData).not.toHaveBeenCalled();
  });

  it('クラウドが空ならローカルのデータがアップロードされる', async () => {
    const client = fakeClient();
    const props = baseProps(client);
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(client.upsertUserData).toHaveBeenCalled());
    const [userId, row] = client.upsertUserData.mock.calls[0];
    expect(userId).toBe('user-1');
    expect(row.schemaVersion).toBe(5);
    expect(row.updatedAt).toBe('2026-12-02T00:00:00.000Z');
    expect(row.data.tasks).toEqual([localTask]);
    expect(props.onAdoptRemote).not.toHaveBeenCalled();
  });

  it('クラウドの方が新しければクラウドのデータが取り込まれる', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteTask], '2026-12-03T00:00:00.000Z'));
    const props = baseProps(client);
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(props.onAdoptRemote).toHaveBeenCalled());
    const [data] = (props.onAdoptRemote as Mock).mock.calls[0] as [StorageData];
    expect(data.tasks).toEqual([remoteTask]);
    expect(data.updatedAt).toBe('2026-12-03T00:00:00.000Z');
    expect(client.upsertUserData).not.toHaveBeenCalled();
  });

  it('ローカルの方が新しければローカルがアップロードされる', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteTask], '2026-12-01T00:00:00.000Z'));
    const props = baseProps(client);
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(client.upsertUserData).toHaveBeenCalled());
    expect(props.onAdoptRemote).not.toHaveBeenCalled();
  });

  it('更新日時が一致すれば何もしない', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteTask], '2026-12-02T00:00:00.000Z'));
    const props = baseProps(client);
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(client.fetchUserData).toHaveBeenCalled());
    await act(async () => undefined);
    expect(client.upsertUserData).not.toHaveBeenCalled();
    expect(props.onAdoptRemote).not.toHaveBeenCalled();
  });

  it('ローカルが空ならクラウドのデータが取り込まれる', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteTask], '2026-12-01T00:00:00.000Z'));
    const props = { ...baseProps(client), data: storageData([], null) };
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(props.onAdoptRemote).toHaveBeenCalled());
  });

  it('更新日時がないローカルデータの初回アップロードでは、アップロードした日時が刻まれる', async () => {
    const client = fakeClient();
    const props = { ...baseProps(client), data: storageData([localTask], null) };
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(client.upsertUserData).toHaveBeenCalled());
    expect(props.onAdoptRemote).toHaveBeenCalled();
    const [adopted] = (props.onAdoptRemote as Mock).mock.calls[0] as [StorageData];
    expect(adopted.tasks).toEqual([localTask]);
    expect(adopted.updatedAt).not.toBeNull();
    const [, row] = client.upsertUserData.mock.calls[0];
    expect(row.updatedAt).toBe(adopted.updatedAt);
  });

  it('クラウドのデータを解釈できない場合は、どちらにも触らず同期を中止する', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue({
      schemaVersion: 99,
      data: { version: 99, tasks: [] },
      updatedAt: '2026-12-01T00:00:00.000Z',
    });
    const props = baseProps(client);
    renderHook(() => useCloudSync(props));
    await waitFor(() => expect(client.fetchUserData).toHaveBeenCalled());
    await act(async () => undefined);
    expect(client.upsertUserData).not.toHaveBeenCalled();
    expect(props.onAdoptRemote).not.toHaveBeenCalled();
  });

  it('クラウドの取得に失敗しても例外にならず、ローカルはそのまま使える', async () => {
    const client = fakeClient();
    client.fetchUserData.mockRejectedValue(new Error('network error'));
    const props = baseProps(client);
    const { result } = renderHook(() => useCloudSync(props));
    await waitFor(() => expect(client.fetchUserData).toHaveBeenCalled());
    await act(async () => undefined);
    expect(result.current.conflict).toBeNull();
    expect(client.upsertUserData).not.toHaveBeenCalled();
    expect(props.onAdoptRemote).not.toHaveBeenCalled();
  });

  it('更新日時が比較できない場合は競合になり、解決するまで何もしない', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteTask], '2026-12-01T00:00:00.000Z'));
    const props = { ...baseProps(client), data: storageData([localTask], null) };
    const { result } = renderHook(() => useCloudSync(props));
    await waitFor(() => expect(result.current.conflict).not.toBeNull());
    expect(client.upsertUserData).not.toHaveBeenCalled();
    expect(props.onAdoptRemote).not.toHaveBeenCalled();
  });

  it('競合でクラウドを選ぶとクラウドのデータが取り込まれる', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteTask], '2026-12-01T00:00:00.000Z'));
    const props = { ...baseProps(client), data: storageData([localTask], null) };
    const { result } = renderHook(() => useCloudSync(props));
    await waitFor(() => expect(result.current.conflict).not.toBeNull());
    act(() => {
      result.current.resolveConflict('remote');
    });
    expect(result.current.conflict).toBeNull();
    expect(props.onAdoptRemote).toHaveBeenCalled();
    const [data] = (props.onAdoptRemote as Mock).mock.calls[0] as [StorageData];
    expect(data.tasks).toEqual([remoteTask]);
    expect(data.updatedAt).toBe('2026-12-01T00:00:00.000Z');
  });

  it('競合でローカルを選ぶとローカルのデータがアップロードされる', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteTask], '2026-12-01T00:00:00.000Z'));
    const props = { ...baseProps(client), data: storageData([localTask], null) };
    const { result } = renderHook(() => useCloudSync(props));
    await waitFor(() => expect(result.current.conflict).not.toBeNull());
    await act(async () => {
      result.current.resolveConflict('local');
    });
    expect(result.current.conflict).toBeNull();
    expect(client.upsertUserData).toHaveBeenCalled();
    // クラウドのデータが取り込まれていないこと（adopt が呼ばれてもローカルのデータであること）
    const adoptCalls = (props.onAdoptRemote as Mock).mock.calls as [StorageData][];
    for (const [adopted] of adoptCalls) {
      expect(adopted.tasks).not.toEqual([remoteTask]);
    }
  });

  it('競合解決のアップロードに失敗した場合は、同期済み扱いにならず再送される', async () => {
    vi.useFakeTimers();
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteTask], '2026-12-01T00:00:00.000Z'));
    client.upsertUserData.mockRejectedValueOnce(new Error('network error'));
    const props = { ...baseProps(client), data: storageData([localTask], null) };
    const { result, rerender } = renderHook((p) => useCloudSync(p), { initialProps: props });
    await act(async () => undefined);
    expect(result.current.conflict).not.toBeNull();
    await act(async () => {
      result.current.resolveConflict('local');
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // 失敗したので同期済み扱いにならず、刻まれた更新日時を持つデータへの変化で再送される
    const adopted = (props.onAdoptRemote as Mock).mock.calls[0][0] as StorageData;
    rerender({ ...props, data: adopted });
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(2);
  });
});

describe('useCloudSync のログイン中の保存', () => {
  it('初回同期後の変更はデバウンスしてクラウドへ保存される', async () => {
    vi.useFakeTimers();
    const client = fakeClient();
    const props = baseProps(client);
    const { rerender } = renderHook((p) => useCloudSync(p), { initialProps: props });
    // 初回同期（アップロード）の完了を待つ
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    client.upsertUserData.mockClear();
    // ローカルを変更する
    const changed = {
      ...props,
      data: storageData([localTask, { id: 'c', text: '追加したタスク', done: false }], '2026-12-02T01:00:00.000Z'),
    };
    rerender(changed);
    // デバウンス中はまだ送られない
    expect(client.upsertUserData).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    const [, row] = client.upsertUserData.mock.calls[0];
    expect(row.updatedAt).toBe('2026-12-02T01:00:00.000Z');
    expect(row.data.tasks).toHaveLength(2);
  });

  it('クラウドから取り込んだデータはそのまま送り返されない', async () => {
    vi.useFakeTimers();
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteTask], '2026-12-03T00:00:00.000Z'));
    const props = baseProps(client);
    const { rerender } = renderHook((p) => useCloudSync(p), { initialProps: props });
    await act(async () => undefined);
    expect(props.onAdoptRemote).toHaveBeenCalled();
    // 取り込みを反映した状態（同じ更新日時）へ更新しても、保存は走らない
    rerender({ ...props, data: storageData([remoteTask], '2026-12-03T00:00:00.000Z') });
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).not.toHaveBeenCalled();
  });

  it('連続した変更の保存は直列化され、古い保存は新しい保存を追い越さない', async () => {
    vi.useFakeTimers();
    const client = fakeClient();
    const pendingResolves: (() => void)[] = [];
    client.upsertUserData.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          pendingResolves.push(resolve);
        }),
    );
    const props = baseProps(client);
    const { rerender } = renderHook((p) => useCloudSync(p), { initialProps: props });
    // 初回同期（アップロード）の完了を待つ
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    pendingResolves[0]();
    await act(async () => undefined);
    client.upsertUserData.mockClear();
    pendingResolves.length = 0;
    // 変更1。保存が始まるが、クラウドへの書き込みはまだ終わらない
    rerender({ ...props, data: storageData([localTask], '2026-12-02T01:00:00.000Z') });
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // 変更2。先の保存が終わるまで、次の保存は始まらない
    rerender({
      ...props,
      data: storageData(
        [localTask, { id: 'c', text: '追加したタスク', done: false }],
        '2026-12-02T02:00:00.000Z',
      ),
    });
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // 先の保存が終わると、次の保存が走る。クラウドに残るのは最新のデータ
    pendingResolves[0]();
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalledTimes(2);
    const [, row] = client.upsertUserData.mock.calls[1];
    expect(row.updatedAt).toBe('2026-12-02T02:00:00.000Z');
    expect(row.data.tasks).toHaveLength(2);
  });

  it('競合解決の保存はデバウンス保存と同じキューで順番に実行される', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteTask], '2026-12-01T00:00:00.000Z'));
    const pendingResolves: (() => void)[] = [];
    client.upsertUserData.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          pendingResolves.push(resolve);
        }),
    );
    const props = { ...baseProps(client), data: storageData([localTask], null) };
    const { result, rerender } = renderHook((p) => useCloudSync(p), { initialProps: props });
    await waitFor(() => expect(result.current.conflict).not.toBeNull());
    // waitFor は実タイマーで待つため、競合の出現を確認してから fake タイマーに切り替える
    vi.useFakeTimers();
    await act(async () => {
      result.current.resolveConflict('local');
    });
    // 競合解決の保存が始まるが、クラウドへの書き込みはまだ終わらない
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // その直後のローカル変更の保存は、競合解決の保存が終わるまで始まらない
    rerender({
      ...props,
      data: storageData(
        [localTask, { id: 'c', text: '追加したタスク', done: false }],
        '2026-12-02T02:00:00.000Z',
      ),
    });
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // 競合解決の保存が終わると、次の保存が走る
    pendingResolves[0]();
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalledTimes(2);
    const [, row] = client.upsertUserData.mock.calls[1];
    expect(row.updatedAt).toBe('2026-12-02T02:00:00.000Z');
  });

  it('初回同期のアップロード中に変更しても、デバウンス保存はアップロードの後で実行される', async () => {
    vi.useFakeTimers();
    const client = fakeClient();
    const pendingResolves: (() => void)[] = [];
    client.upsertUserData.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          pendingResolves.push(resolve);
        }),
    );
    const props = baseProps(client);
    const { rerender } = renderHook((p) => useCloudSync(p), { initialProps: props });
    // 初回同期のアップロードが始まるが、まだ終わらない
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // その間にローカルを変更しても、デバウンス保存はアップロードの後になる
    rerender({
      ...props,
      data: storageData(
        [localTask, { id: 'c', text: '追加したタスク', done: false }],
        '2026-12-02T01:00:00.000Z',
      ),
    });
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // アップロードが終わると、デバウンス保存が走る
    pendingResolves[0]();
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalledTimes(2);
    const [, row] = client.upsertUserData.mock.calls[1];
    expect(row.updatedAt).toBe('2026-12-02T01:00:00.000Z');
    expect(row.data.tasks).toHaveLength(2);
  });

  it('保存の実行時にユーザーが切り替わっていたら、その保存はスキップされる', async () => {
    vi.useFakeTimers();
    const client = fakeClient();
    client.fetchUserData.mockResolvedValueOnce(null);
    client.fetchUserData.mockResolvedValue(
      remoteRow([remoteTask], '2026-12-02T02:00:00.000Z'),
    );
    const pendingResolves: (() => void)[] = [];
    client.upsertUserData.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          pendingResolves.push(resolve);
        }),
    );
    const user2: AuthUser = { id: 'user-2', email: 'b@example.com' };
    const props = baseProps(client);
    const { rerender } = renderHook((p) => useCloudSync(p), { initialProps: props });
    // 初回同期（アップロード）の完了を待つ
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    pendingResolves[0]();
    await act(async () => undefined);
    client.upsertUserData.mockClear();
    pendingResolves.length = 0;
    // 変更1の保存が始まるが、クラウドへの書き込みはまだ終わらない
    rerender({ ...props, data: storageData([localTask], '2026-12-02T01:00:00.000Z') });
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // 変更2の保存がキューに積まれる
    rerender({
      ...props,
      data: storageData(
        [localTask, { id: 'c', text: '追加したタスク', done: false }],
        '2026-12-02T02:00:00.000Z',
      ),
    });
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // ユーザーが切り替わる（クラウドのデータはローカルと同じ更新日時で、取り込みは発生しない）
    rerender({
      ...props,
      user: user2,
      data: storageData(
        [localTask, { id: 'c', text: '追加したタスク', done: false }],
        '2026-12-02T02:00:00.000Z',
      ),
    });
    await act(async () => undefined);
    expect(client.fetchUserData).toHaveBeenCalledTimes(2);
    // 先の保存が終わっても、古いユーザーの保存は実行されない
    pendingResolves[0]();
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
  });

  it('競合解決で保存済みのスタンプは、デバウンス保存では二重に送られない', async () => {
    const client = fakeClient();
    client.fetchUserData.mockResolvedValue(remoteRow([remoteTask], '2026-12-01T00:00:00.000Z'));
    const pendingResolves: (() => void)[] = [];
    client.upsertUserData.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          pendingResolves.push(resolve);
        }),
    );
    const props = { ...baseProps(client), data: storageData([localTask], null) };
    const { result, rerender } = renderHook((p) => useCloudSync(p), { initialProps: props });
    await waitFor(() => expect(result.current.conflict).not.toBeNull());
    vi.useFakeTimers();
    await act(async () => {
      result.current.resolveConflict('local');
    });
    // 競合解決の保存が始まるが、クラウドへの書き込みはまだ終わらない
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // 解決で刻まれた更新日時のデータへ更新し、デバウンス保存をキューに積む
    const adopted = (props.onAdoptRemote as Mock).mock.calls[0][0] as StorageData;
    rerender({ ...props, data: adopted });
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // 競合解決の保存が終わると、同じスタンプのデバウンス保存はスキップされる
    pendingResolves[0]();
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
  });
});

describe('useCloudSync の初回同期のキャンセル', () => {
  it('取得に失敗してキャンセル済みの場合は、同期済みユーザー情報をリセットしない', async () => {
    const client = fakeClient();
    const fetchResolvers: {
      resolve: (row: UserDataRow | null) => void;
      reject: (err: Error) => void;
    }[] = [];
    client.fetchUserData.mockImplementation(
      () =>
        new Promise<UserDataRow | null>((resolve, reject) => {
          fetchResolvers.push({ resolve, reject });
        }),
    );
    const user2: AuthUser = { id: 'user-2', email: 'b@example.com' };
    const props = baseProps(client);
    const { rerender } = renderHook((p) => useCloudSync(p), { initialProps: props });
    // ユーザーが切り替わり、最初の取得はキャンセルされる
    rerender({ ...props, user: user2 });
    expect(client.fetchUserData).toHaveBeenCalledTimes(2);
    // キャンセル済みの取得が失敗しても、切り替え後の同期状態は壊れない
    fetchResolvers[0].reject(new Error('network error'));
    await act(async () => undefined);
    fetchResolvers[1].resolve(null);
    await act(async () => undefined);
    expect(client.upsertUserData).toHaveBeenCalledTimes(1);
    // 同じユーザーの別オブジェクトで再レンダーしても、初回同期はやり直されない
    rerender({ ...props, user: { ...user2 } });
    await act(async () => undefined);
    expect(client.fetchUserData).toHaveBeenCalledTimes(2);
  });
});
