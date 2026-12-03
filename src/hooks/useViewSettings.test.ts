import { act, renderHook } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { useViewSettings } from './useViewSettings';

describe('useViewSettings', () => {
  it('初期状態はすべて／今日のみOFF／検索クエリなし／登録順／検索と統計は閉じている', () => {
    const { result } = renderHook(() => useViewSettings());
    expect(result.current.filter).toBe('all');
    expect(result.current.todayOnly).toBe(false);
    expect(result.current.query).toBe('');
    expect(result.current.tagFilter).toBe('');
    expect(result.current.sort).toBe('manual');
    expect(result.current.searchOpen).toBe(false);
    expect(result.current.showStats).toBe(false);
  });

  it('絞り込み・検索・タグ・並び替えを設定できる', () => {
    const { result } = renderHook(() => useViewSettings());
    act(() => result.current.setFilter('active'));
    act(() => result.current.setQuery('買い物'));
    act(() => result.current.setTagFilter('家事'));
    act(() => result.current.setSort('due'));
    expect(result.current.filter).toBe('active');
    expect(result.current.query).toBe('買い物');
    expect(result.current.tagFilter).toBe('家事');
    expect(result.current.sort).toBe('due');
  });

  it('今日のみ・検索の開閉・統計の表示はトグルで切り替わる', () => {
    const { result } = renderHook(() => useViewSettings());
    act(() => result.current.toggleTodayOnly());
    act(() => result.current.toggleSearchOpen());
    act(() => result.current.toggleShowStats());
    expect(result.current.todayOnly).toBe(true);
    expect(result.current.searchOpen).toBe(true);
    expect(result.current.showStats).toBe(true);
    act(() => result.current.toggleTodayOnly());
    expect(result.current.todayOnly).toBe(false);
  });

  it('検索の開閉は setSearchOpen でも切り替えられる（ショートカット用）', () => {
    const { result } = renderHook(() => useViewSettings());
    act(() => result.current.setSearchOpen(true));
    expect(result.current.searchOpen).toBe(true);
    act(() => result.current.setSearchOpen(false));
    expect(result.current.searchOpen).toBe(false);
  });
});
