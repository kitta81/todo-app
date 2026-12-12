import { useEffect, useRef, useState } from 'react';
import type { AuthUser, SupabaseClientLike, UserDataRow } from '../lib/supabase';
import { SCHEMA_VERSION, parseStorageJson } from '../domain/storage';
import type { StorageData } from '../domain/types';
import { resolveInitialSync } from '../domain/sync';
import type { RemoteSnapshot } from '../domain/sync';

// ログイン時のクラウド同期（design.md §7.5）。
// - 初回ログイン時: resolveInitialSync の判定に従い、アップロード／取り込み／競合確認を行う
// - ログイン中: ローカルの変更をデバウンスしてクラウドへ保存する。
//   取り込んだデータ（更新日時が同期済みと一致するもの）は送り返さない
// - 表示は常にローカルキャッシュが正で、このフックは裏側の同期だけを担う

export type SyncConflictChoice = 'local' | 'remote';

interface UseCloudSyncOptions {
  user: AuthUser | null;
  client: SupabaseClientLike | null;
  data: StorageData;
  // クラウドのデータ（または日時を刻んだローカルデータ）でローカルを置き換える
  onAdoptRemote: (data: StorageData) => void;
}

const PUSH_DEBOUNCE_MS = 1000;

function buildRow(data: StorageData, updatedAt: string): UserDataRow {
  return {
    schemaVersion: SCHEMA_VERSION,
    data: { version: SCHEMA_VERSION, tasks: data.tasks, lists: data.lists, updatedAt },
    updatedAt,
  };
}

function toRemoteSnapshot(row: UserDataRow): RemoteSnapshot | null {
  // クラウドのデータも現行の検証・移行ロジックを通してから使う。
  // 解釈できない（将来のバージョン等）場合は null を返し、同期自体を中止する
  const parsed = parseStorageJson(JSON.stringify(row.data));
  if (parsed === null) return null;
  return { data: parsed, updatedAt: row.updatedAt };
}

export function useCloudSync({ user, client, data, onAdoptRemote }: UseCloudSyncOptions) {
  const [conflict, setConflict] = useState<RemoteSnapshot | null>(null);
  const syncedUserIdRef = useRef<string | null>(null);
  const lastSyncedStampRef = useRef<string | null>(null);
  const conflictRef = useRef<RemoteSnapshot | null>(null);
  const dataRef = useRef(data);
  const adoptRef = useRef(onAdoptRemote);
  // 保存処理を順次実行するための Promise チェーン。並行した書き込みが
  // 古いデータで新しいデータを上書きするのを防ぐ
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  // 非同期処理から最新の値を見るための ref は、render 中ではなく effect で更新する。
  // この effect は他の effect より先に宣言されているため、同期処理が読む時点では最新になっている
  useEffect(() => {
    dataRef.current = data;
    adoptRef.current = onAdoptRemote;
  });

  // ログイン直後の初期同期（ユーザーごとに1回だけ）
  useEffect(() => {
    if (user === null || client === null) {
      syncedUserIdRef.current = null;
      lastSyncedStampRef.current = null;
      conflictRef.current = null;
      return;
    }
    if (syncedUserIdRef.current === user.id) return;
    // ユーザーが切り替わった（または再ログインした）場合は、前のユーザーの未処理の保存が
    // 新しいユーザーの保存をブロックしないよう、キューをリセットする
    saveQueueRef.current = Promise.resolve();
    syncedUserIdRef.current = user.id;
    let cancelled = false;
    void (async () => {
      try {
        const row = await client.fetchUserData(user.id);
        if (cancelled) return;
        const remote = row === null ? null : toRemoteSnapshot(row);
        if (row !== null && remote === null) {
          // クラウドのデータを解釈できない場合は、どちらにも触らず同期を中止する
          console.error('クラウドのデータを解釈できなかったため、同期を中止しました');
          return;
        }
        const local = dataRef.current;
        const decision = resolveInitialSync(local, remote);
        if (decision === 'upload') {
          const stamp = local.updatedAt ?? new Date().toISOString();
          // 初回同期のアップロードも保存キューに繋ぎ、アップロード中に起きた変更の
          // デバウンス保存が追い越して古いデータで上書きしないようにする。
          // エラーは変数に保持し、キューの解決後に再スローして外側の catch で拾う
          let uploadError: unknown = null;
          const savePromise = saveQueueRef.current.then(async () => {
            if (cancelled) return;
            try {
              await client.upsertUserData(user.id, buildRow(local, stamp));
              lastSyncedStampRef.current = stamp;
              if (local.updatedAt === null) {
                // 更新日時がなかったローカルデータには、アップロードした日時を刻む
                adoptRef.current({ ...local, updatedAt: stamp });
              }
            } catch (err) {
              uploadError = err;
            }
          });
          saveQueueRef.current = savePromise;
          await savePromise;
          if (uploadError) {
            throw uploadError;
          }
        } else if (decision === 'download' && remote !== null) {
          lastSyncedStampRef.current = remote.updatedAt;
          adoptRef.current({ ...remote.data, updatedAt: remote.updatedAt });
        } else if (decision === 'none') {
          lastSyncedStampRef.current = local.updatedAt;
        } else if (decision === 'conflict' && remote !== null) {
          conflictRef.current = remote;
          setConflict(remote);
        }
      } catch {
        if (cancelled) return;
        // 取得・保存に失敗してもローカルの表示はそのまま使える（次回ログイン時に再試行される）
        syncedUserIdRef.current = null;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, client]);

  // ログイン中の変更をデバウンスして保存する
  useEffect(() => {
    if (user === null || client === null) return;
    if (syncedUserIdRef.current !== user.id) return;
    if (conflictRef.current !== null) return;
    const stamp = data.updatedAt;
    if (stamp === null || stamp === lastSyncedStampRef.current) return;
    const timer = setTimeout(() => {
      saveQueueRef.current = saveQueueRef.current.then(async () => {
        // 実行時にユーザーが切り替わっていたら、古いユーザーの保存は実行しない
        if (syncedUserIdRef.current !== user.id) return;
        // 実行時により新しい変更が控えていれば、古い保存はスキップする
        if (stamp !== dataRef.current.updatedAt) return;
        // すでに同じスタンプが同期済みなら、二重保存しない
        if (stamp === lastSyncedStampRef.current) return;
        try {
          await client.upsertUserData(user.id, buildRow(dataRef.current, stamp));
          lastSyncedStampRef.current = stamp;
        } catch {
          // 保存に失敗してもローカルは正のまま。次の変更時に再送される
        }
      });
    }, PUSH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [data.updatedAt, user, client]);

  const resolveConflict = (choice: SyncConflictChoice) => {
    const remote = conflictRef.current;
    conflictRef.current = null;
    setConflict(null);
    if (remote === null || user === null || client === null) return;
    if (choice === 'remote') {
      lastSyncedStampRef.current = remote.updatedAt;
      adoptRef.current({ ...remote.data, updatedAt: remote.updatedAt });
      return;
    }
    const local = dataRef.current;
    const stamp = local.updatedAt ?? new Date().toISOString();
    if (local.updatedAt === null) {
      adoptRef.current({ ...local, updatedAt: stamp });
    }
    // 自動保存と同じキューに繋ぎ、保存が順番に実行されるようにする
    saveQueueRef.current = saveQueueRef.current.then(async () => {
      // 実行時にユーザーが切り替わっていたら、古いユーザーの保存は実行しない
      if (syncedUserIdRef.current !== user.id) return;
      try {
        await client.upsertUserData(user.id, buildRow(local, stamp));
        // 同期済みの印は、保存が成功してから付ける（失敗時に再送されなくなるのを防ぐ）
        lastSyncedStampRef.current = stamp;
      } catch {
        // 保存に失敗してもローカルは正のまま。同期済み扱いにしないため、次の変更時に再送される
      }
    });
  };

  return { conflict, resolveConflict };
}
