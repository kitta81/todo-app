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
}

export interface StorageData {
  tasks: Task[];
  lists: TaskList[];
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
  dueToday: number;
  dueTomorrow: number;
  byPriority: Record<Priority, number>;
  noPriority: number;
  byTag: TagCount[];
}
