import { useState, useMemo } from 'react';
import {
  Check,
  Clock,
  Play,
  Plus,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  MessageSquarePlus,
  Snowflake,
  Swords,
  BookOpenText,
  Library,
  Archive,
  RotateCcw,
} from 'lucide-react';
import type { AppStore, Quest, QuestType } from '../../types';
import { isQuestDone, PRIORITY_META, QUEST_TYPE_META } from '../../utils/rpg';
import { formatMinutes } from '../../utils/date';
import { QuestModal } from './QuestModal';

interface QuestsViewProps {
  store: AppStore;
  highlightedId?: string;
  onToggleQuestDone: (questId: string) => void;
  onToggleStep: (questId: string, stepId: string) => void;
  onSaveQuest: (quest: Omit<Quest, 'id' | 'createdAt' | 'summaryLogs' | 'trackedMinutes'> & { id?: string }) => void;
  onDeleteQuest: (questId: string) => void;
  onArchiveQuest: (questId: string) => void;
  onRestoreQuest: (questId: string) => void;
  onAddSummary: (questId: string, content: string, durationMinutes: number) => void;
  onStartFocus: (quest: Quest, mode: 'pomodoro' | 'micro' | 'stopwatch', minutes?: number) => void;
  onAddInbox: (payload: { text: string; source: string; tag: string; isImpulse: boolean }) => void;
  onConvertInboxToQuest: (inboxId: string) => void;
  onConvertInboxToNote: (inboxId: string) => void;
  onConvertInboxToCoolingVault: (inboxId: string) => void;
  onDeleteInbox: (inboxId: string) => void;
}

type QuestTab = 'all' | QuestType | 'inbox' | 'archive';

export function QuestsView({
  store,
  highlightedId,
  onToggleQuestDone,
  onToggleStep,
  onSaveQuest,
  onDeleteQuest,
  onArchiveQuest,
  onRestoreQuest,
  onAddSummary,
  onStartFocus,
  onAddInbox,
  onConvertInboxToQuest,
  onConvertInboxToNote,
  onConvertInboxToCoolingVault,
  onDeleteInbox,
}: QuestsViewProps) {
  const [tab, setTab] = useState<QuestTab>('all');
  const [tagFilter, setTagFilter] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [summaryDrafts, setSummaryDrafts] = useState<Record<string, string>>({});
  const [summaryOpenId, setSummaryOpenId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingQuest, setEditingQuest] = useState<Quest | null>(null);

  const [newInboxText, setNewInboxText] = useState('');
  const [newInboxSource, setNewInboxSource] = useState('冲浪');
  const [newInboxImpulse, setNewInboxImpulse] = useState(false);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    store.quests.forEach((q) => q.tags.forEach((t) => s.add(t)));
    return Array.from(s);
  }, [store.quests]);

  const filteredQuests = useMemo(() => {
    let list = store.quests;
    if (tab === 'archive') {
      list = list.filter((q) => q.status === 'archived' || (q.type !== 'daily' && q.status === 'completed'));
    } else if (tab !== 'inbox') {
      list = list.filter((q) => q.status === 'active');
      if (tab !== 'all') list = list.filter((q) => q.type === tab);
    }
    if (tagFilter) {
      list = list.filter((q) => q.tags.includes(tagFilter));
    }
    return [...list].sort((a, b) => {
      const doneDiff = Number(isQuestDone(a)) - Number(isQuestDone(b));
      if (doneDiff !== 0) return doneDiff;
      return PRIORITY_META[a.priority].order - PRIORITY_META[b.priority].order;
    });
  }, [store.quests, tab, tagFilter]);

  const counts = useMemo(() => {
    const active = store.quests.filter((q) => q.status === 'active');
    return {
      all: active.length,
      daily: active.filter((q) => q.type === 'daily').length,
      main: active.filter((q) => q.type === 'main').length,
      periodic: active.filter((q) => q.type === 'periodic').length,
      side: active.filter((q) => q.type === 'side').length,
      inbox: store.inbox.length,
      archive: store.quests.filter((q) => q.status === 'archived' || (q.type !== 'daily' && q.status === 'completed')).length,
    };
  }, [store.quests, store.inbox.length]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const submitQuickInbox = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInboxText.trim()) return;
    onAddInbox({
      text: newInboxText.trim(),
      source: newInboxImpulse ? '冲动念头' : newInboxSource || '闪念',
      tag: newInboxImpulse ? '冲动冷静' : '待分类',
      isImpulse: newInboxImpulse,
    });
    setNewInboxText('');
    setNewInboxImpulse(false);
  };

  return (
    <div className="space-y-4">
      {/* Header Tabs & Actions */}
      <div className="iu-panel px-4 pt-3 pb-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 overflow-x-auto">
            {(
              [
                { id: 'all', label: '全部进行中' },
                { id: 'daily', label: '每日委托' },
                { id: 'main', label: '主线任务' },
                { id: 'periodic', label: '周期任务' },
                { id: 'side', label: '支线委托' },
                { id: 'inbox', label: '闪念收件箱' },
                { id: 'archive', label: '已完成归档' },
              ] as const
            ).map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-[13px] transition ${
                    active
                      ? 'border-zinc-900 font-semibold text-zinc-900'
                      : 'border-transparent font-medium text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  {t.label}
                  <span className={`num rounded px-1 py-0.5 text-[10.5px] leading-none ${active ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-500'}`}>
                    {counts[t.id]}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            onClick={() => {
              setEditingQuest(null);
              setModalOpen(true);
            }}
            className="iu-pressable mb-2 inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-[12px] font-semibold text-white hover:bg-zinc-700"
          >
            <Plus className="h-3.5 w-3.5" />
            新建委托
          </button>
        </div>
      </div>

      {/* Inbox Tab */}
      {tab === 'inbox' ? (
        <div className="space-y-4">
          <form onSubmit={submitQuickInbox} className="iu-panel p-4 space-y-2.5">
            <div className="text-[13px] font-semibold text-zinc-900">快速倾倒杂念 / 冲动冷静池</div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={newInboxText}
                onChange={(e) => setNewInboxText(e.target.value)}
                placeholder="把突然想到的事、刷到的好内容、或一时冲动想买的东西丢进来…"
                className="h-9 flex-1 rounded-lg border border-zinc-200 bg-white px-3 text-[13px] outline-none focus:border-zinc-900"
              />
              <input
                value={newInboxSource}
                onChange={(e) => setNewInboxSource(e.target.value)}
                placeholder="来源"
                className="h-9 w-full sm:w-[110px] rounded-lg border border-zinc-200 bg-white px-3 text-[12.5px] outline-none focus:border-zinc-900"
              />
              <button
                type="button"
                onClick={() => setNewInboxImpulse((v) => !v)}
                className={`inline-flex h-9 items-center justify-center gap-1 rounded-lg border px-3 text-[12px] font-medium transition ${
                  newInboxImpulse ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-zinc-200 bg-white text-zinc-600'
                }`}
              >
                <Snowflake className="h-3.5 w-3.5" />
                冷静24h
              </button>
              <button
                type="submit"
                className="iu-pressable h-9 rounded-lg bg-zinc-900 px-4 text-[12.5px] font-semibold text-white hover:bg-zinc-700"
              >
                暂存
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {store.inbox.length === 0 ? (
              <div className="iu-panel py-12 text-center text-[13px] text-zinc-400">
                闪念收件箱已清空，没有任何未闭合杂念占据大脑内存。
              </div>
            ) : (
              store.inbox.map((item) => (
                <div key={item.id} className="iu-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[13.5px] leading-relaxed text-zinc-900">{item.text}</p>
                    <button
                      onClick={() => onDeleteInbox(item.id)}
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-rose-600"
                      title="删除 / 放下"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11.5px] text-zinc-500">
                      <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5">{item.source}</span>
                      {item.isImpulse && (
                        <span className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-semibold text-blue-700">
                          <Snowflake className="h-3 w-3" />
                          冲动冷静中
                        </span>
                      )}
                      <span className="num text-zinc-400">{item.createdAt.slice(0, 10)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onConvertInboxToQuest(item.id)}
                        className="iu-pressable inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-zinc-700 hover:border-zinc-900 hover:text-zinc-900"
                      >
                        <Swords className="h-3.5 w-3.5" />
                        转为任务
                      </button>
                      <button
                        onClick={() => onConvertInboxToNote(item.id)}
                        className="iu-pressable inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-zinc-700 hover:border-zinc-900 hover:text-zinc-900"
                      >
                        <BookOpenText className="h-3.5 w-3.5" />
                        转为笔记
                      </button>
                      <button
                        onClick={() => onConvertInboxToCoolingVault(item.id)}
                        className="iu-pressable inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-zinc-700 hover:border-zinc-900 hover:text-zinc-900"
                      >
                        <Library className="h-3.5 w-3.5" />
                        放入图鉴
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Tag filter pills */}
          {allTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setTagFilter('')}
                className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium transition ${
                  tagFilter === ''
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400'
                }`}
              >
                全部标签
              </button>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => setTagFilter((prev) => (prev === tag ? '' : tag))}
                  className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium transition ${
                    tagFilter === tag
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400'
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}

          {/* Quest Cards */}
          <div className="space-y-2.5">
            {filteredQuests.length === 0 ? (
              <div className="iu-panel py-12 text-center text-[13px] text-zinc-400">
                当前分类暂无任务。点击右上角「新建委托」开始规划。
              </div>
            ) : (
              filteredQuests.map((q) => {
                const done = isQuestDone(q);
                const expanded = Boolean(expandedIds[q.id]) || highlightedId === q.id;
                const summaryOpen = summaryOpenId === q.id;
                const typeMeta = QUEST_TYPE_META[q.type];
                return (
                  <div
                    key={q.id}
                    className={`iu-card border-l-[3px] p-4 ${
                      done
                        ? 'border-l-emerald-500 bg-zinc-50/75'
                        : q.priority === 'high'
                          ? 'border-l-rose-500'
                          : q.type === 'daily'
                            ? 'border-l-blue-500'
                            : q.type === 'main'
                              ? 'border-l-zinc-900'
                              : q.type === 'periodic'
                                ? 'border-l-amber-500'
                                : 'border-l-zinc-300'
                    } ${highlightedId === q.id ? 'border-zinc-900 ring-1 ring-zinc-900/10' : ''}`}
                  >
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          onClick={() => onToggleQuestDone(q.id)}
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                            done
                              ? 'border-zinc-900 bg-zinc-900 text-white'
                              : 'border-zinc-300 bg-white hover:border-zinc-900'
                          }`}
                          title={done ? '标记为未完成' : '标记为完成'}
                        >
                          {done && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`h-2 w-2 rounded-full ${PRIORITY_META[q.priority].dotClass}`} />
                            <h3 className={`text-[14.5px] font-semibold tracking-tight ${done ? 'text-zinc-400 line-through' : 'text-zinc-900'}`}>
                              {q.title}
                            </h3>
                            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${typeMeta.badgeClass}`}>
                              {typeMeta.shortLabel}
                            </span>
                            {q.cycleLabel && (
                              <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] text-zinc-600">
                                {q.cycleLabel}
                              </span>
                            )}
                            {q.reminder?.enabled && (
                              <span className="num inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-600">
                                <Clock className="h-3 w-3" />
                                {q.reminder.time}
                              </span>
                            )}
                          </div>
                          {q.description && (
                            <p className="mt-1 text-[12.5px] text-zinc-500">{q.description}</p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11.5px] text-zinc-500">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-zinc-100">
                                <div
                                  className={`h-full rounded-full ${done ? 'bg-emerald-600' : 'bg-zinc-900'}`}
                                  style={{ width: `${done ? 100 : q.progress}%` }}
                                />
                              </div>
                              <span className="num font-semibold text-zinc-700">{done ? 100 : q.progress}%</span>
                            </div>
                            <span className="num">已投入 {formatMinutes(q.trackedMinutes)}</span>
                            <span className="num">预计 {formatMinutes(q.estimatedMinutes)}</span>
                            <span className="num text-zinc-400">+{q.xpReward} XP</span>
                            {q.tags.map((tag) => (
                              <span key={tag} className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10.5px] text-zinc-600">
                                #{tag}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Card Actions */}
                      <div className="flex flex-wrap items-center gap-1.5 pl-8 md:pl-0 shrink-0">
                        {tab !== 'archive' && (
                          <>
                            <button
                              onClick={() => onStartFocus(q, 'pomodoro', 25)}
                              className="iu-pressable inline-flex h-8 items-center gap-1 rounded-md bg-zinc-900 px-2.5 text-[11.5px] font-semibold text-white hover:bg-zinc-700"
                            >
                              <Play className="h-3 w-3 fill-current" />
                              计时
                            </button>
                            <button
                              onClick={() => setSummaryOpenId((id) => (id === q.id ? null : q.id))}
                              className="iu-pressable inline-flex h-8 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 text-[11.5px] font-medium text-zinc-700 hover:border-zinc-900"
                            >
                              <MessageSquarePlus className="h-3.5 w-3.5" />
                              写总结
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => toggleExpand(q.id)}
                          className="iu-pressable inline-flex h-8 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-[11.5px] text-zinc-600 hover:border-zinc-900"
                          title="展开步骤与总结历史"
                        >
                          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                          <span className="num">{q.steps.length}/{q.summaryLogs.length}</span>
                        </button>
                        <button
                          onClick={() => {
                            setEditingQuest(q);
                            setModalOpen(true);
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-500 hover:border-zinc-900 hover:text-zinc-900"
                          title="编辑"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {tab === 'archive' ? (
                          <button
                            onClick={() => onRestoreQuest(q.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-500 hover:border-zinc-900 hover:text-zinc-900"
                            title="恢复进行中"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            onClick={() => onArchiveQuest(q.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-500 hover:border-zinc-900 hover:text-zinc-900"
                            title="归档"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => onDeleteQuest(q.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-400 hover:border-rose-300 hover:text-rose-600"
                          title="删除"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Quick inline summary box */}
                    {summaryOpen && (
                      <div className="mt-3 flex flex-col gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 sm:flex-row">
                        <input
                          autoFocus
                          value={summaryDrafts[q.id] || ''}
                          onChange={(e) => setSummaryDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          placeholder="用 1 句话总结刚才推进了什么、有什么发现…"
                          className="h-8 flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[12.5px] outline-none focus:border-zinc-900"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && (summaryDrafts[q.id] || '').trim()) {
                              onAddSummary(q.id, summaryDrafts[q.id].trim(), 0);
                              setSummaryDrafts((prev) => ({ ...prev, [q.id]: '' }));
                              setSummaryOpenId(null);
                            }
                          }}
                        />
                        <button
                          onClick={() => {
                            const val = (summaryDrafts[q.id] || '').trim();
                            if (!val) return;
                            onAddSummary(q.id, val, 0);
                            setSummaryDrafts((prev) => ({ ...prev, [q.id]: '' }));
                            setSummaryOpenId(null);
                          }}
                          className="h-8 rounded-lg bg-zinc-900 px-3 text-[12px] font-semibold text-white hover:bg-zinc-700"
                        >
                          记录总结
                        </button>
                      </div>
                    )}

                    {/* Expanded Steps & Summary History */}
                    {expanded && (
                      <div className="mt-3 grid grid-cols-1 gap-3 border-t border-zinc-100 pt-3 md:grid-cols-2">
                        <div>
                          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                            子步骤拆解
                          </div>
                          {q.steps.length === 0 ? (
                            <div className="text-[12px] text-zinc-400">暂未拆解步骤，可点击编辑按钮补充。</div>
                          ) : (
                            <div className="space-y-1.5">
                              {q.steps.map((s) => (
                                <button
                                  key={s.id}
                                  onClick={() => onToggleStep(q.id, s.id)}
                                  className="flex w-full items-center gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-left text-[12.5px] hover:bg-zinc-100"
                                >
                                  <span
                                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                      s.done ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-300 bg-white'
                                    }`}
                                  >
                                    {s.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                  </span>
                                  <span className={s.done ? 'line-through text-zinc-400' : 'text-zinc-800'}>
                                    {s.text}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                            总结与耗时日志
                          </div>
                          {q.summaryLogs.length === 0 ? (
                            <div className="text-[12px] text-zinc-400">暂无总结记录。专注完成或点击「写总结」即可留痕。</div>
                          ) : (
                            <div className="space-y-1.5">
                              {q.summaryLogs.slice(0, 5).map((log) => (
                                <div key={log.id} className="rounded-lg bg-zinc-50 px-2.5 py-2 text-[12px]">
                                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                                    <span className="num">{log.date.slice(0, 10)}</span>
                                    {log.durationMinutes > 0 && <span className="num">{log.durationMinutes} 分钟</span>}
                                  </div>
                                  <p className="mt-0.5 text-zinc-700">{log.content}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      <QuestModal
        open={modalOpen}
        initialQuest={editingQuest}
        defaultType={tab === 'daily' || tab === 'main' || tab === 'periodic' || tab === 'side' ? tab : 'daily'}
        onClose={() => setModalOpen(false)}
        onSave={onSaveQuest}
      />
    </div>
  );
}
