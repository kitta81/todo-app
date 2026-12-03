import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { TaskStorage } from '../domain/types';

const { createClientMock } = vi.hoisted(() => ({ createClientMock: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient: createClientMock }));

interface FakeSdkState {
  sessionUser: { id: string; email?: string } | null;
  row: unknown;
  upsertArgs: unknown;
  oauthArgs: { provider: string; options?: { redirectTo?: string } } | null;
  signedOut: boolean;
  authCallback: ((event: string, session: { user: { id: string; email?: string } } | null) => void) | null;
  unsubscribed: boolean;
}

// supabase-js の最小限のフェイク。テストごとに状態を持てるよう関数で作る
function fakeSdkClient() {
  const state: FakeSdkState = {
    sessionUser: null,
    row: null,
    upsertArgs: null,
    oauthArgs: null,
    signedOut: false,
    authCallback: null,
    unsubscribed: false,
  };
  const client = {
    auth: {
      getSession: async () => ({
        data: { session: state.sessionUser ? { user: state.sessionUser } : null },
      }),
      onAuthStateChange: (
        cb: (event: string, session: { user: { id: string; email?: string } } | null) => void,
      ) => {
        state.authCallback = cb;
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                state.unsubscribed = true;
              },
            },
          },
        };
      },
      signInWithOAuth: async (args: FakeSdkState['oauthArgs']) => {
        state.oauthArgs = args;
        return {};
      },
      signOut: async () => {
        state.signedOut = true;
        return {};
      },
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: state.row, error: null }),
        }),
      }),
      upsert: async (values: unknown, options: unknown) => {
        state.upsertArgs = { values, options };
        return { error: null };
      },
    }),
  };
  return { client, state };
}

beforeEach(() => {
  vi.resetModules();
  createClientMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('Supabase クライアント基盤', () => {
  it('環境変数が未設定なら未設定扱いで、クライアントは作られない', async () => {
    const mod = await import('./supabase');
    expect(mod.isSupabaseConfigured()).toBe(false);
    await expect(mod.loadSupabaseClient()).resolves.toBeNull();
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('環境変数が片方だけでも未設定扱いになる', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    const mod = await import('./supabase');
    expect(mod.isSupabaseConfigured()).toBe(false);
    await expect(mod.loadSupabaseClient()).resolves.toBeNull();
  });

  it('環境変数が設定されていれば、URL と公開キーでクライアントが作られる', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
    const { client } = fakeSdkClient();
    createClientMock.mockReturnValue(client);
    const mod = await import('./supabase');
    expect(mod.isSupabaseConfigured()).toBe(true);
    const loaded = await mod.loadSupabaseClient();
    expect(loaded).not.toBeNull();
    expect(createClientMock).toHaveBeenCalledWith('https://example.supabase.co', 'anon-key');
    // 2回目以降はキャッシュされ、createClient は増えない
    await mod.loadSupabaseClient();
    expect(createClientMock).toHaveBeenCalledTimes(1);
  });

  it('セッションのユーザーが AuthUser に変換される', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
    const { client, state } = fakeSdkClient();
    state.sessionUser = { id: 'user-1', email: 'a@example.com' };
    createClientMock.mockReturnValue(client);
    const mod = await import('./supabase');
    const loaded = await mod.loadSupabaseClient();
    await expect(loaded?.getSessionUser()).resolves.toEqual({
      id: 'user-1',
      email: 'a@example.com',
    });
  });

  it('セッションがなければ getSessionUser は null', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
    const { client } = fakeSdkClient();
    createClientMock.mockReturnValue(client);
    const mod = await import('./supabase');
    const loaded = await mod.loadSupabaseClient();
    await expect(loaded?.getSessionUser()).resolves.toBeNull();
  });

  it('Google ログインは provider とリダイレクト先を指定して呼ばれる', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
    const { client, state } = fakeSdkClient();
    createClientMock.mockReturnValue(client);
    const mod = await import('./supabase');
    const loaded = await mod.loadSupabaseClient();
    await loaded?.signInWithGoogle();
    expect(state.oauthArgs?.provider).toBe('google');
    // リダイレクト先は「現在のオリジン + アプリのベースパス」で組み立てられる
    expect(state.oauthArgs?.options?.redirectTo).toBe(
      window.location.origin + import.meta.env.BASE_URL,
    );
  });

  it('認証状態の変化が AuthUser に変換されて伝わり、購読解除もできる', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
    const { client, state } = fakeSdkClient();
    createClientMock.mockReturnValue(client);
    const mod = await import('./supabase');
    const loaded = await mod.loadSupabaseClient();
    const received: unknown[] = [];
    const unsubscribe = loaded?.onAuthStateChange((user) => received.push(user));
    state.authCallback?.('SIGNED_IN', { user: { id: 'user-9', email: 'b@example.com' } });
    state.authCallback?.('SIGNED_OUT', null);
    expect(received).toEqual([{ id: 'user-9', email: 'b@example.com' }, null]);
    unsubscribe?.();
    expect(state.unsubscribed).toBe(true);
  });

  it('signOut が SDK へ委譲される', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
    const { client, state } = fakeSdkClient();
    createClientMock.mockReturnValue(client);
    const mod = await import('./supabase');
    const loaded = await mod.loadSupabaseClient();
    await loaded?.signOut();
    expect(state.signedOut).toBe(true);
  });

  it('クライアント生成に失敗した場合は null が返り、次回の呼び出しで再試行できる', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
    createClientMock.mockImplementation(() => {
      throw new Error('network error');
    });
    const mod = await import('./supabase');
    await expect(mod.loadSupabaseClient()).resolves.toBeNull();
    // 失敗がキャッシュされず、復帰後の再試行で成功する
    const { client } = fakeSdkClient();
    createClientMock.mockReturnValue(client);
    await expect(mod.loadSupabaseClient()).resolves.not.toBeNull();
  });

  it('user_data の行が UserDataRow に変換され、ない場合は null', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
    const { client, state } = fakeSdkClient();
    const data: TaskStorage = { version: 5, tasks: [], lists: [], updatedAt: '2026-12-01T00:00:00.000Z' };
    state.row = { schema_version: 5, data, updated_at: '2026-12-01T00:00:00.000Z' };
    createClientMock.mockReturnValue(client);
    const mod = await import('./supabase');
    const loaded = await mod.loadSupabaseClient();
    await expect(loaded?.fetchUserData('user-1')).resolves.toEqual({
      schemaVersion: 5,
      data,
      updatedAt: '2026-12-01T00:00:00.000Z',
    });
    state.row = null;
    await expect(loaded?.fetchUserData('user-1')).resolves.toBeNull();
  });

  it('upsertUserData は user_id をキーに列名へ変換して保存する', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
    const { client, state } = fakeSdkClient();
    createClientMock.mockReturnValue(client);
    const mod = await import('./supabase');
    const loaded = await mod.loadSupabaseClient();
    const data: TaskStorage = { version: 5, tasks: [], lists: [] };
    await loaded?.upsertUserData('user-1', {
      schemaVersion: 5,
      data,
      updatedAt: '2026-12-02T00:00:00.000Z',
    });
    expect(state.upsertArgs).toEqual({
      values: {
        user_id: 'user-1',
        schema_version: 5,
        data,
        updated_at: '2026-12-02T00:00:00.000Z',
      },
      options: { onConflict: 'user_id' },
    });
  });
});
