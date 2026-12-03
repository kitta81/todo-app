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
      const client = await loadSupabaseClient();
      if (cancelled) return;
      if (client === null) {
        setLoading(false);
        return;
      }
      clientRef.current = client;
      const current = await client.getSessionUser();
      if (cancelled) return;
      setUser(current);
      setLoading(false);
      unsubscribe = client.onAuthStateChange((next) => {
        if (!cancelled) setUser(next);
      });
    })();
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [configured]);

  const signIn = async () => {
    const client = clientRef.current ?? (await loadSupabaseClient());
    clientRef.current = client;
    await client?.signInWithGoogle();
  };

  const signOut = async () => {
    await clientRef.current?.signOut();
  };

  return { configured, user, loading, signIn, signOut };
}
