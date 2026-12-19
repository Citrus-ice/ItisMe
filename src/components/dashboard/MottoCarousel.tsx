import { useState, useEffect, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Pin, Plus, Pause, Play, Trash2, X } from 'lucide-react';
import type { MottoItem } from '../../types';

interface MottoCarouselProps {
  mottos: MottoItem[];
  onAddMotto: (payload: { text: string; author: string; kind: 'quote' | 'principle'; tag: string }) => void;
  onTogglePin: (id: string) => void;
  onDeleteMotto: (id: string) => void;
}

const INTERVAL_OPTIONS = [
  { label: '1分钟', ms: 60000 },
  { label: '3分钟', ms: 180000 },
  { label: '5分钟', ms: 300000 },
  { label: '手动', ms: 0 },
];

export function MottoCarousel({ mottos, onAddMotto, onTogglePin, onDeleteMotto }: MottoCarouselProps) {
  const [filter, setFilter] = useState<'all' | 'quote' | 'principle'>('all');
  const [paused, setPaused] = useState(false);
  const [intervalMs, setIntervalMs] = useState(60000);
  const [index, setIndex] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('个人原则');
  const [kind, setKind] = useState<'quote' | 'principle'>('principle');
  const [tag, setTag] = useState('自律');

  const filtered = useMemo(() => {
    const base = filter === 'all' ? mottos : mottos.filter((m) => m.kind === filter);
    return [...base].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [mottos, filter]);

  useEffect(() => {
    setIndex(0);
  }, [filter, filtered.length]);

  useEffect(() => {
    if (paused || intervalMs === 0 || filtered.length <= 1 || showAdd) return;
    const t = window.setInterval(() => {
      setIndex((i) => (i + 1) % filtered.length);
    }, intervalMs);
    return () => window.clearInterval(t);
  }, [paused, intervalMs, filtered.length, showAdd]);

  const current = filtered[index % Math.max(1, filtered.length)];
  const isPrinciple = current?.kind === 'principle';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onAddMotto({
      text: text.trim(),
      author: author.trim() || (kind === 'principle' ? '个人原则' : '摘录'),
      kind,
      tag: tag.trim() || '成长',
    });
    setText('');
    setShowAdd(false);
    setFilter(kind === 'principle' ? 'principle' : 'all');
  };

  return (
    <section
      className={`iu-panel overflow-hidden border-l-4 ${
        isPrinciple ? 'border-l-amber-600' : 'border-l-blue-600'
      } p-4 md:p-5`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[12.5px] font-semibold tracking-tight text-zinc-900">座右铭与个人原则</span>
          <div className="inline-flex items-center gap-0.5 rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5">
            {(
              [
                { id: 'all', label: '全部' },
                { id: 'quote', label: '名言' },
                { id: 'principle', label: '个人原则' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`rounded-[5px] px-2 py-0.5 text-[11.5px] font-medium transition ${
                  filter === tab.id ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <select
            value={intervalMs}
            onChange={(e) => setIntervalMs(Number(e.target.value))}
            className="h-6 rounded-md border border-zinc-200 bg-zinc-50 px-1.5 text-[11px] font-medium text-zinc-600 outline-none focus:border-zinc-900"
            title="自动轮播间隔"
          >
            {INTERVAL_OPTIONS.map((opt) => (
              <option key={opt.ms} value={opt.ms}>
                {opt.label === '手动' ? '手动切换' : `每${opt.label}轮换`}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="num mr-1 text-[11px] font-medium text-zinc-400">
            {filtered.length > 0 ? `${(index % filtered.length) + 1} / ${filtered.length}` : '0 / 0'}
          </span>
          <button
            onClick={() => setPaused((v) => !v)}
            className="iu-pressable inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-900 hover:text-zinc-900"
            title={paused ? '继续轮播' : '暂停轮播'}
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={() => setIndex((i) => (i - 1 + filtered.length) % Math.max(1, filtered.length))}
            className="iu-pressable inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-900 hover:text-zinc-900"
            aria-label="上一条"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setIndex((i) => (i + 1) % Math.max(1, filtered.length))}
            className="iu-pressable inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-900 hover:text-zinc-900"
            aria-label="下一条"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="iu-pressable ml-1 inline-flex h-7 items-center gap-1 rounded-md bg-zinc-900 px-2.5 text-[11.5px] font-semibold text-white hover:bg-zinc-700"
          >
            {showAdd ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
            {showAdd ? '收起' : '写原则'}
          </button>
        </div>
      </div>

      {showAdd ? (
        <form onSubmit={handleSubmit} className="mt-3 space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
          <textarea
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="写下一句对你有启发的话，或给自己立下的清醒原则…"
            className="w-full resize-none rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[13.5px] text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-zinc-900"
            autoFocus
          />
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={kind}
              onChange={(e) => {
                const next = e.target.value as 'quote' | 'principle';
                setKind(next);
                setAuthor(next === 'principle' ? '个人原则' : '');
              }}
              className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-[12px] text-zinc-700 outline-none focus:border-zinc-900"
            >
              <option value="principle">个人原则</option>
              <option value="quote">启发名言</option>
            </select>
            <input
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="署名 / 来源"
              className="h-8 w-[140px] rounded-lg border border-zinc-200 bg-white px-2.5 text-[12px] text-zinc-800 outline-none focus:border-zinc-900"
            />
            <input
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="标签"
              className="h-8 w-[100px] rounded-lg border border-zinc-200 bg-white px-2.5 text-[12px] text-zinc-800 outline-none focus:border-zinc-900"
            />
            <button
              type="submit"
              className="iu-pressable ml-auto h-8 rounded-lg bg-zinc-900 px-3.5 text-[12px] font-semibold text-white hover:bg-zinc-700"
            >
              加入轮播
            </button>
          </div>
        </form>
      ) : current ? (
        <div className="mt-3.5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <span
              className={`hidden sm:inline-block select-none font-serif text-[34px] leading-none -mt-1 ${
                isPrinciple ? 'text-amber-500/60' : 'text-blue-500/50'
              }`}
              aria-hidden="true"
            >
              “
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[16.5px] font-semibold leading-snug tracking-tight text-zinc-900 md:text-[18.5px]">
                {current.text}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-zinc-500">
                <span className="font-medium text-zinc-600">—— {current.author}</span>
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10.5px] font-semibold leading-none ${
                    isPrinciple
                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                      : 'border-blue-200 bg-blue-50 text-blue-700'
                  }`}
                >
                  {isPrinciple ? '个人原则' : '精选名言'}
                </span>
                {current.tag && (
                  <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10.5px] text-zinc-600">
                    #{current.tag}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              onClick={() => onTogglePin(current.id)}
              className={`iu-pressable inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium ${
                current.pinned
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-zinc-200 bg-white text-zinc-500 hover:border-zinc-900 hover:text-zinc-900'
              }`}
              title={current.pinned ? '取消置顶' : '置顶此条'}
            >
              <Pin className="h-3 w-3" />
              {current.pinned ? '已置顶' : '置顶'}
            </button>
            <button
              onClick={() => onDeleteMotto(current.id)}
              className="iu-pressable inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-400 hover:border-rose-300 hover:text-rose-600"
              title="删除"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="py-6 text-center text-[13px] text-zinc-400">暂无座右铭，点击「写原则」添加第一条</div>
      )}
    </section>
  );
}
