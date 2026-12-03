import type { StorageData } from './types';

// クラウド同期の競合解決（design.md §7.5）。
// フェーズ1は last-write-wins（更新日時の新しい方を正とする）を基本とし、
// 比較できない場合はデータを捨てずユーザー確認（conflict）に回す

export interface RemoteSnapshot {
  data: StorageData;
  updatedAt: string;
}

export type InitialSyncDecision = 'upload' | 'download' | 'none' | 'conflict';

// ローカルに実質的なデータがない状態か（タスクが空なら、端末固有のデータはないとみなす）
export function isPristine(data: StorageData): boolean {
  return data.tasks.length === 0;
}

// 初回ログイン時の同期方針を決める純粋関数
export function resolveInitialSync(
  local: StorageData,
  remote: RemoteSnapshot | null,
): InitialSyncDecision {
  if (remote === null) {
    // クラウドが空ならローカルをアップロードする（ローカルも空なら何もしない）
    return isPristine(local) ? 'none' : 'upload';
  }
  if (isPristine(local)) return 'download';
  if (local.updatedAt === null) return 'conflict';
  const localTime = Date.parse(local.updatedAt);
  const remoteTime = Date.parse(remote.updatedAt);
  if (Number.isNaN(localTime) || Number.isNaN(remoteTime)) return 'conflict';
  if (remoteTime > localTime) return 'download';
  if (localTime > remoteTime) return 'upload';
  return 'none';
}
