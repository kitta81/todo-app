import { describe, expect, it } from 'vitest';
import { applyReplacements, planReplacements } from './init.mjs';

describe('planReplacements', () => {
  it('アプリ名と表示名から、対象ファイルごとの置換計画を返す', () => {
    const plan = planReplacements({ appName: 'memo-app', displayName: 'メモアプリ' });
    const byPath = new Map(plan.map((target) => [target.path, target.replacements]));

    expect(byPath.get('package.json')).toEqual([
      { from: '"name": "todo-app"', to: '"name": "memo-app"' },
    ]);
    expect(byPath.get('package-lock.json')).toEqual([
      { from: '"name": "todo-app"', to: '"name": "memo-app"' },
    ]);
    expect(byPath.get('index.html')).toEqual([{ from: 'TODOアプリ', to: 'メモアプリ' }]);
    expect(byPath.get('README.md')).toEqual([{ from: 'TODOアプリ', to: 'メモアプリ' }]);
    expect(byPath.get('release-please-config.json')).toEqual([
      { from: '"package-name": "todo-app"', to: '"package-name": "memo-app"' },
    ]);
    expect(byPath.get('vite.config.ts')).toEqual([
      { from: '/todo-app/', to: '/memo-app/' },
      { from: 'TODOアプリ', to: 'メモアプリ' },
    ]);
    expect(byPath.get('playwright.config.ts')).toEqual([
      { from: '/todo-app/', to: '/memo-app/' },
    ]);
    expect(byPath.get('scripts/uptime/check.mjs')).toEqual([
      {
        from: `export const SITES = [
  { name: 'todo-app', url: 'https://kitta81.github.io/todo-app/' },
  { name: 'muse-showcase', url: 'https://kitta81.github.io/muse-showcase/' },
  { name: 'todo-dev-dashboard', url: 'https://kitta81.github.io/todo-dev-dashboard/' },
];`,
        to: `export const SITES = [
  { name: 'memo-app', url: 'https://kitta81.github.io/memo-app/' },
];`,
      },
    ]);
  });

  it('アプリ名が kebab-case でない場合はエラーを投げる', () => {
    expect(() => planReplacements({ appName: 'Memo App', displayName: 'メモアプリ' })).toThrow();
    expect(() => planReplacements({ appName: 'MEMO', displayName: 'メモアプリ' })).toThrow();
    expect(() => planReplacements({ appName: '', displayName: 'メモアプリ' })).toThrow();
    expect(() => planReplacements({ appName: '-memo', displayName: 'メモアプリ' })).toThrow();
  });

  it('表示名が空の場合はエラーを投げる', () => {
    expect(() => planReplacements({ appName: 'memo-app', displayName: '' })).toThrow();
    expect(() => planReplacements({ appName: 'memo-app', displayName: '  ' })).toThrow();
  });
});

describe('applyReplacements', () => {
  it('対象文字列をすべて置換し、置換した箇所数を返す', () => {
    const result = applyReplacements('<title>TODOアプリ</title><p>TODOアプリです</p>', [
      { from: 'TODOアプリ', to: 'メモアプリ' },
    ]);
    expect(result.content).toBe('<title>メモアプリ</title><p>メモアプリです</p>');
    expect(result.replacedCount).toBe(2);
    expect(result.missing).toEqual([]);
  });

  it('対象文字列が見つからない場合は missing に報告し、その置換は行わない', () => {
    const result = applyReplacements('{ "name": "other-app" }', [
      { from: '"name": "todo-app"', to: '"name": "memo-app"' },
    ]);
    expect(result.content).toBe('{ "name": "other-app" }');
    expect(result.replacedCount).toBe(0);
    expect(result.missing).toEqual(['"name": "todo-app"']);
  });

  it('複数の置換を順に適用する', () => {
    const result = applyReplacements("base: '/todo-app/', name: 'TODOアプリ'", [
      { from: '/todo-app/', to: '/memo-app/' },
      { from: 'TODOアプリ', to: 'メモアプリ' },
    ]);
    expect(result.content).toBe("base: '/memo-app/', name: 'メモアプリ'");
    expect(result.replacedCount).toBe(2);
    expect(result.missing).toEqual([]);
  });

  it('CRLF の改行コードを含む内容でも、LF の置換対象で置換できる', () => {
    const result = applyReplacements('a\r\nb\r\nc', [{ from: 'a\nb', to: 'x' }]);
    expect(result.content).toBe('x\nc');
    expect(result.replacedCount).toBe(1);
    expect(result.missing).toEqual([]);
  });

  it('元の文字列は変更しない（新しい結果を返す）', () => {
    const original = 'TODOアプリ';
    const result = applyReplacements(original, [{ from: 'TODOアプリ', to: 'メモアプリ' }]);
    expect(original).toBe('TODOアプリ');
    expect(result.content).toBe('メモアプリ');
  });
});
