import { describe, expect, it } from 'vitest';
import {
  appendEntry,
  buildBadge,
  buildBadgeFromHistory,
  buildEntry,
  parseHistory,
} from './history.mjs';

const entryA = {
  date: '2026-12-02T21:01:22Z',
  sha: 'e1084bc9e12cfcf1497bae1bafd5e00d81a9e486',
  tests: 101,
  coverage: null,
  source: 'release',
};

const entryB = {
  date: '2026-12-03T13:11:57Z',
  sha: 'c237d38a82315355b9309e92cd044105447021c4',
  tests: 186,
  coverage: { statements: 94.6, branches: 91.5, functions: 96.0, lines: 97.3 },
  source: 'release',
};

describe('appendEntry', () => {
  it('空の履歴にエントリを追加すると、そのエントリだけの配列になる', () => {
    expect(appendEntry([], entryA)).toEqual([entryA]);
  });

  it('既存履歴の末尾に新しいエントリを追加し、既存エントリはそのまま残る', () => {
    expect(appendEntry([entryA], entryB)).toEqual([entryA, entryB]);
  });

  it('同じ sha のエントリが既にある場合は追加しない', () => {
    const result = appendEntry([entryA, entryB], { ...entryB, tests: 999 });
    expect(result).toEqual([entryA, entryB]);
  });

  it('元の配列を変更しない', () => {
    const history = [entryA];
    appendEntry(history, entryB);
    expect(history).toEqual([entryA]);
  });
});

describe('parseHistory', () => {
  it('JSON 文字列をパースしてエントリの配列を返す', () => {
    expect(parseHistory(JSON.stringify([entryA, entryB]))).toEqual([entryA, entryB]);
  });

  it('空文字列（履歴ファイルがまだ無いケース）は空配列を返す', () => {
    expect(parseHistory('')).toEqual([]);
    expect(parseHistory('  \n')).toEqual([]);
  });

  it('配列でない JSON はエラーを投げる', () => {
    expect(() => parseHistory('{"date":"2026-12-03"}')).toThrow();
  });
});

describe('buildBadge', () => {
  it('lines カバレッジをメッセージにした shields エンドポイント形式のオブジェクトを返す', () => {
    expect(
      buildBadge({ statements: 94.7, branches: 91.6, functions: 96.1, lines: 97.4 }),
    ).toEqual({
      schemaVersion: 1,
      label: 'coverage',
      message: '97.4%',
      color: 'brightgreen',
    });
  });

  it('lines が 90% ちょうどのときは brightgreen になる', () => {
    expect(
      buildBadge({ statements: 90, branches: 90, functions: 90, lines: 90 }).color,
    ).toBe('brightgreen');
  });

  it('lines が 80% 以上 90% 未満のときは yellow になる', () => {
    expect(
      buildBadge({ statements: 85, branches: 85, functions: 85, lines: 85 }).color,
    ).toBe('yellow');
    expect(
      buildBadge({ statements: 80, branches: 80, functions: 80, lines: 80 }).color,
    ).toBe('yellow');
  });

  it('lines が 80% 未満のときは red になる', () => {
    expect(
      buildBadge({ statements: 79.9, branches: 79.9, functions: 79.9, lines: 79.9 })
        .color,
    ).toBe('red');
  });

  it('coverage が null のときは unknown / lightgrey になる', () => {
    expect(buildBadge(null)).toEqual({
      schemaVersion: 1,
      label: 'coverage',
      message: 'unknown',
      color: 'lightgrey',
    });
  });
});

describe('buildBadgeFromHistory', () => {
  it('履歴の末尾（最新の記録）のカバレッジでバッジを作る', () => {
    const history = [
      { ...entryA, coverage: { statements: 85, branches: 82, functions: 88, lines: 80 } },
      entryB,
    ];
    expect(buildBadgeFromHistory(history)).toEqual({
      schemaVersion: 1,
      label: 'coverage',
      message: '97.3%',
      color: 'brightgreen',
    });
  });

  it('履歴が空の場合は unknown / lightgrey になる', () => {
    expect(buildBadgeFromHistory([])).toEqual({
      schemaVersion: 1,
      label: 'coverage',
      message: 'unknown',
      color: 'lightgrey',
    });
  });

  it('末尾のエントリの coverage が null の場合は unknown / lightgrey になる', () => {
    expect(buildBadgeFromHistory([entryA])).toEqual({
      schemaVersion: 1,
      label: 'coverage',
      message: 'unknown',
      color: 'lightgrey',
    });
  });
});

describe('buildEntry', () => {
  it('テスト集計とカバレッジ集計からエントリを組み立てる', () => {
    const entry = buildEntry({
      date: new Date('2026-12-04T00:00:00.000Z'),
      sha: '0123456789abcdef0123456789abcdef01234567',
      testSummary: { numTotalTests: 190, numPassedTests: 190, numFailedTests: 0 },
      coverageSummary: {
        total: {
          statements: { pct: 95.12 },
          branches: { pct: 91.5 },
          functions: { pct: 96.04 },
          lines: { pct: 97.3 },
        },
      },
      source: 'ci',
    });
    expect(entry).toEqual({
      date: '2026-12-04T00:00:00Z',
      sha: '0123456789abcdef0123456789abcdef01234567',
      tests: 190,
      coverage: { statements: 95.1, branches: 91.5, functions: 96.0, lines: 97.3 },
      source: 'ci',
    });
  });

  it('カバレッジ集計が無い場合は coverage を null にする', () => {
    const entry = buildEntry({
      date: new Date('2026-12-04T00:00:00.000Z'),
      sha: '0123456789abcdef0123456789abcdef01234567',
      testSummary: { numTotalTests: 190, numPassedTests: 190, numFailedTests: 0 },
      coverageSummary: null,
      source: 'ci',
    });
    expect(entry.coverage).toBeNull();
  });

  it('カバレッジ集計の一部が欠けている場合は、0で埋めずに coverage を null にする', () => {
    const entry = buildEntry({
      date: new Date('2026-12-04T00:00:00.000Z'),
      sha: '0123456789abcdef0123456789abcdef01234567',
      testSummary: { numTotalTests: 190, numPassedTests: 190, numFailedTests: 0 },
      coverageSummary: {
        total: {
          statements: { pct: 95.12 },
          branches: { pct: 91.5 },
          // functions が欠けている
          lines: { pct: 97.3 },
        },
      },
      source: 'ci',
    });
    expect(entry.coverage).toBeNull();
  });
});
