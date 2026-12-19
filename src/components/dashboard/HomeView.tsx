import { useState, useMemo } from 'react';
import {
  Play,
  Zap,
  Check,
  ArrowRight,
  Clock,
  Snowflake,
  Swords,
  BookOpenText,
  Library,
  Trash2,
  Pencil,
  Send,
  Sparkles,
  FilePenLine,
  Bell,
  Volume2,
  CheckCircle2,
} from 'lucide-react';
import type { AppStore, InboxItem, NavKey, Quest } from '../../types';
import { MottoCarousel } from './MottoCarousel';
import { formatMinutes, getOffsetDateStr, getTodayStr } from '../../utils/date';
import { isDailyCompletedToday, pickFocusQuest, QUEST_TYPE_META, PRIORITY_META } from '../../utils/rpg';
import { playSoftChime } from '../../hooks/useReminderEngine';

interface HomeViewProps {
  store: AppStore;
  onAddMotto: (payload: { text: string; author: string; kind: 'quote' | 'principle'; tag: string }) => void;
  onTogglePinMotto: (id: string) => void;
  onDeleteMotto: (id: string) => void;
  onToggleDailyComplete: (questId: string) => void;
  onStartFocus: (quest: Quest, mode: 'pomodoro' | 'micro' | 'stopwatch', minutes?: number) => void;
  onNavigate: (nav: NavKey, targetId?: string) => void;
  onAddInbox: (payload: { text: string; source: string; tag: string; isImpulse: boolean }) => void;
  onUpdateInbox: (item: InboxItem) => void;
  onUpdateScratchpad: (text: string) => void;
  onConvertInboxToQuest: (inboxId: string) => void;
  onConvertInboxToNote: (inboxId: string) => void;
  onConvertInboxToCoolingVault: (inboxId: string) => void;
  onDeleteInbox: (inboxId: string) => void;
  onToggleQuestReminder: (questId: string, enabled: boolean, time?: string) => void;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestPermission: () => void;
  onNotify: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

export function HomeView({
  store,
  onAddMotto,
  onTogglePinMotto,
  onDeleteMotto,
  onToggleDailyComplete,
  onStartFocus,
  onNavigate,
  onAddInbox,
  onUpdateInbox,
  onUpdateScratchpad,
  onConvertInboxToQuest,
  onConvertInboxToNote,
  onConvertInboxToCoolingVault,
  onDeleteInbox,
  onToggleQuestReminder,
  notificationPermission,
  onRequestPermission,
  onNotify,
}: HomeViewProps) {
  const today = getTodayStr();
  const focusQuest = useMemo(() => pickFocusQuest(store.quests), [store.quests]);
  const nextStep = focusQuest?.steps.find((s) => !s.done)?.text;

  const dailyQuests = useMemo(
    () => store.quests.filter((q) => q.type === 'daily' && q.status !== 'archived'),
    [store.quests],
  );
  const dailyDoneCount = dailyQuests.filter((q) => isDailyCompletedToday(q)).length;
  const dailyPct = dailyQuests.length > 0 ? Math.round((dailyDoneCount / dailyQuests.length) * 100) : 0;

  const mainQuests = useMemo(
    () => store.quests.filter((q) => q.type === 'main' && q.status === 'active').slice(0, 4),
    [store.quests],
  );

  const [reminderFilter, setReminderFilter] = useState<'all' | 'enabled'>('all');

  const activeReminderQuests = useMemo(
    () =>
      store.quests
        .filter((q) => q.status === 'active')
        .sort((a, b) => {
          const enDiff = Number(Boolean(b.reminder?.enabled)) - Number(Boolean(a.reminder?.enabled));
          if (enDiff !== 0) return enDiff;
          return (a.reminder?.time || '23:59').localeCompare(b.reminder?.time || '23:59');
        }),
    [store.quests],
  );
  const enabledReminderCount = activeReminderQuests.filter((q) => q.reminder?.enabled).length;
  const visibleReminderQuests =
    reminderFilter === 'enabled'
      ? activeReminderQuests.filter((q) => q.reminder?.enabled)
      : activeReminderQuests;

  const last7Days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const date = getOffsetDateStr(i - 6);
      const mins = store.focusSessions
        .filter((s) => s.date === date)
        .reduce((acc, s) => acc + s.minutes, 0);
      return {
        date,
        label: i === 6 ? '今' : date.slice(8),
        mins,
      };
    });
  }, [store.focusSessions]);

  const todayMins = last7Days[6]?.mins || 0;
  const weekMins = last7Days.reduce((acc, d) => acc + d.mins, 0);
  const maxDayMins = Math.max(30, ...last7Days.map((d) => d.mins));
  const impulseCount = store.inbox.filter((i) => i.isImpulse).length;

  const recentSummaries = useMemo(
    () =>
      store.quests
        .flatMap((q) =>
          (q.summaryLogs || []).map((log) => ({
            id: log.id,
            questTitle: q.title,
            date: log.date.slice(0, 10),
            durationMinutes: log.durationMinutes,
            content: log.content,
          })),
        )
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 3),
    [store.quests],
  );

  // Side Flash Thought / Scratchpad widget state
  const [padTab, setPadTab] = useState<'inbox' | 'scratch'>('inbox');
  const [quickText, setQuickText] = useState('');
  const [quickImpulse, setQuickImpulse] = useState(false);
  const [editingInboxId, setEditingInboxId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{ text: string; source: string; isImpulse: boolean }>({
    text: '',
    source: '',
    isImpulse: false,
  });

  const handleQuickAddInbox = (e: React.FormEvent) => {
    e.preventDefault();
    const val = quickText.trim();
    if (!val) return;
    onAddInbox({
      text: val,
      source: quickImpulse ? '冲动念头' : '主页速记',
      tag: quickImpulse ? '冲动冷静' : '闪念',
      isImpulse: quickImpulse,
    });
    setQuickText('');
    setQuickImpulse(false);
  };

  const startEditInbox = (item: InboxItem) => {
    setEditingInboxId(item.id);
    setEditDraft({ text: item.text, source: item.source, isImpulse: item.isImpulse });
  };

  const commitEditInbox = (item: InboxItem) => {
    if (!editDraft.text.trim()) return;
    onUpdateInbox({
      ...item,
      text: editDraft.text.trim(),
      source: editDraft.source.trim() || item.source,
      isImpulse: editDraft.isImpulse,
    });
    setEditingInboxId(null);
  };

  return (
    <div className="space-y-4">
      {/* Motto & Principles Carousel (default 1 min rotation) */}
      <MottoCarousel
        mottos={store.mottos}
        onAddMotto={onAddMotto}
        onTogglePin={onTogglePinMotto}
        onDeleteMotto={onDeleteMotto}
      />

      {/* Crisp 4-Card Key Metrics Strip for instant visual clarity */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="iu-panel border-t-2 border-t-blue-600 px-4 py-3">
          <div className="flex items-center justify-between text-[11.5px] font-medium text-zinc-500">
            <span>今日委托进度</span>
            <span className="num text-[11px] font-semibold text-blue-700">{dailyPct}%</span>
          </div>
          <div className="num mt-1 text-[22px] font-bold leading-tight tracking-tight text-zinc-900">
            {dailyDoneCount}
            <span className="ml-1 text-[13px] font-normal text-zinc-400">/ {dailyQuests.length}</span>
          </div>
        </div>

        <div className="iu-panel border-t-2 border-t-emerald-600 px-4 py-3">
          <div className="text-[11.5px] font-medium text-zinc-500">今日专注时长</div>
          <div className="num mt-1 text-[22px] font-bold leading-tight tracking-tight text-zinc-900">
            {todayMins}
            <span className="ml-1 text-[13px] font-normal text-zinc-400">分钟</span>
          </div>
        </div>

        <div className="iu-panel border-t-2 border-t-amber-500 px-4 py-3">
          <div className="flex items-center justify-between text-[11.5px] font-medium text-zinc-500">
            <span>待整理闪念</span>
            {impulseCount > 0 && (
              <span className="num rounded bg-amber-50 border border-amber-200 px-1 py-0.5 text-[10px] font-semibold leading-none text-amber-800">
                冷静 {impulseCount}
              </span>
            )}
          </div>
          <div className="num mt-1 text-[22px] font-bold leading-tight tracking-tight text-zinc-900">
            {store.inbox.length}
            <span className="ml-1 text-[13px] font-normal text-zinc-400">条</span>
          </div>
        </div>

        <div className="iu-panel border-t-2 border-t-zinc-900 px-4 py-3">
          <div className="text-[11.5px] font-medium text-zinc-500">连续活跃节奏</div>
          <div className="num mt-1 text-[22px] font-bold leading-tight tracking-tight text-zinc-900">
            {store.profile.streakDays}
            <span className="ml-1 text-[13px] font-normal text-zinc-400">天 · {store.notes.length} 篇笔记</span>
          </div>
        </div>
      </div>

      {/* Top Grid: SINGLE Dark Ink Surface Focus Launcher + Daily Commissions */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* ONLY #0e0e11 dark emphasis block in the viewport */}
        <section className="iu-ink-surface flex flex-col justify-between p-5 xl:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-zinc-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                此刻聚焦 · 行动启动台
              </span>
              {focusQuest && (
                <span className="rounded bg-white/10 px-2 py-0.5 text-[10.5px] font-semibold text-zinc-200">
                  {QUEST_TYPE_META[focusQuest.type].label}
                </span>
              )}
            </div>

            {focusQuest ? (
              <>
                <h2 className="mt-3 text-[18.5px] font-semibold leading-snug tracking-tight text-white">
                  {focusQuest.title}
                </h2>
                <div className="mt-3 rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-2.5">
                  <div className="text-[10.5px] font-medium text-emerald-300">大脑宕机时，只需先做这一步</div>
                  <div className="mt-1 text-[13.5px] font-medium text-white">
                    {nextStep || focusQuest.description || '打开任务开始执行前 2 分钟'}
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-3 text-[11.5px] text-zinc-400">
                  <span className="num">进度 {focusQuest.progress}%</span>
                  <span className="num">已投入 {formatMinutes(focusQuest.trackedMinutes)}</span>
                  <span className="num text-amber-300">奖励 +{focusQuest.xpReward} XP</span>
                </div>
              </>
            ) : (
              <div className="mt-4">
                <h2 className="text-[18px] font-semibold text-white">
                  {store.quests.length === 0 ? '空间已就绪，添加你的第一件小事' : '今日核心委托已全部清空'}
                </h2>
                <p className="mt-1.5 text-[13px] text-zinc-400">
                  {store.quests.length === 0
                    ? '可以先在右侧「闪念与草稿纸」倒出脑中杂念，或点击右上角新建任务。'
                    : '可以安心放松，或去思考笔记里写一条今日复盘原则。'}
                </p>
              </div>
            )}
          </div>

          {focusQuest && (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button
                onClick={() => onStartFocus(focusQuest, 'pomodoro', 25)}
                className="iu-pressable inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-4 text-[13px] font-semibold text-zinc-900 hover:bg-zinc-200"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                开始 25 分钟专注
              </button>
              <button
                onClick={() => onStartFocus(focusQuest, 'micro', 2)}
                className="iu-pressable inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-[12.5px] font-medium text-zinc-200 hover:bg-white/10"
              >
                <Zap className="h-3.5 w-3.5 text-amber-300" />
                2 分钟微启动
              </button>
            </div>
          )}
        </section>

        {/* Daily Commissions Strip */}
        <section className="iu-panel p-4 md:p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[14.5px] font-semibold text-zinc-900">每日委托</h2>
              <span className="num rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700">
                {dailyDoneCount} / {dailyQuests.length}
              </span>
            </div>
            <button
              onClick={() => onNavigate('quests')}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-zinc-500 hover:text-zinc-900"
            >
              管理全部任务
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-300"
                style={{ width: `${dailyPct}%` }}
              />
            </div>
            <span className="num text-[12px] font-bold text-blue-700">{dailyPct}%</span>
          </div>

          {dailyQuests.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-zinc-200 bg-zinc-50 py-8 text-center text-[13px] text-zinc-400">
              暂无每日委托，去「任务面板」添加 2~4 个能稳住节奏的小习惯吧。
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {dailyQuests.map((q) => {
                const done = isDailyCompletedToday(q);
                return (
                  <div
                    key={q.id}
                    className={`iu-card border-l-[3px] flex items-start justify-between gap-2.5 p-3 ${
                      done
                        ? 'border-l-emerald-500 bg-zinc-50/80'
                        : q.priority === 'high'
                          ? 'border-l-rose-500'
                          : 'border-l-blue-500'
                    }`}
                  >
                    <button
                      onClick={() => onToggleDailyComplete(q.id)}
                      className="flex items-start gap-2.5 text-left min-w-0 flex-1"
                    >
                      <span
                        className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border transition ${
                          done
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-zinc-300 bg-white hover:border-zinc-900'
                        }`}
                      >
                        {done && <Check className="h-3 w-3 stroke-[2.5]" />}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-[13px] font-medium leading-snug ${
                            done ? 'text-zinc-400 line-through' : 'text-zinc-900'
                          }`}
                        >
                          {q.title}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-400">
                          <span className="num font-medium text-zinc-500">+{q.xpReward} XP</span>
                          {q.reminder?.enabled && (
                            <span className="num inline-flex items-center gap-0.5 font-mono text-zinc-500">
                              <Clock className="h-3 w-3" />
                              {q.reminder.time}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                    {!done && (
                      <button
                        onClick={() => onStartFocus(q, 'pomodoro', 25)}
                        className="iu-pressable shrink-0 rounded-md bg-zinc-100 px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-900 hover:text-white"
                        title="开始计时"
                      >
                        专注
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Lower Two-Column Workspace: Left (Main Quests + Focus Chart + Summaries) | Right (Prominent Flash Notes & Scratchpad) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-7">
          {/* Active Main Quests */}
          <section className="iu-panel p-4 md:p-5">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-zinc-900" />
                <h2 className="text-[14.5px] font-semibold text-zinc-900">活跃主线任务</h2>
              </div>
              <button
                onClick={() => onNavigate('quests')}
                className="text-[12px] font-medium text-zinc-500 hover:text-zinc-900"
              >
                查看全部 →
              </button>
            </div>
            <div className="mt-2 divide-y divide-zinc-100">
              {mainQuests.length === 0 ? (
                <div className="py-6 text-center text-[13px] text-zinc-400">暂无活跃主线任务</div>
              ) : (
                mainQuests.map((q) => {
                  const firstUnchecked = q.steps.find((s) => !s.done)?.text;
                  return (
                    <div
                      key={q.id}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1 pr-3">
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${PRIORITY_META[q.priority].dotClass}`} />
                          <button
                            onClick={() => onNavigate('quests', q.id)}
                            className="truncate text-left text-[13.5px] font-semibold text-zinc-900 hover:underline"
                          >
                            {q.title}
                          </button>
                          {q.priority === 'high' && (
                            <span className="shrink-0 rounded border border-rose-200 bg-rose-50 px-1 py-0.5 text-[9.5px] font-semibold leading-none text-rose-700">
                              重点
                            </span>
                          )}
                        </div>
                        <div className="mt-1 pl-4 text-[12px] text-zinc-500 truncate">
                          下一步：{firstUnchecked || '准备总结归档'}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 pl-4 sm:pl-0 shrink-0">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-zinc-100">
                          <div className="h-full rounded-full bg-zinc-900" style={{ width: `${q.progress}%` }} />
                        </div>
                        <span className="num w-9 text-right text-[12px] font-bold text-zinc-900">
                          {q.progress}%
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Interactive Task Reminder Management directly on Home */}
          <section className="iu-panel border-l-[3px] border-l-zinc-900 p-4 md:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100">
              <div className="flex flex-wrap items-center gap-2">
                <Bell className="h-4 w-4 text-zinc-800" />
                <h2 className="text-[14.5px] font-semibold text-zinc-900">任务定时提醒</h2>
                <span className="num rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-blue-700">
                  已开启 {enabledReminderCount}
                </span>
                <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5">
                  <button
                    onClick={() => setReminderFilter('all')}
                    className={`rounded-[5px] px-2 py-0.5 text-[11px] font-medium transition ${
                      reminderFilter === 'all' ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    全部
                  </button>
                  <button
                    onClick={() => setReminderFilter('enabled')}
                    className={`rounded-[5px] px-2 py-0.5 text-[11px] font-medium transition ${
                      reminderFilter === 'enabled' ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    已开启
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => {
                    playSoftChime();
                    onNotify('已播放提示音预览', 'default');
                  }}
                  className="iu-pressable inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-600 hover:border-zinc-900 hover:text-zinc-900"
                >
                  <Volume2 className="h-3 w-3" />
                  试听提示音
                </button>
                {notificationPermission !== 'granted' ? (
                  <button
                    onClick={onRequestPermission}
                    className="iu-pressable h-7 rounded-md bg-zinc-900 px-2.5 text-[11px] font-semibold text-white hover:bg-zinc-700"
                  >
                    开启桌面通知
                  </button>
                ) : (
                  <span className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    桌面通知已就绪
                  </span>
                )}
                <button
                  onClick={() => onNavigate('reminders')}
                  className="ml-1 text-[11.5px] font-medium text-zinc-500 hover:text-zinc-900"
                >
                  邮件简报 →
                </button>
              </div>
            </div>

            <div className="max-h-[260px] divide-y divide-zinc-100 overflow-y-auto pr-0.5">
              {visibleReminderQuests.length === 0 ? (
                <div className="py-6 text-center text-[12.5px] text-zinc-400">
                  {reminderFilter === 'enabled' ? '暂未开启任何任务定时提醒，切到「全部」可快速开启' : '暂无活跃任务可设置提醒'}
                </div>
              ) : (
                visibleReminderQuests.map((q) => {
                  const enabled = Boolean(q.reminder?.enabled);
                  return (
                    <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${QUEST_TYPE_META[q.type].badgeClass}`}>
                          {QUEST_TYPE_META[q.type].shortLabel}
                        </span>
                        <button
                          onClick={() => onNavigate('quests', q.id)}
                          className={`truncate text-left text-[13px] font-medium hover:underline ${
                            enabled ? 'text-zinc-900' : 'text-zinc-500'
                          }`}
                        >
                          {q.title}
                        </button>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="time"
                          value={q.reminder?.time || '20:00'}
                          onChange={(e) => onToggleQuestReminder(q.id, true, e.target.value)}
                          className={`num h-7 rounded-md border px-1.5 text-[11.5px] outline-none focus:border-zinc-900 ${
                            enabled
                              ? 'border-zinc-300 bg-white font-semibold text-zinc-900'
                              : 'border-zinc-200 bg-zinc-50 text-zinc-500'
                          }`}
                        />
                        <button
                          onClick={() => onToggleQuestReminder(q.id, !enabled, q.reminder?.time || '20:00')}
                          className={`relative h-5 w-9 rounded-full transition ${enabled ? 'bg-zinc-900' : 'bg-zinc-300'}`}
                          aria-label={`开关 ${q.title} 的定时提醒`}
                        >
                          <span
                            className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition ${
                              enabled ? 'left-[18px]' : 'left-0.5'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Focus Analytics + Latest Task Summaries */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="iu-panel p-4 md:p-5">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                <h2 className="text-[14px] font-semibold text-zinc-900">近 7 天专注时长</h2>
                <span className="num text-[11.5px] font-semibold text-zinc-700">累计 {weekMins}m</span>
              </div>
              <div className="mt-4 flex h-[112px] items-end justify-between gap-2 px-1">
                {last7Days.map((d) => {
                  const hPct = d.mins === 0 ? 4 : Math.max(12, Math.round((d.mins / maxDayMins) * 100));
                  const isToday = d.date === today;
                  return (
                    <div key={d.date} className="flex flex-1 flex-col items-center gap-1.5">
                      <span className="num text-[10px] font-medium text-zinc-500">{d.mins > 0 ? d.mins : ''}</span>
                      <div className="flex h-[74px] w-full items-end justify-center">
                        <div
                          className={`w-full max-w-[26px] rounded-t-md transition-all ${
                            isToday ? 'bg-zinc-900' : d.mins > 0 ? 'bg-blue-500/75' : 'bg-zinc-100'
                          }`}
                          style={{ height: `${hPct}%` }}
                          title={`${d.date}: ${d.mins} 分钟`}
                        />
                      </div>
                      <span className={`num text-[11px] ${isToday ? 'font-bold text-zinc-900' : 'text-zinc-500'}`}>
                        {d.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="iu-panel p-4 md:p-5">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                <h2 className="text-[14px] font-semibold text-zinc-900">最新任务总结</h2>
                <button
                  onClick={() => onNavigate('quests')}
                  className="text-[12px] font-medium text-zinc-500 hover:text-zinc-900"
                >
                  全部任务 →
                </button>
              </div>
              {recentSummaries.length > 0 ? (
                <div className="mt-2.5 space-y-2">
                  {recentSummaries.map((s) => (
                    <div key={s.id} className="rounded-lg border border-zinc-100 bg-zinc-50/90 px-2.5 py-2 text-[11.5px] text-zinc-600">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="truncate font-semibold text-zinc-800">{s.questTitle}</span>
                        <span className="num shrink-0 text-[10.5px] text-zinc-400">
                          {s.durationMinutes > 0 ? `${s.durationMinutes}m · ` : ''}{s.date.slice(5)}
                        </span>
                      </div>
                      <p className="line-clamp-2 leading-relaxed">{s.content}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-[12px] text-zinc-400">
                  暂无总结记录，专注完成后记得写 1 句话留痕
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Right: PROMINENT Flash Thoughts & Scratchpad Side Panel */}
        <aside className="xl:col-span-5">
          <section className="iu-panel border-t-2 border-t-zinc-900 p-4 md:p-5 flex flex-col h-full">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-600" />
                <h2 className="text-[14.5px] font-semibold text-zinc-900">闪念与草稿纸</h2>
                <span className="num rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-800">
                  {store.inbox.length}
                </span>
              </div>
              <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5">
                <button
                  onClick={() => setPadTab('inbox')}
                  className={`inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1 text-[11.5px] font-medium transition ${
                    padTab === 'inbox' ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  闪念清单
                </button>
                <button
                  onClick={() => setPadTab('scratch')}
                  className={`inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1 text-[11.5px] font-medium transition ${
                    padTab === 'scratch' ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  <FilePenLine className="h-3 w-3" />
                  自由草稿纸
                </button>
              </div>
            </div>

            {padTab === 'inbox' ? (
              <div className="mt-3 flex flex-1 flex-col gap-3">
                {/* Inline Quick Add Form */}
                <form onSubmit={handleQuickAddInbox} className="rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 space-y-2">
                  <textarea
                    rows={2}
                    value={quickText}
                    onChange={(e) => setQuickText(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        handleQuickAddInbox(e);
                      }
                    }}
                    placeholder="随时写下一个闪念、链接、待查内容或冲动想法… (Ctrl+Enter 记下)"
                    className="w-full resize-none rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-[13px] text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-zinc-900"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setQuickImpulse((v) => !v)}
                      className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition ${
                        quickImpulse
                          ? 'border-blue-200 bg-blue-50 text-blue-700'
                          : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400'
                      }`}
                    >
                      <Snowflake className="h-3 w-3" />
                      冲动冷静 24h
                    </button>
                    <button
                      type="submit"
                      disabled={!quickText.trim()}
                      className="iu-pressable inline-flex h-7 items-center gap-1 rounded-md bg-zinc-900 px-3 text-[11.5px] font-semibold text-white hover:bg-zinc-700 disabled:opacity-40"
                    >
                      <Send className="h-3 w-3" />
                      记下
                    </button>
                  </div>
                </form>

                {/* Inline Editable Flash Thoughts List */}
                <div className="flex-1 space-y-2.5 max-h-[380px] overflow-y-auto pr-0.5">
                  {store.inbox.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 py-8 text-center text-[12.5px] text-zinc-400">
                      闪念清单空空的，大脑很清爽。
                    </div>
                  ) : (
                    store.inbox.map((item) => {
                      const isEditing = editingInboxId === item.id;
                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl border border-l-[3px] p-3 transition ${
                            item.isImpulse
                              ? 'border-blue-200 border-l-blue-600 bg-blue-50/30'
                              : 'border-zinc-200 border-l-amber-500 bg-white'
                          }`}
                        >
                          {isEditing ? (
                            <div className="space-y-2">
                              <textarea
                                autoFocus
                                rows={2}
                                value={editDraft.text}
                                onChange={(e) => setEditDraft((d) => ({ ...d, text: e.target.value }))}
                                className="w-full resize-none rounded-lg border border-zinc-900 bg-white px-2.5 py-1.5 text-[13px] outline-none"
                              />
                              <div className="flex flex-wrap items-center gap-1.5">
                                <input
                                  value={editDraft.source}
                                  onChange={(e) => setEditDraft((d) => ({ ...d, source: e.target.value }))}
                                  placeholder="来源"
                                  className="h-7 w-[100px] rounded-md border border-zinc-200 bg-white px-2 text-[11.5px] outline-none focus:border-zinc-900"
                                />
                                <button
                                  type="button"
                                  onClick={() => setEditDraft((d) => ({ ...d, isImpulse: !d.isImpulse }))}
                                  className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium ${
                                    editDraft.isImpulse
                                      ? 'border-blue-200 bg-blue-50 text-blue-700'
                                      : 'border-zinc-200 bg-white text-zinc-600'
                                  }`}
                                >
                                  <Snowflake className="h-3 w-3" />
                                  冷静24h
                                </button>
                                <div className="ml-auto flex gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setEditingInboxId(null)}
                                    className="h-7 rounded-md border border-zinc-200 bg-white px-2 text-[11px] text-zinc-600"
                                  >
                                    取消
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => commitEditInbox(item)}
                                    className="h-7 rounded-md bg-zinc-900 px-2.5 text-[11px] font-semibold text-white"
                                  >
                                    保存
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-2">
                                <p
                                  onClick={() => startEditInbox(item)}
                                  className="flex-1 cursor-text text-[13px] leading-relaxed text-zinc-800 hover:text-zinc-950"
                                  title="点击直接编辑"
                                >
                                  {item.text}
                                </p>
                                <div className="flex shrink-0 items-center gap-0.5">
                                  <button
                                    onClick={() => startEditInbox(item)}
                                    className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                                    title="编辑闪念"
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </button>
                                  <button
                                    onClick={() => onDeleteInbox(item.id)}
                                    className="rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                                    title="放下 / 删除"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1.5 text-[10.5px] text-zinc-500">
                                  <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5">
                                    {item.source}
                                  </span>
                                  {item.isImpulse && (
                                    <span className="inline-flex items-center gap-0.5 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-semibold text-blue-700">
                                      <Snowflake className="h-2.5 w-2.5" />
                                      冷静中
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => onConvertInboxToQuest(item.id)}
                                    className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-700 hover:border-zinc-900 hover:bg-zinc-900 hover:text-white"
                                  >
                                    转任务
                                  </button>
                                  <button
                                    onClick={() => onConvertInboxToNote(item.id)}
                                    className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-700 hover:border-zinc-900 hover:bg-zinc-900 hover:text-white"
                                  >
                                    转笔记
                                  </button>
                                  <button
                                    onClick={() => onConvertInboxToCoolingVault(item.id)}
                                    className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-700 hover:border-zinc-900 hover:bg-zinc-900 hover:text-white"
                                  >
                                    存图鉴
                                  </button>
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-3 flex flex-1 flex-col gap-2.5">
                <div className="text-[11.5px] text-zinc-500">
                  像桌上草稿纸一样随便涂写，自动保存在当前用户空间，不占大脑内存。
                </div>
                <textarea
                  value={store.scratchpad || ''}
                  onChange={(e) => onUpdateScratchpad(e.target.value)}
                  placeholder="此刻脑子里乱糟糟的话、待查的词、临时电话或灵感片段，全部先丢这里…"
                  className="min-h-[300px] flex-1 w-full resize-none rounded-xl border border-amber-200/90 bg-[#fffdf7] p-3.5 text-[13.5px] leading-relaxed text-zinc-800 placeholder:text-zinc-400 outline-none focus:border-amber-500"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="num text-[11px] text-zinc-400">
                    {(store.scratchpad || '').length} 字 · 自动保存
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!(store.scratchpad || '').trim()}
                      onClick={() => {
                        const text = (store.scratchpad || '').trim();
                        if (!text) return;
                        onAddInbox({
                          text,
                          source: '草稿纸',
                          tag: '闪念',
                          isImpulse: false,
                        });
                        onUpdateScratchpad('');
                        setPadTab('inbox');
                      }}
                      className="iu-pressable h-7 rounded-md bg-zinc-900 px-2.5 text-[11.5px] font-semibold text-white hover:bg-zinc-700 disabled:opacity-40"
                    >
                      整段转为闪念
                    </button>
                    <button
                      type="button"
                      disabled={!(store.scratchpad || '').trim()}
                      onClick={() => onUpdateScratchpad('')}
                      className="h-7 rounded-md border border-zinc-200 bg-white px-2.5 text-[11.5px] text-zinc-600 hover:border-zinc-900 disabled:opacity-40"
                    >
                      清空
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
