import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useAuth } from './useAuth';
import type { AuthUser, SupabaseClientLike } from '../lib/supabase';

const { isConfiguredMock, loadClientMock } = vi.hoisted(() => ({
  isConfiguredMock: vi.fn(),
  loadClientMock: vi.fn(),
}));
vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: isConfiguredMock,
  loadSupabaseClient: loadClientMock,
}));

const testUser: AuthUser = { id: 'user-1', email: 'a@example.com' };

// SupabaseClientLike のフェイク。認証状態の変化を emit で再現できる
function fakeClient(initialUser: AuthUser | null) {
  let callback: ((user: AuthUser | null) => void) | null = null;
  const client: SupabaseClientLike & { emit: (user: AuthUser | null) => void } = {
    getSessionUser: async () => initialUser,
    onAuthStateChange: (cb) => {
      callback = cb;
      return () => {
        callback = null;
      };
    },
    signInWithGoogle: vi.fn(async () => undefined),
    signOut: vi.fn(async () => {
      callback?.(null);
    }),
    fetchUserData: vi.fn(async () => null),
    upsertUserData: vi.fn(async () => undefined),
    emit: (user) => callback?.(user),
  };
  return client;
}

beforeEach(() => {
  isConfiguredMock.mockReset();
  loadClientMock.mockReset();
});

describe('useAuth', () => {
  it('未設定の場合はログイン機能が無効で、クライアントも読み込まれない', async () => {
    isConfiguredMock.mockReturnValue(false);
    const { result } = renderHook(() => useAuth());
    expect(result.current.configured).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.loading).toBe(false);
    await act(async () => undefined);
    expect(loadClientMock).not.toHaveBeenCalled();
  });

  it('設定済みでセッションがあればユーザーが返る', async () => {
    isConfiguredMock.mockReturnValue(true);
    loadClientMock.mockResolvedValue(fakeClient(testUser));
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.user).toEqual(testUser));
    expect(result.current.configured).toBe(true);
    expect(result.current.loading).toBe(false);
  });

  it('設定済みでセッションがなければユーザーは null', async () => {
    isConfiguredMock.mockReturnValue(true);
    loadClientMock.mockResolvedValue(fakeClient(null));
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
  });

  it('認証状態の変化がユーザーに反映される', async () => {
    isConfiguredMock.mockReturnValue(true);
    const client = fakeClient(null);
    loadClientMock.mockResolvedValue(client);
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => {
      client.emit(testUser);
    });
    expect(result.current.user).toEqual(testUser);
    act(() => {
      client.emit(null);
    });
    expect(result.current.user).toBeNull();
  });

  it('signIn と signOut がクライアントへ委譲される', async () => {
    isConfiguredMock.mockReturnValue(true);
    const client = fakeClient(testUser);
    loadClientMock.mockResolvedValue(client);
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.user).toEqual(testUser));
    await act(async () => {
      await result.current.signOut();
    });
    expect(client.signOut).toHaveBeenCalled();
    expect(result.current.user).toBeNull();
    await act(async () => {
      await result.current.signIn();
    });
    expect(client.signInWithGoogle).toHaveBeenCalled();
  });

  it('設定済みでもクライアントが取得できなければ未ログインのままになる', async () => {
    isConfiguredMock.mockReturnValue(true);
    loadClientMock.mockResolvedValue(null);
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
  });

  it('クライアント取得が例外で失敗しても読み込み中が解除され、未ログインのままになる', async () => {
    isConfiguredMock.mockReturnValue(true);
    loadClientMock.mockRejectedValue(new Error('load failed'));
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
  });

  it('signIn の失敗は例外として伝播しない', async () => {
    isConfiguredMock.mockReturnValue(true);
    const client = fakeClient(null);
    client.signInWithGoogle = vi.fn(async () => {
      throw new Error('oauth failed');
    });
    loadClientMock.mockResolvedValue(client);
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await expect(
      act(async () => {
        await result.current.signIn();
      }),
    ).resolves.not.toThrow();
  });
});
