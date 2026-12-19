import { useState, useRef, useEffect } from 'react';
import { Bell, Search, Menu, Plus, Volume2, VolumeX, Clock, Check, WifiOff } from 'lucide-react';
import type { DueReminder, NavKey, Quest } from '../../types';
import { QUEST_TYPE_META } from '../../utils/rpg';

const PAGE_TITLES: Record<NavKey, { title: string; subtitle: string }> = {
  home: { title: '今日总览', subtitle: '清空杂念，看清此刻最重要的一步' },
  quests: { title: '任务面板', subtitle: '每日委托 · 主线突破 · 周期维护 · 支线探索' },
  notes: { title: '思考笔记', subtitle: '四段式科学复盘 · 富文本样式 · 思维导图' },
  files: { title: '本地文档', subtitle: '上传 .txt / .md，预览概览并一键本地打开' },
  vault: { title: '个人图鉴', subtitle: '书籍 · 游戏 · 学习运动计划 · 道具装备 · 人生理想' },
  reminders: { title: '提醒简报', subtitle: '任务提醒 · 邮件简报 · 演进路线图' },
};

interface TopbarProps {
  activeNav: NavKey;
  onOpenMobileMenu: () => void;
  onOpenPalette: (mode: 'search' | 'capture') => void;
  dueReminders: DueReminder[];
  upcomingQuests: Quest[];
  onDismissReminder: (key: string) => void;
  onSnoozeReminder: (key: string) => void;
  onCompleteQuestFromReminder: (questId: string, reminderKey: string) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestPermission: () => void;
  offline: boolean;
  saving: boolean;
  onQuickAddQuest: () => void;
}

export function Topbar({
  activeNav,
  onOpenMobileMenu,
  onOpenPalette,
  dueReminders,
  upcomingQuests,
  onDismissReminder,
  onSnoozeReminder,
  onCompleteQuestFromReminder,
  soundEnabled,
  onToggleSound,
  notificationPermission,
  onRequestPermission,
  offline,
  saving,
  onQuickAddQuest,
}: TopbarProps) {
  const [bellOpen, setBellOpen] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const meta = PAGE_TITLES[activeNav];
  const nowStr = new Date().toLocaleDateString('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  });

  return (
    <header className="sticky top-0 z-30 flex h-[60px] shrink-0 items-center justify-between border-b border-zinc-200 bg-white/95 px-4 backdrop-blur-sm md:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 hover:border-zinc-900 lg:hidden"
          aria-label="打开菜单"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h1 className="truncate text-[16px] font-semibold tracking-tight text-zinc-900">{meta.title}</h1>
            <span className="num hidden rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-500 sm:inline-block">
              {nowStr}
            </span>
            {offline && (
              <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-800">
                <WifiOff className="h-3 w-3" />
                离线缓存
              </span>
            )}
            {!offline && saving && (
              <span className="text-[11px] text-zinc-400">正在同步…</span>
            )}
          </div>
          <p className="hidden truncate text-[12px] text-zinc-500 md:block">{meta.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Global search trigger */}
        <button
          onClick={() => onOpenPalette('search')}
          className="iu-pressable hidden h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 text-[12.5px] text-zinc-500 hover:border-zinc-900 hover:bg-white hover:text-zinc-900 sm:inline-flex md:w-[220px]"
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1 text-left">检索任务、笔记、文档…</span>
          <kbd className="rounded border border-zinc-200 bg-white px-1 py-0.5 font-mono text-[10px] text-zinc-400">
            ⌘K
          </kbd>
        </button>
        <button
          onClick={() => onOpenPalette('search')}
          className="iu-pressable inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-900 sm:hidden"
          aria-label="全局检索"
        >
          <Search className="h-4 w-4" />
        </button>

        {/* Reminder bell popover */}
        <div className="relative" ref={popRef}>
          <button
            onClick={() => setBellOpen((v) => !v)}
            className="iu-pressable relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-900 hover:text-zinc-900"
            aria-label="任务提醒"
          >
            <Bell className="h-4 w-4" />
            {dueReminders.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
            )}
          </button>

          {bellOpen && (
            <div className="absolute right-0 mt-2 w-[320px] overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_4px_16px_rgba(0,0,0,0.08)]">
              <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
                <div className="text-[13px] font-semibold text-zinc-900">任务提醒</div>
                <button
                  onClick={onToggleSound}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                >
                  {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  {soundEnabled ? '提示音开' : '静音'}
                </button>
              </div>

              {notificationPermission === 'default' && (
                <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50 px-4 py-2 text-[11.5px] text-zinc-600">
                  <span>开启桌面系统通知弹窗</span>
                  <button
                    onClick={onRequestPermission}
                    className="rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-zinc-700"
                  >
                    授权
                  </button>
                </div>
              )}

              <div className="max-h-[320px] overflow-y-auto divide-y divide-zinc-100">
                {dueReminders.length > 0 && (
                  <div className="p-3">
                    <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-wide text-rose-600">
                      已到点 ({dueReminders.length})
                    </div>
                    <div className="space-y-2">
                      {dueReminders.map((r) => (
                        <div key={r.key} className="rounded-xl border border-rose-200 bg-rose-50/50 p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[12.5px] font-medium text-zinc-900">{r.title}</span>
                            <span className="num shrink-0 font-mono text-[11px] font-semibold text-rose-700">
                              {r.time}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center gap-1.5">
                            <button
                              onClick={() => onCompleteQuestFromReminder(r.questId, r.key)}
                              className="inline-flex items-center gap-1 rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-zinc-700"
                            >
                              <Check className="h-3 w-3" /> 完成
                            </button>
                            <button
                              onClick={() => onSnoozeReminder(r.key)}
                              className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-600 hover:border-zinc-900"
                            >
                              稍后15分
                            </button>
                            <button
                              onClick={() => onDismissReminder(r.key)}
                              className="ml-auto text-[11px] text-zinc-500 hover:text-zinc-900"
                            >
                              忽略
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="p-3">
                  <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-wide text-zinc-400">
                    今日定时提醒
                  </div>
                  {upcomingQuests.length === 0 ? (
                    <div className="py-4 text-center text-[12px] text-zinc-400">暂无开启提醒的待办任务</div>
                  ) : (
                    <div className="space-y-1.5">
                      {upcomingQuests.map((q) => (
                        <div
                          key={q.id}
                          className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-[12px]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`shrink-0 rounded border px-1 py-0.5 text-[9.5px] font-semibold leading-none ${QUEST_TYPE_META[q.type].badgeClass}`}
                            >
                              {QUEST_TYPE_META[q.type].shortLabel}
                            </span>
                            <span className="truncate text-zinc-700">{q.title}</span>
                          </div>
                          <span className="num inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-zinc-500">
                            <Clock className="h-3 w-3" />
                            {q.reminder?.time}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <button
          onClick={onQuickAddQuest}
          className="iu-pressable inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-[12.5px] font-semibold text-white hover:bg-zinc-700"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">新建任务</span>
        </button>
      </div>
    </header>
  );
}
