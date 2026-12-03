import { useState } from 'react';
import type { Filter, SortKey } from '../domain/types';

// 表示設定の状態管理。絞り込み・並び替え・検索は Toolbar とタスク一覧の表示計算の
// 両方から使うため、専用フックに束ねて App 経由で共有する
export function useViewSettings() {
  const [filter, setFilter] = useState<Filter>('all');
  const [todayOnly, setTodayOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [sort, setSort] = useState<SortKey>('manual');
  const [searchOpen, setSearchOpen] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const toggleTodayOnly = () => setTodayOnly((prev) => !prev);
  const toggleSearchOpen = () => setSearchOpen((prev) => !prev);
  const toggleShowStats = () => setShowStats((prev) => !prev);

  return {
    filter,
    setFilter,
    todayOnly,
    toggleTodayOnly,
    query,
    setQuery,
    tagFilter,
    setTagFilter,
    sort,
    setSort,
    searchOpen,
    setSearchOpen,
    toggleSearchOpen,
    showStats,
    toggleShowStats,
  };
}

export type ViewSettings = ReturnType<typeof useViewSettings>;
