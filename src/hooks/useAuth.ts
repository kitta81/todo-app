import { useEffect, useRef, useState } from 'react';
import type { AuthUser, SupabaseClientLike } from '../lib/supabase';
import { isSupabaseConfigured, loadSupabaseClient } from '../lib/supabase';

// 認証状態の管理。未設定時は無効（user は常に null）で、クライアントも読み込まない
export function useAuth() {
  const configured = isSupabaseConfigured();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(configured);
  const clientRef = useRef<SupabaseClientLike | null>(null);

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    void (async () => {
      try {
        const client = await loadSupabaseClient();
        if (cancelled) return;
        if (client === null) return;
        clientRef.current = client;
        const current = await client.getSessionUser();
        if (cancelled) return;
        setUser(current);
        unsubscribe = client.onAuthStateChange((next) => {
          if (!cancelled) setUser(next);
        });
      } catch {
        // 認証基盤の読み込みに失敗しても、アプリ自体はゲストとして使えるようにする
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [configured]);

  const signIn = async () => {
    try {
      const client = clientRef.current ?? (await loadSupabaseClient());
      clientRef.current = client;
      await client?.signInWithGoogle();
    } catch (error) {
      console.error('ログイン処理に失敗しました', error);
    }
  };

  const signOut = async () => {
    try {
      await clientRef.current?.signOut();
    } catch (error) {
      console.error('ログアウト処理に失敗しました', error);
    }
  };

  return { configured, user, loading, signIn, signOut };
}
