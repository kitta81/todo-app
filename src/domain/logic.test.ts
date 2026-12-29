import { describe, it, expect } from 'vitest';
import {
  computeTaskStats,
  endOfWeekString,
  formatTaskStatsSummary,
  isDueThisWeek,
  nextDueDate,
} from './logic';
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
    expect(s.overdueRate).toBe(0);
    expect(s.dueSetRate).toBe(0);
    expect(s.tagKindCount).toBe(0);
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
    // 期限切れ率は未完了3件中1件で33%（完了済みは分母に入らない）
    expect(s.overdueRate).toBe(33);
    expect(s.dueToday).toBe(1);
    expect(s.dueTomorrow).toBe(1);
    // 2026-12-03（木）〜12-06（日）が今週。今日・明日期限の2件が入る
    expect(s.dueThisWeek).toBe(2);
    expect(s.byPriority).toEqual({ high: 1, medium: 0, low: 1 });
    expect(s.noPriority).toBe(1);
    // 未完了3件すべてに期限があり、タグは x・y・w の3種類（完了タスクの x は数えない）
    expect(s.dueSetRate).toBe(100);
    expect(s.tagKindCount).toBe(3);
    expect(s.byTag).toEqual([
      { tag: 'y', count: 2 },
      { tag: 'w', count: 1 },
      { tag: 'x', count: 1 },
    ]);
  });
});

describe('期限なし未完了タスクの集計', () => {
  it('未完了で期限未設定のタスクだけを数える', () => {
    const s = computeTaskStats(
      [
        { id: '1', text: 'a', done: false },
        { id: '2', text: 'b', done: false },
        { id: '3', text: 'c', done: true },
        { id: '4', text: 'd', done: false, due: '2026-12-03' },
      ],
      '2026-12-03',
      '2026-12-04',
    );
    expect(s.noDue).toBe(2);
  });
});

describe('来週が期限の未完了タスクの集計', () => {
  it('来週月曜〜来週日曜が期限の未完了だけを数える', () => {
    // today=2026-12-03（木）。今週日曜=12-06、来週=12-07（月）〜12-13（日）
    const task = (id: string, due?: string, done = false): Task => ({ id, text: 'x', done, due });
    const s = computeTaskStats(
      [
        task('1', '2026-12-06'), // 今週日曜
        task('2', '2026-12-07'), // 来週月曜
        task('3', '2026-12-13'), // 来週日曜
        task('4', '2026-12-14'), // 再来週月曜
        task('5', '2026-12-08', true), // 完了
        task('6'), // 期限なし
      ],
      '2026-12-03',
      '2026-12-04',
    );
    expect(s.dueNextWeek).toBe(2);
  });

  it('年またぎでも来週を正しく数える', () => {
    // today=2026-12-31（木）。今週日曜=2027-01-03、来週=01-04〜01-10
    const s = computeTaskStats(
      [
        { id: '1', text: 'x', done: false, due: '2027-01-04' },
        { id: '2', text: 'x', done: false, due: '2027-01-10' },
        { id: '3', text: 'x', done: false, due: '2027-01-11' },
      ],
      '2026-12-31',
      '2027-01-01',
    );
    expect(s.dueNextWeek).toBe(2);
  });
});

describe('期限設定済み割合とタグの種類数の集計', () => {
  it('期限設定済み割合は未完了全体を分母に四捨五入し、完了タスクは数えない', () => {
    const s = computeTaskStats(
      [
        { id: '1', text: 'a', done: false, due: '2026-12-03' },
        { id: '2', text: 'b', done: false, due: '2026-12-04' },
        { id: '3', text: 'c', done: false },
        { id: '4', text: 'd', done: true },
      ],
      '2026-12-03',
      '2026-12-04',
    );
    // 未完了3件中2件に期限があるので67%
    expect(s.dueSetRate).toBe(67);
  });

  it('タグの種類数は未完了タスクの重複しないタグだけを数える', () => {
    const s = computeTaskStats(
      [
        { id: '1', text: 'a', done: false, tags: ['x', 'y'] },
        { id: '2', text: 'b', done: false, tags: ['y', 'z'] },
        { id: '3', text: 'c', done: true, tags: ['w'] },
        { id: '4', text: 'd', done: false },
      ],
      '2026-12-03',
      '2026-12-04',
    );
    expect(s.tagKindCount).toBe(3);
  });
});

describe('タスク統計サマリーのコピー用テキスト', () => {
  it('統計の表示項目を1行ずつ改行区切りで表し、タグ別件数があればタグの行を加える', () => {
    const stats = computeTaskStats(
      [
        { id: '1', text: 'a', done: true, priority: 'high', tags: ['x'] },
        { id: '2', text: 'b', done: false, due: '2026-12-02', priority: 'high', tags: ['x', 'y'] },
        { id: '3', text: 'c', done: false, due: '2026-12-03', priority: 'low', tags: ['y'] },
        { id: '4', text: 'd', done: false, due: '2026-12-04' },
      ],
      '2026-12-03',
      '2026-12-04',
    );
    expect(formatTaskStatsSummary(stats)).toBe(
      [
        '合計 4 件（完了 1 件 ・ 未完了 3 件）',
        '完了率 25%',
        '期限切れ率（未完了中） 33%',
        '期限設定済み割合（未完了中） 100%',
        '期限切れ 1 件 ・ 今日が期限 1 件 ・ 明日が期限 1 件 ・ 今週が期限 2 件 ・ 来週が期限 0 件 ・ 期限なし 0 件',
        '未完了の優先度：高 1 件 ・ 中 0 件 ・ 低 1 件 ・ なし 1 件',
        'タグの種類（未完了） 2 種類',
        'タグ別（未完了）: #y 2 件、#x 1 件',
      ].join('\n'),
    );
  });

  it('タグ別件数がなければタグの行を含めず、0件でも0件として表す', () => {
    const stats = computeTaskStats([], '2026-12-03', '2026-12-04');
    expect(formatTaskStatsSummary(stats)).toBe(
      [
        '合計 0 件（完了 0 件 ・ 未完了 0 件）',
        '完了率 0%',
        '期限切れ率（未完了中） 0%',
        '期限設定済み割合（未完了中） 0%',
        '期限切れ 0 件 ・ 今日が期限 0 件 ・ 明日が期限 0 件 ・ 今週が期限 0 件 ・ 来週が期限 0 件 ・ 期限なし 0 件',
        '未完了の優先度：高 0 件 ・ 中 0 件 ・ 低 0 件 ・ なし 0 件',
        'タグの種類（未完了） 0 種類',
      ].join('\n'),
    );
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
