import { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Inbox,
  Swords,
  BookOpenText,
  FolderArchive,
  Library,
  Quote,
  X,
  ArrowRight,
  Snowflake,
} from 'lucide-react';
import type { AppStore, NavKey, QuestType } from '../../types';
import { QUEST_TYPE_META } from '../../utils/rpg';

interface CommandPaletteProps {
  open: boolean;
  initialMode: 'search' | 'capture';
  store: AppStore;
  onClose: () => void;
  onAddInbox: (payload: { text: string; source: string; tag: string; isImpulse: boolean }) => void;
  onQuickCreateQuest: (payload: { title: string; type: QuestType; tag: string }) => void;
  onAddMotto: (payload: { text: string; author: string; kind: 'quote' | 'principle'; tag: string }) => void;
  onNavigate: (nav: NavKey, targetId?: string) => void;
}

export function CommandPalette({
  open,
  initialMode,
  store,
  onClose,
  onAddInbox,
  onQuickCreateQuest,
  onAddMotto,
  onNavigate,
}: CommandPaletteProps) {
  const [mode, setMode] = useState<'search' | 'capture'>(initialMode);
  const [query, setQuery] = useState('');
  const [captureTarget, setCaptureTarget] = useState<'inbox' | 'quest' | 'principle'>('inbox');
  const [captureText, setCaptureText] = useState('');
  const [captureTag, setCaptureTag] = useState('');
  const [captureSource, setCaptureSource] = useState('闪念');
  const [isImpulse, setIsImpulse] = useState(false);
  const [questType, setQuestType] = useState<QuestType>('side');

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setQuery('');
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        quests: store.quests.filter((x) => x.status === 'active').slice(0, 4),
        notes: store.notes.slice(0, 3),
        files: store.localFiles.slice(0, 2),
        vault: store.vaultItems.slice(0, 2),
        mottos: [],
      };
    }
    return {
      quests: store.quests.filter(
        (x) =>
          x.title.toLowerCase().includes(q) ||
          x.description.toLowerCase().includes(q) ||
          x.tags.some((t) => t.toLowerCase().includes(q)),
      ).slice(0, 6),
      notes: store.notes.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q)) ||
          Object.values(n.sections).some((s) => s.toLowerCase().includes(q)),
      ).slice(0, 5),
      files: store.localFiles.filter(
        (f) =>
          f.originalName.toLowerCase().includes(q) ||
          f.overview.toLowerCase().includes(q) ||
          f.tags.some((t) => t.toLowerCase().includes(q)),
      ).slice(0, 4),
      vault: store.vaultItems.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.overview.toLowerCase().includes(q) ||
          v.tags.some((t) => t.toLowerCase().includes(q)),
      ).slice(0, 4),
      mottos: store.mottos.filter(
        (m) => m.text.toLowerCase().includes(q) || m.author.toLowerCase().includes(q),
      ).slice(0, 3),
    };
  }, [query, store]);

  if (!open) return null;

  const handleCaptureSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = captureText.trim();
    if (!text) return;
    if (captureTarget === 'inbox') {
      onAddInbox({
        text,
        source: isImpulse ? '冲动念头' : captureSource || '闪念',
        tag: captureTag.trim() || (isImpulse ? '冲动冷静' : '待分类'),
        isImpulse,
      });
    } else if (captureTarget === 'quest') {
      onQuickCreateQuest({
        title: text,
        type: questType,
        tag: captureTag.trim(),
      });
    } else {
      onAddMotto({
        text,
        author: '个人原则',
        kind: 'principle',
        tag: captureTag.trim() || '自律',
      });
    }
    setCaptureText('');
    setCaptureTag('');
    setIsImpulse(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center bg-[#0a0a0a]/40 px-4 pt-[10vh]" onClick={onClose}>
      <div
        className="w-full max-w-[600px] overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_12px_36px_rgba(0,0,0,0.14)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Mode Tabs */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
          <div className="inline-flex items-center gap-0.5 rounded-lg border border-zinc-200 bg-zinc-100/90 p-1">
            <button
              onClick={() => setMode('capture')}
              className={`rounded-[5px] px-3 py-1 text-[12px] font-semibold transition ${
                mode === 'capture' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              快速捕获
            </button>
            <button
              onClick={() => setMode('search')}
              className={`rounded-[5px] px-3 py-1 text-[12px] font-semibold transition ${
                mode === 'search' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              全局检索
            </button>
          </div>
          <button
            onClick={onClose}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === 'capture' ? (
          <form onSubmit={handleCaptureSubmit} className="p-4">
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'inbox', label: '丢进闪念收件箱', icon: Inbox },
                  { id: 'quest', label: '直接建任务', icon: Swords },
                  { id: 'principle', label: '写入个人原则', icon: Quote },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = captureTarget === opt.id;
                return (
                  <button
                    type="button"
                    key={opt.id}
                    onClick={() => setCaptureTarget(opt.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium transition ${
                      active
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 hover:text-zinc-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <textarea
              autoFocus
              rows={3}
              value={captureText}
              onChange={(e) => setCaptureText(e.target.value)}
              placeholder={
                captureTarget === 'inbox'
                  ? '把脑子里突然冒出的想法、想买的东西或网络摘录先倒出来，不用立刻整理…'
                  : captureTarget === 'quest'
                    ? '输入任务标题（越具体越容易启动）…'
                    : '写一条你想反复提醒自己的个人原则…'
              }
              className="w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-[14px] text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-zinc-900 focus:bg-white"
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  handleCaptureSubmit(e);
                }
              }}
            />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {captureTarget === 'quest' && (
                <select
                  value={questType}
                  onChange={(e) => setQuestType(e.target.value as QuestType)}
                  className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-[12px] text-zinc-700 outline-none focus:border-zinc-900"
                >
                  <option value="daily">每日委托</option>
                  <option value="main">主线任务</option>
                  <option value="periodic">周期任务</option>
                  <option value="side">支线委托</option>
                </select>
              )}
              {captureTarget === 'inbox' && (
                <>
                  <input
                    value={captureSource}
                    onChange={(e) => setCaptureSource(e.target.value)}
                    placeholder="来源 (如 B站/微信)"
                    className="h-8 w-[130px] rounded-lg border border-zinc-200 bg-white px-2.5 text-[12px] text-zinc-800 placeholder:text-zinc-400 outline-none focus:border-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={() => setIsImpulse((v) => !v)}
                    className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[12px] font-medium transition ${
                      isImpulse
                        ? 'border-blue-200 bg-blue-50 text-blue-700'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400'
                    }`}
                  >
                    <Snowflake className="h-3.5 w-3.5" />
                    冲动冷静 24h
                  </button>
                </>
              )}
              <input
                value={captureTag}
                onChange={(e) => setCaptureTag(e.target.value)}
                placeholder="标签（可选）"
                className="h-8 flex-1 min-w-[110px] rounded-lg border border-zinc-200 bg-white px-2.5 text-[12px] text-zinc-800 placeholder:text-zinc-400 outline-none focus:border-zinc-900"
              />
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
              <span className="text-[11.5px] text-zinc-400">快捷键 Ctrl + Enter 立即存入</span>
              <button
                type="submit"
                disabled={!captureText.trim()}
                className="iu-pressable inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-[13px] font-semibold text-white hover:bg-zinc-700 disabled:opacity-40"
              >
                写入系统
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        ) : (
          <div>
            <div className="flex items-center gap-2 border-b border-zinc-100 px-4 py-3">
              <Search className="h-4 w-4 text-zinc-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索任务、四段思考笔记、本地 md/txt、书籍游戏、座右铭…"
                className="w-full text-[14px] text-zinc-900 placeholder:text-zinc-400 outline-none"
              />
            </div>
            <div className="max-h-[380px] overflow-y-auto p-3 space-y-3">
              {searchResults.quests.length > 0 && (
                <div>
                  <div className="mb-1.5 px-2 text-[10.5px] font-semibold uppercase tracking-wide text-zinc-400">
                    任务面板
                  </div>
                  {searchResults.quests.map((q) => (
                    <button
                      key={q.id}
                      onClick={() => {
                        onNavigate('quests', q.id);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-zinc-100"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Swords className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                        <span className="truncate font-medium text-zinc-800">{q.title}</span>
                      </span>
                      <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${QUEST_TYPE_META[q.type].badgeClass}`}>
                        {QUEST_TYPE_META[q.type].shortLabel}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.notes.length > 0 && (
                <div>
                  <div className="mb-1.5 px-2 text-[10.5px] font-semibold uppercase tracking-wide text-zinc-400">
                    思考笔记
                  </div>
                  {searchResults.notes.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => {
                        onNavigate('notes', n.id);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-zinc-100"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <BookOpenText className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                        <span className="truncate font-medium text-zinc-800">{n.title}</span>
                      </span>
                      <span className="num shrink-0 text-[11px] text-zinc-400">{n.date}</span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.files.length > 0 && (
                <div>
                  <div className="mb-1.5 px-2 text-[10.5px] font-semibold uppercase tracking-wide text-zinc-400">
                    本地文档
                  </div>
                  {searchResults.files.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => {
                        onNavigate('files', f.id);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-zinc-100"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FolderArchive className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                        <span className="truncate font-medium text-zinc-800">{f.originalName}</span>
                      </span>
                      <span className="shrink-0 rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-zinc-600">
                        {f.ext}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.vault.length > 0 && (
                <div>
                  <div className="mb-1.5 px-2 text-[10.5px] font-semibold uppercase tracking-wide text-zinc-400">
                    个人图鉴
                  </div>
                  {searchResults.vault.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => {
                        onNavigate('vault', v.id);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-zinc-100"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Library className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                        <span className="truncate font-medium text-zinc-800">{v.title}</span>
                      </span>
                      <span className="num shrink-0 text-[11px] text-zinc-400">
                        {v.current}/{v.total}{v.unit}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.mottos.length > 0 && (
                <div>
                  <div className="mb-1.5 px-2 text-[10.5px] font-semibold uppercase tracking-wide text-zinc-400">
                    座右铭与原则
                  </div>
                  {searchResults.mottos.map((m) => (
                    <div key={m.id} className="rounded-lg px-2.5 py-2 text-[12.5px] text-zinc-700 hover:bg-zinc-50">
                      「{m.text}」 <span className="text-zinc-400">—— {m.author}</span>
                    </div>
                  ))}
                </div>
              )}

              {searchResults.quests.length === 0 &&
                searchResults.notes.length === 0 &&
                searchResults.files.length === 0 &&
                searchResults.vault.length === 0 &&
                searchResults.mottos.length === 0 && (
                  <div className="py-10 text-center text-[13px] text-zinc-400">
                    未找到匹配「{query}」的记录
                  </div>
                )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
