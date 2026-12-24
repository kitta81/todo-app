import { Badge, Group, Paper, Stack, Text } from '@mantine/core';
import type { TaskStats } from '../domain/types';

interface StatsPanelProps {
  stats: TaskStats | undefined;
  overdueCount: number;
  dueTodayCount: number;
  dueTomorrowCount: number;
  dueThisWeekCount: number;
}

// 統計パネルと、期限リマインダーのバッジ群
export function StatsPanel({
  stats,
  overdueCount,
  dueTodayCount,
  dueTomorrowCount,
  dueThisWeekCount,
}: StatsPanelProps) {
  return (
    <>
      {stats && (
        <Paper withBorder p="sm" radius="md" mt="sm" role="region" aria-label="統計情報">
          <Stack gap={4}>
            <Text size="sm">
              合計 {stats.total} 件（完了 {stats.done} 件 ・ 未完了 {stats.active} 件）
            </Text>
            <Text size="sm">完了率 {stats.completionRate}%</Text>
            <Text size="sm">
              期限切れ {stats.overdue} 件 ・ 今日が期限 {stats.dueToday} 件 ・ 明日が期限{' '}
              {stats.dueTomorrow} 件 ・ 今週が期限 {stats.dueThisWeek} 件
            </Text>
            <Text size="sm">
              未完了の優先度：高 {stats.byPriority.high} 件 ・ 中 {stats.byPriority.medium} 件 ・ 低{' '}
              {stats.byPriority.low} 件 ・ なし {stats.noPriority} 件
            </Text>
            {stats.byTag.length > 0 && (
              <Group gap="xs">
                {stats.byTag.map(({ tag, count }) => (
                  <Badge key={tag} color="gray" variant="outline">
                    #{tag} {count} 件
                  </Badge>
                ))}
              </Group>
            )}
          </Stack>
        </Paper>
      )}
      {(overdueCount > 0 || dueTodayCount > 0 || dueTomorrowCount > 0 || dueThisWeekCount > 0) && (
        <Group gap="xs" mt="xs">
          {overdueCount > 0 && (
            <Badge color="red" variant="filled">
              期限切れ {overdueCount} 件
            </Badge>
          )}
          {dueTodayCount > 0 && (
            <Badge color="orange" variant="filled">
              今日が期限 {dueTodayCount} 件
            </Badge>
          )}
          {dueTomorrowCount > 0 && (
            <Badge color="yellow" variant="filled">
              明日が期限 {dueTomorrowCount} 件
            </Badge>
          )}
          {dueThisWeekCount > 0 && (
            <Badge color="teal" variant="filled">
              今週が期限 {dueThisWeekCount} 件
            </Badge>
          )}
        </Group>
      )}
    </>
  );
}
