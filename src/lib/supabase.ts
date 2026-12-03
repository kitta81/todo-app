import type { TaskStorage } from '../domain/types';

// Supabase への接続基盤。接続情報（URL と公開キー）は環境変数で注入し、
// 未設定ならログイン機能自体を無効化する（現行のゲスト動作のまま）。
// supabase-js は動的 import で、ログイン操作・認証確認のときにだけ読み込む（design.md §7.1）

export interface AuthUser {
  id: string;
  email: string | null;
}

export interface UserDataRow {
  schemaVersion: number;
  data: TaskStorage;
  updatedAt: string;
}

// アプリ側が使う最小限のインターフェース。テストではこの形のフェイクに差し替える
export interface SupabaseClientLike {
  getSessionUser(): Promise<AuthUser | null>;
  onAuthStateChange(callback: (user: AuthUser | null) => void): () => void;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
  fetchUserData(userId: string): Promise<UserDataRow | null>;
  upsertUserData(userId: string, row: UserDataRow): Promise<void>;
}

// supabase-js 側のうち、このモジュールが使う部分だけの構造的な型
interface SdkUser {
  id: string;
  email?: string;
}

interface SdkSession {
  user: SdkUser;
}

interface SdkUserDataRow {
  schema_version: number;
  data: TaskStorage;
  updated_at: string;
}

interface SdkClient {
  auth: {
    getSession(): Promise<{ data: { session: SdkSession | null } }>;
    onAuthStateChange(
      callback: (event: string, session: SdkSession | null) => void,
    ): { data: { subscription: { unsubscribe(): void } } };
    signInWithOAuth(args: {
      provider: string;
      options?: { redirectTo?: string };
    }): Promise<unknown>;
    signOut(): Promise<unknown>;
  };
  from(table: string): {
    select(columns: string): {
      eq(
        column: string,
        value: string,
      ): { maybeSingle(): Promise<{ data: unknown; error: unknown }> };
    };
    upsert(
      values: Record<string, unknown>,
      options: { onConflict: string },
    ): Promise<{ error: unknown }>;
  };
}

function readConfig(): { url: string; anonKey: string } | null {
  const url: unknown = import.meta.env.VITE_SUPABASE_URL;
  const anonKey: unknown = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (typeof url !== 'string' || url === '') return null;
  if (typeof anonKey !== 'string' || anonKey === '') return null;
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return readConfig() !== null;
}

function toAuthUser(user: SdkUser | null | undefined): AuthUser | null {
  if (!user) return null;
  return { id: user.id, email: user.email ?? null };
}

function wrapClient(sdk: SdkClient): SupabaseClientLike {
  return {
    async getSessionUser() {
      const { data } = await sdk.auth.getSession();
      return toAuthUser(data.session?.user);
    },
    onAuthStateChange(callback) {
      const { data } = sdk.auth.onAuthStateChange((_event, session) => {
        callback(toAuthUser(session?.user));
      });
      return () => data.subscription.unsubscribe();
    },
    async signInWithGoogle() {
      await sdk.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin + import.meta.env.BASE_URL },
      });
    },
    async signOut() {
      await sdk.auth.signOut();
    },
    async fetchUserData(userId) {
      const { data, error } = await sdk
        .from('user_data')
        .select('schema_version, data, updated_at')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      if (data === null) return null;
      const row = data as SdkUserDataRow;
      return { schemaVersion: row.schema_version, data: row.data, updatedAt: row.updated_at };
    },
    async upsertUserData(userId, row) {
      const { error } = await sdk.from('user_data').upsert(
        {
          user_id: userId,
          schema_version: row.schemaVersion,
          data: row.data,
          updated_at: row.updatedAt,
        },
        { onConflict: 'user_id' },
      );
      if (error) throw error;
    },
  };
}

let cachedClient: Promise<SupabaseClientLike | null> | null = null;

// クライアントの読み込み（シングルトン）。未設定なら null を返す。
// 読み込みに失敗した場合も null を返し、キャッシュを破棄して次回の呼び出しで再試行できるようにする
export function loadSupabaseClient(): Promise<SupabaseClientLike | null> {
  if (cachedClient) return cachedClient;
  cachedClient = (async () => {
    const config = readConfig();
    if (config === null) return null;
    try {
      const { createClient } = await import('@supabase/supabase-js');
      return wrapClient(createClient(config.url, config.anonKey) as unknown as SdkClient);
    } catch {
      cachedClient = null;
      return null;
    }
  })();
  return cachedClient;
}
