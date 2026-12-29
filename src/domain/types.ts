export type Priority = 'high' | 'medium' | 'low';

export const PRIORITIES: { key: Priority; label: string }[] = [
  { key: 'high', label: '高' },
  { key: 'medium', label: '中' },
  { key: 'low', label: '低' },
];

export const PRIORITY_COLORS: Record<Priority, string> = {
  high: 'red',
  medium: 'yellow',
  low: 'blue',
};

export type Repeat = 'daily' | 'weekly' | 'monthly';

export const REPEATS: { key: Repeat; label: string }[] = [
  { key: 'daily', label: '毎日' },
  { key: 'weekly', label: '毎週' },
  { key: 'monthly', label: '毎月' },
];

export interface Subtask {
  id: string;
  text: string;
  done: boolean;
}

export interface TaskList {
  id: string;
  name: string;
}

export const DEFAULT_LIST_ID = 'inbox';
export const DEFAULT_LIST_NAME = 'デフォルト';

export function defaultLists(): TaskList[] {
  return [{ id: DEFAULT_LIST_ID, name: DEFAULT_LIST_NAME }];
}

export interface Task {
  id: string;
  text: string;
  done: boolean;
  due?: string;
  priority?: Priority;
  tags?: string[];
  repeat?: Repeat;
  subtasks?: Subtask[];
  // 所属リスト。undefined はデフォルトリストを表す
  listId?: string;
  pinned?: boolean;
}

export type Filter = 'all' | 'active' | 'done';

export type SortKey = 'manual' | 'due' | 'priority';

export type Theme = 'light' | 'dark';

export interface TaskStorage {
  version: number;
  tasks: Task[];
  lists?: TaskList[];
  // データ全体の最終更新日時（ISO 8601）。v5 で追加。クラウド同期の競合解決に使う
  updatedAt?: string;
}

export interface StorageData {
  tasks: Task[];
  lists: TaskList[];
  // 最終更新日時。旧形式や日時が記録されていないデータでは null（不明）
  updatedAt: string | null;
}

export interface TagCount {
  tag: string;
  count: number;
}

export interface TaskStats {
  total: number;
  done: number;
  active: number;
  completionRate: number;
  overdue: number;
  /** 期限切れ率（%）。期限切れ未完了 ÷ 未完了全体を四捨五入した整数。未完了0件なら0 */
  overdueRate: number;
  /** 期限設定済み割合（%）。期限が設定された未完了 ÷ 未完了全体を四捨五入した整数。未完了0件なら0 */
  dueSetRate: number;
  dueToday: number;
  dueTomorrow: number;
  dueThisWeek: number;
  /** 来週（月曜始まりで来週月曜〜来週日曜）が期限の未完了タスクの件数 */
  dueNextWeek: number;
  /** 期限が設定されていない未完了タスクの件数 */
  noDue: number;
  byPriority: Record<Priority, number>;
  noPriority: number;
  /** 未完了タスクに付いているタグの種類数（重複を除く） */
  tagKindCount: number;
  byTag: TagCount[];
}
