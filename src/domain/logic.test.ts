import { describe, it, expect } from 'vitest';
import { computeTaskStats, endOfWeekString, isDueThisWeek, nextDueDate } from './logic';
import type { Task } from './types';

describe('nextDueDate の計算', () => {
  it('毎日・毎週・毎月の次回期限を計算できる', () => {
    expect(nextDueDate('2026-01-05', 'daily', '2026-01-01')).toBe('2026-01-06');
    expect(nextDueDate('2026-01-05', 'weekly', '2026-01-01')).toBe('2026-01-12');
    expect(nextDueDate('2026-01-05', 'monthly', '2026-01-01')).toBe('2026-02-05');
    expect(nextDueDate(undefined, 'daily', '2026-01-01')).toBe('2026-01-02');
    expect(nextDueDate('2026-01-31', 'monthly', '2026-01-01')).toBe('2026-03-03');
  });
});

describe('統計集計', () => {
  const today = '2026-12-03';
  const tomorrow = '2026-12-04';

  it('空の場合はすべて0', () => {
    const s = computeTaskStats([], today, tomorrow);
    expect(s.total).toBe(0);
    expect(s.completionRate).toBe(0);
    expect(s.byTag).toEqual([]);
  });

  it('件数・完了率・期限・優先度・タグを集計する', () => {
    const tasks: Task[] = [
      { id: '1', text: 'a', done: true, priority: 'high', tags: ['x'] },
      { id: '2', text: 'b', done: false, due: '2026-12-02', priority: 'high', tags: ['x', 'y'] },
      { id: '3', text: 'c', done: false, due: '2026-12-03', priority: 'low', tags: ['y'] },
      { id: '4', text: 'd', done: false, due: '2026-12-04', tags: ['w'] },
    ];
    const s = computeTaskStats(tasks, today, tomorrow);
    expect(s.total).toBe(4);
    expect(s.done).toBe(1);
    expect(s.active).toBe(3);
    expect(s.completionRate).toBe(25);
    expect(s.overdue).toBe(1);
    expect(s.dueToday).toBe(1);
    expect(s.dueTomorrow).toBe(1);
    // 2026-12-03（木）〜12-06（日）が今週。今日・明日期限の2件が入る
    expect(s.dueThisWeek).toBe(2);
    expect(s.byPriority).toEqual({ high: 1, medium: 0, low: 1 });
    expect(s.noPriority).toBe(1);
    expect(s.byTag).toEqual([
      { tag: 'y', count: 2 },
      { tag: 'w', count: 1 },
      { tag: 'x', count: 1 },
    ]);
  });
});

describe('今週が期限の判定', () => {
  it('今週日曜（月曜始まり）の日付を返す', () => {
    expect(endOfWeekString('2026-12-03')).toBe('2026-12-06'); // 木曜
    expect(endOfWeekString('2026-12-06')).toBe('2026-12-06'); // 日曜は当日
    expect(endOfWeekString('2026-12-07')).toBe('2026-12-13'); // 月曜
    expect(endOfWeekString('2026-12-31')).toBe('2027-01-03'); // 年またぎ（木曜）
  });

  it('今日〜今週日曜の未完了だけが対象', () => {
    const today = '2026-12-03';
    const endOfWeek = '2026-12-06';
    const task = (due: string, done = false): Task => ({ id: due, text: 'x', done, due });
    expect(isDueThisWeek(task('2026-12-03'), today, endOfWeek)).toBe(true);
    expect(isDueThisWeek(task('2026-12-06'), today, endOfWeek)).toBe(true);
    expect(isDueThisWeek(task('2026-12-02'), today, endOfWeek)).toBe(false); // 期限切れ
    expect(isDueThisWeek(task('2026-12-07'), today, endOfWeek)).toBe(false); // 来週
    expect(isDueThisWeek(task('2026-12-04', true), today, endOfWeek)).toBe(false); // 完了
    expect(isDueThisWeek({ id: 'n', text: 'x', done: false }, today, endOfWeek)).toBe(false); // 期限なし
  });
});
