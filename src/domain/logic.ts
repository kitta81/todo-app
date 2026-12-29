import type { Filter, Priority, Repeat, SortKey, TagCount, Task, TaskStats } from './types';
import { DEFAULT_LIST_ID } from './types';

const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

// 繰り返しの次回期限を計算する（基準日がない場合は今日から）
export function nextDueDate(base: string | undefined, repeat: Repeat, today: string): string {
  const [y, m, d] = (base ?? today).split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (repeat === 'daily') date.setDate(date.getDate() + 1);
  if (repeat === 'weekly') date.setDate(date.getDate() + 7);
  if (repeat === 'monthly') date.setMonth(date.getMonth() + 1);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function todayString(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function parseTags(input: string): string[] {
  return [
    ...new Set(
      input
        .split(/[,、，]/)
        .map((t) => t.trim())
        .filter((t) => t !== ''),
    ),
  ];
}

// 検索の一致判定。大文字小文字を区別しない部分一致で、本文・タグ・サブタスクを対象にする
export function matchesQuery(task: Task, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === '') return true;
  if (task.text.toLowerCase().includes(q)) return true;
  if ((task.tags ?? []).some((tag) => tag.toLowerCase().includes(q))) return true;
  return (task.subtasks ?? []).some((s) => s.text.toLowerCase().includes(q));
}

// 今週（月曜始まり）の日曜日の日付文字列を返す
export function endOfWeekString(today: string): string {
  const [y, m, d] = today.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  // getDay: 日曜=0。日曜までの残り日数を足す
  date.setDate(date.getDate() + ((7 - date.getDay()) % 7));
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// 日付文字列に日数を加えた日付文字列を返す。
// 日付のみの計算なので、タイムゾーン・夏時間の影響を受けないUTCで計算する
function addDaysString(dateString: string, days: number): string {
  const [y, m, d] = dateString.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + days);
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${date.getUTCFullYear()}-${month}-${day}`;
}

// 統計表示用の集計。優先度とタグは未完了タスクのみを対象にする
export function computeTaskStats(tasks: Task[], today: string, tomorrow: string): TaskStats {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  const activeTasks = tasks.filter((t) => !t.done);
  const byPriority: Record<Priority, number> = { high: 0, medium: 0, low: 0 };
  let noPriority = 0;
  let overdue = 0;
  let dueToday = 0;
  let dueTomorrow = 0;
  let dueThisWeek = 0;
  let dueNextWeek = 0;
  let noDue = 0;
  const endOfWeek = endOfWeekString(today);
  const nextWeekStart = addDaysString(endOfWeek, 1);
  const nextWeekEnd = addDaysString(endOfWeek, 7);
  const tagCounts = new Map<string, number>();
  for (const t of activeTasks) {
    if (t.priority) byPriority[t.priority] += 1;
    else noPriority += 1;
    if (t.due !== undefined && t.due < today) overdue += 1;
    if (t.due === today) dueToday += 1;
    if (t.due === tomorrow) dueTomorrow += 1;
    if (t.due !== undefined && t.due >= today && t.due <= endOfWeek) dueThisWeek += 1;
    if (t.due !== undefined && t.due >= nextWeekStart && t.due <= nextWeekEnd) dueNextWeek += 1;
    if (t.due === undefined) noDue += 1;
    for (const tag of t.tags ?? []) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }
  return {
    total,
    done,
    active: activeTasks.length,
    completionRate: total === 0 ? 0 : Math.round((done / total) * 100),
    overdue,
    // 期限切れ率は未完了全体を分母にする（期限切れは未完了の部分集合のため）
    overdueRate: activeTasks.length === 0 ? 0 : Math.round((overdue / activeTasks.length) * 100),
    // 期限設定済み割合も未完了全体を分母にする（期限なしの補集合）
    dueSetRate:
      activeTasks.length === 0
        ? 0
        : Math.round(((activeTasks.length - noDue) / activeTasks.length) * 100),
    dueToday,
    dueTomorrow,
    dueThisWeek,
    dueNextWeek,
    noDue,
    byPriority,
    noPriority,
    tagKindCount: tagCounts.size,
    byTag: [...tagCounts.entries()]
      .map(([tag, count]): TagCount => ({ tag, count }))
      .sort((a, b) => b.count - a.count || (a.tag < b.tag ? -1 : 1)),
  };
}

// タスク統計サマリーをコピー用のテキストにする。統計パネルの表示項目を1行ずつ表し、
// タグ別件数がある場合だけタグの行を加える
export function formatTaskStatsSummary(stats: TaskStats): string {
  const lines = [
    `合計 ${stats.total} 件（完了 ${stats.done} 件 ・ 未完了 ${stats.active} 件）`,
    `完了率 ${stats.completionRate}%`,
    `期限切れ率（未完了中） ${stats.overdueRate}%`,
    `期限設定済み割合（未完了中） ${stats.dueSetRate}%`,
    `期限切れ ${stats.overdue} 件 ・ 今日が期限 ${stats.dueToday} 件 ・ 明日が期限 ${stats.dueTomorrow} 件 ・ 今週が期限 ${stats.dueThisWeek} 件 ・ 来週が期限 ${stats.dueNextWeek} 件 ・ 期限なし ${stats.noDue} 件`,
    `未完了の優先度：高 ${stats.byPriority.high} 件 ・ 中 ${stats.byPriority.medium} 件 ・ 低 ${stats.byPriority.low} 件 ・ なし ${stats.noPriority} 件`,
    `タグの種類（未完了） ${stats.tagKindCount} 種類`,
  ];
  if (stats.byTag.length > 0) {
    lines.push(
      `タグ別（未完了）: ${stats.byTag.map(({ tag, count }) => `#${tag} ${count} 件`).join('、')}`,
    );
  }
  return lines.join('\n');
}

export function isOverdue(task: Task, today: string): boolean {
  return task.due !== undefined && !task.done && task.due < today;
}

export function isDueToday(task: Task, today: string): boolean {
  return task.due !== undefined && !task.done && task.due === today;
}

export function isDueTomorrow(task: Task, tomorrow: string): boolean {
  return task.due !== undefined && !task.done && task.due === tomorrow;
}

// 今週が期限: 今日から今週日曜（月曜始まり）までに期限がある未完了タスク。
// endOfWeek は呼び出し側で1回だけ計算して渡す（ループ内での再計算を避ける）
export function isDueThisWeek(task: Task, today: string, endOfWeek: string): boolean {
  return task.due !== undefined && !task.done && task.due >= today && task.due <= endOfWeek;
}

// 「今日のタスク」: 期限切れを含む、今日以前が期限の未完了タスク
export function isTodayTask(task: Task, today: string): boolean {
  return !task.done && task.due !== undefined && task.due <= today;
}

export interface TaskFilterCriteria {
  activeListId: string;
  todayOnly: boolean;
  filter: Filter;
  query: string;
  tagFilter: string;
  today: string;
}

// 表示用の一覧を作る絞り込み（並び替えは含まない）。手動並び替えの対象判定にも同じ条件を使う
export function filterTasks(tasks: Task[], criteria: TaskFilterCriteria): Task[] {
  const { activeListId, todayOnly, filter, query, tagFilter, today } = criteria;
  return tasks
    .filter((t) => activeListId === 'all' || (t.listId ?? DEFAULT_LIST_ID) === activeListId)
    .filter((t) => !todayOnly || isTodayTask(t, today))
    .filter((t) => {
      if (filter === 'active') return !t.done;
      if (filter === 'done') return t.done;
      return true;
    })
    .filter((t) => matchesQuery(t, query))
    .filter((t) => tagFilter === '' || (t.tags ?? []).includes(tagFilter));
}

// 並び替えの比較。ピン留めしたタスクは並び順によらず先頭側に表示する
export function compareTasks(a: Task, b: Task, sort: SortKey): number {
  const pinDiff = Number(b.pinned ?? false) - Number(a.pinned ?? false);
  if (pinDiff !== 0) return pinDiff;
  if (sort === 'manual') return 0;
  if (sort === 'due') {
    if (a.due === undefined && b.due === undefined) return 0;
    if (a.due === undefined) return 1;
    if (b.due === undefined) return -1;
    return a.due < b.due ? -1 : a.due > b.due ? 1 : 0;
  }
  if (sort === 'priority') {
    const pa = a.priority === undefined ? 3 : PRIORITY_ORDER[a.priority];
    const pb = b.priority === undefined ? 3 : PRIORITY_ORDER[b.priority];
    return pa - pb;
  }
  return 0;
}
