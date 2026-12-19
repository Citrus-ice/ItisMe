import type { Quest, QuestType, Priority } from '../types';
import { getTodayStr } from './date';

export function isDailyCompletedToday(quest: Quest): boolean {
  if (quest.type !== 'daily') return quest.status === 'completed';
  return quest.lastCompletedDate === getTodayStr();
}

export function isQuestDone(quest: Quest): boolean {
  return quest.type === 'daily' ? isDailyCompletedToday(quest) : quest.status === 'completed';
}

export function computeLevelInfo(totalXp: number) {
  // Progressive RPG curve: Lv1=0..299, Lv2=300..699, Lv3=700..1199, ...
  let level = 1;
  let remaining = Math.max(0, totalXp);
  let needed = 300;
  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = 300 + (level - 1) * 100;
  }
  const pct = Math.min(100, Math.round((remaining / needed) * 100));
  return {
    level,
    currentXp: remaining,
    nextLevelXp: needed,
    pct,
    rankTitle:
      level >= 15
        ? '清醒大师'
        : level >= 10
          ? '自律筑基者'
          : level >= 6
            ? '秩序行者'
            : level >= 3
              ? '专注学徒'
              : '初阶旅人',
  };
}

export const QUEST_TYPE_META: Record<
  QuestType,
  { label: string; shortLabel: string; badgeClass: string; desc: string }
> = {
  daily: {
    label: '每日委托',
    shortLabel: '每日',
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-700',
    desc: '每天零点刷新，稳住生活基本盘',
  },
  main: {
    label: '主线任务',
    shortLabel: '主线',
    badgeClass: 'border-zinc-900 bg-zinc-900 text-white',
    desc: '决定长期走向的核心突破目标',
  },
  periodic: {
    label: '周期任务',
    shortLabel: '周期',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    desc: '按周/双周/月循环的系统维护',
  },
  side: {
    label: '支线委托',
    shortLabel: '支线',
    badgeClass: 'border-zinc-200 bg-zinc-50 text-zinc-700',
    desc: '灵活推进的探索、兴趣与整理事项',
  },
};

export const PRIORITY_META: Record<Priority, { label: string; dotClass: string; order: number }> = {
  high: { label: '高优先', dotClass: 'bg-rose-500', order: 0 },
  medium: { label: '中优先', dotClass: 'bg-amber-500', order: 1 },
  low: { label: '低优先', dotClass: 'bg-zinc-300', order: 2 },
};

export function pickFocusQuest(quests: Quest[]): Quest | null {
  const candidates = quests.filter((q) => q.status === 'active' && !isQuestDone(q));
  if (candidates.length === 0) return null;
  const typeWeight: Record<QuestType, number> = { daily: 0, main: 1, side: 2, periodic: 3 };
  return [...candidates].sort((a, b) => {
    const pDiff = PRIORITY_META[a.priority].order - PRIORITY_META[b.priority].order;
    if (pDiff !== 0) return pDiff;
    const tDiff = typeWeight[a.type] - typeWeight[b.type];
    if (tDiff !== 0) return tDiff;
    return b.progress - a.progress;
  })[0];
}
