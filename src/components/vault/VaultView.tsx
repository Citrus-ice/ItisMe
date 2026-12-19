import { useState, useMemo } from 'react';
import {
  Plus,
  BookOpen,
  Gamepad2,
  Target,
  Package,
  Compass,
  LayoutGrid,
  List,
  Trash2,
  Swords,
  Snowflake,
  X,
} from 'lucide-react';
import type { Priority, VaultItem, VaultKind, VaultStatus } from '../../types';
import { genId, getTodayStr } from '../../utils/date';
import { PRIORITY_META } from '../../utils/rpg';

const KIND_META: Record<VaultKind, { label: string; icon: typeof BookOpen; unitDefault: string }> = {
  book: { label: '待读书籍', icon: BookOpen, unitDefault: '章' },
  game: { label: '待玩游戏', icon: Gamepad2, unitDefault: '小时' },
  plan: { label: '学习与运动', icon: Target, unitDefault: '次' },
  item: { label: '道具与装备', icon: Package, unitDefault: '件' },
  goal: { label: '人生理想', icon: Compass, unitDefault: '%' },
};

const STATUS_META: Record<VaultStatus, { label: string; badge: string }> = {
  planned: { label: '待开始', badge: 'border-zinc-200 bg-zinc-50 text-zinc-600' },
  in_progress: { label: '进行中', badge: 'border-blue-200 bg-blue-50 text-blue-700' },
  completed: { label: '已完成', badge: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  paused: { label: '已搁置', badge: 'border-zinc-200 bg-zinc-100 text-zinc-500' },
  cooling: { label: '冲动冷静中', badge: 'border-amber-200 bg-amber-50 text-amber-800' },
};

interface VaultViewProps {
  items: VaultItem[];
  highlightedId?: string;
  onSaveItem: (item: VaultItem) => void;
  onDeleteItem: (id: string) => void;
  onSpawnQuest: (item: VaultItem) => void;
}

export function VaultView({ items, highlightedId, onSaveItem, onDeleteItem, onSpawnQuest }: VaultViewProps) {
  const [kindTab, setKindTab] = useState<'all' | VaultKind>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | VaultStatus>('all');
  const [layout, setLayout] = useState<'grid' | 'table'>('grid');
  const [modalOpen, setModalOpen] = useState(false);

  // Add/Edit state
  const [editing, setEditing] = useState<VaultItem | null>(null);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<VaultKind>('book');
  const [creator, setCreator] = useState('');
  const [status, setStatus] = useState<VaultStatus>('planned');
  const [priority, setPriority] = useState<Priority>('medium');
  const [current, setCurrent] = useState(0);
  const [total, setTotal] = useState(10);
  const [unit, setUnit] = useState('章');
  const [price, setPrice] = useState<string>('');
  const [overview, setOverview] = useState('');
  const [tagsText, setTagsText] = useState('');

  const openModal = (item?: VaultItem) => {
    if (item) {
      setEditing(item);
      setTitle(item.title);
      setKind(item.kind);
      setCreator(item.creator);
      setStatus(item.status);
      setPriority(item.priority);
      setCurrent(item.current);
      setTotal(item.total);
      setUnit(item.unit);
      setPrice(item.price !== undefined ? String(item.price) : '');
      setOverview(item.overview);
      setTagsText(item.tags.join(', '));
    } else {
      const k: VaultKind = kindTab === 'all' ? 'book' : kindTab;
      setEditing(null);
      setTitle('');
      setKind(k);
      setCreator('');
      setStatus('planned');
      setPriority('medium');
      setCurrent(0);
      setTotal(k === 'goal' ? 100 : k === 'item' ? 1 : 10);
      setUnit(KIND_META[k].unitDefault);
      setPrice('');
      setOverview('');
      setTagsText('');
    }
    setModalOpen(true);
  };

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (kindTab !== 'all' && item.kind !== kindTab) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      return true;
    });
  }, [items, kindTab, statusFilter]);

  const handleStepProgress = (item: VaultItem, delta: number) => {
    const nextCurrent = Math.max(0, Math.min(item.total || 100, item.current + delta));
    const nextStatus: VaultStatus =
      nextCurrent >= item.total && item.total > 0
        ? 'completed'
        : nextCurrent > 0 && item.status === 'planned'
          ? 'in_progress'
          : item.status;
    onSaveItem({
      ...item,
      current: nextCurrent,
      status: nextStatus,
      updatedAt: getTodayStr(),
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSaveItem({
      id: editing?.id || genId('v'),
      kind,
      title: title.trim(),
      creator: creator.trim(),
      status,
      priority,
      current: Math.max(0, Number(current) || 0),
      total: Math.max(1, Number(total) || 1),
      unit: unit.trim() || '项',
      price: price.trim() !== '' ? Number(price) : undefined,
      overview: overview.trim(),
      tags: tagsText
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      updatedAt: getTodayStr(),
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Header Tabs */}
      <div className="iu-panel p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-100/90 p-1">
            {(
              [
                { id: 'all', label: '全部图鉴' },
                { id: 'book', label: '待读书籍' },
                { id: 'game', label: '待玩游戏' },
                { id: 'plan', label: '学习与运动' },
                { id: 'item', label: '道具与装备' },
                { id: 'goal', label: '人生理想' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setKindTab(t.id)}
                className={`rounded-[5px] px-2.5 py-1 text-[12px] font-medium transition ${
                  kindTab === t.id ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5">
              <button
                onClick={() => setLayout('grid')}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-[5px] ${
                  layout === 'grid' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500'
                }`}
                title="卡片视图"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setLayout('table')}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-[5px] ${
                  layout === 'table' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500'
                }`}
                title="表格视图"
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              onClick={() => openModal()}
              className="iu-pressable inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-[12px] font-semibold text-white hover:bg-zinc-700"
            >
              <Plus className="h-3.5 w-3.5" />
              录入条目
            </button>
          </div>
        </div>

        {/* Status Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setStatusFilter('all')}
            className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium ${
              statusFilter === 'all' ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-600'
            }`}
          >
            全部状态 ({items.filter((i) => kindTab === 'all' || i.kind === kindTab).length})
          </button>
          {(Object.keys(STATUS_META) as VaultStatus[]).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter((prev) => (prev === st ? 'all' : st))}
              className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium ${
                statusFilter === st ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-600'
              }`}
            >
              {STATUS_META[st].label}
            </button>
          ))}
        </div>
      </div>

      {/* Items Display */}
      {filtered.length === 0 ? (
        <div className="iu-panel py-12 text-center text-[13px] text-zinc-400">当前筛选下暂无条目</div>
      ) : layout === 'grid' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const Icon = KIND_META[item.kind].icon;
            const pct = item.total > 0 ? Math.min(100, Math.round((item.current / item.total) * 100)) : 0;
            const st = STATUS_META[item.status];
            const kindTopAccent: Record<VaultKind, string> = {
              book: 'border-t-blue-600',
              game: 'border-t-indigo-600',
              plan: 'border-t-emerald-600',
              item: 'border-t-amber-500',
              goal: 'border-t-zinc-900',
            };
            return (
              <div
                key={item.id}
                className={`iu-card border-t-2 ${kindTopAccent[item.kind]} flex flex-col justify-between p-4 ${
                  highlightedId === item.id ? 'border-zinc-900 ring-1 ring-zinc-900/10' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <button
                          onClick={() => openModal(item)}
                          className="block truncate text-left text-[13.5px] font-semibold text-zinc-900 hover:underline"
                        >
                          {item.title}
                        </button>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {item.creator || KIND_META[item.kind].label}
                          {item.price !== undefined && (
                            <span className="num ml-1.5 font-medium text-zinc-600">¥{item.price}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className={`shrink-0 inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${st.badge}`}>
                      {item.status === 'cooling' && <Snowflake className="h-2.5 w-2.5" />}
                      {st.label}
                    </span>
                  </div>

                  {item.overview && (
                    <p className="mt-2.5 line-clamp-2 text-[12.5px] leading-relaxed text-zinc-600">{item.overview}</p>
                  )}

                  <div className="mt-3 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className={`h-full rounded-full ${item.status === 'completed' ? 'bg-emerald-600' : 'bg-zinc-900'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="num text-[11.5px] font-semibold text-zinc-700">
                      {item.current}/{item.total} {item.unit}
                    </span>
                    <button
                      onClick={() => handleStepProgress(item, item.kind === 'goal' ? 5 : 1)}
                      className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-zinc-700 hover:border-zinc-900 hover:bg-zinc-900 hover:text-white"
                      title="推进进度"
                    >
                      +{item.kind === 'goal' ? 5 : 1}
                    </button>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-zinc-100 pt-2.5">
                  <div className="flex flex-wrap items-center gap-1 min-w-0">
                    <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_META[item.priority].dotClass}`} />
                    {item.tags.slice(0, 2).map((t) => (
                      <span key={t} className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10.5px] text-zinc-600">
                        #{t}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => onSpawnQuest(item)}
                      className="iu-pressable inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-900 hover:text-white"
                      title="转为任务面板中的行动委托"
                    >
                      <Swords className="h-3 w-3" />
                      生成任务
                    </button>
                    <button
                      onClick={() => onDeleteItem(item.id)}
                      className="rounded p-1 text-zinc-400 hover:text-rose-600"
                      title="删除"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="iu-panel overflow-x-auto">
          <table className="w-full min-w-[680px] text-left">
            <thead>
              <tr className="border-b border-zinc-200 text-[11.5px] font-medium text-zinc-500">
                <th className="px-4 py-3">名称</th>
                <th className="px-4 py-3">维度</th>
                <th className="px-4 py-3">状态</th>
                <th className="px-4 py-3">进度</th>
                <th className="px-4 py-3">概览</th>
                <th className="px-4 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-[13px]">
              {filtered.map((item) => {
                const pct = item.total > 0 ? Math.min(100, Math.round((item.current / item.total) * 100)) : 0;
                return (
                  <tr key={item.id} className="hover:bg-zinc-50/80">
                    <td className="px-4 py-3 font-medium text-zinc-900">
                      <button onClick={() => openModal(item)} className="hover:underline">
                        {item.title}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-[12px] text-zinc-500">{KIND_META[item.kind].label}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded border px-1.5 py-0.5 text-[10.5px] font-semibold ${STATUS_META[item.status].badge}`}>
                        {STATUS_META[item.status].label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-zinc-100">
                          <div className="h-full rounded-full bg-zinc-900" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="num text-[11.5px] text-zinc-600">{item.current}/{item.total}</span>
                      </div>
                    </td>
                    <td className="max-w-[260px] truncate px-4 py-3 text-[12px] text-zinc-500">{item.overview}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => onSpawnQuest(item)}
                        className="rounded-md bg-zinc-100 px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-900 hover:text-white"
                      >
                        生成任务
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Vault Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0a0a0a]/40 p-4" onClick={() => setModalOpen(false)}>
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-[500px] overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.12)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
              <h3 className="text-[15px] font-semibold text-zinc-900">{editing ? '编辑图鉴条目' : '录入个人图鉴'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-zinc-400 hover:text-zinc-900">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-zinc-700">名称 *</label>
                <input
                  autoFocus
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-200 px-3 text-[13.5px] outline-none focus:border-zinc-900"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-zinc-700">维度</label>
                  <select
                    value={kind}
                    onChange={(e) => {
                      const next = e.target.value as VaultKind;
                      setKind(next);
                      setUnit(KIND_META[next].unitDefault);
                    }}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2 text-[12.5px] outline-none focus:border-zinc-900"
                  >
                    {(Object.keys(KIND_META) as VaultKind[]).map((k) => (
                      <option key={k} value={k}>
                        {KIND_META[k].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-zinc-700">状态</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as VaultStatus)}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2 text-[12.5px] outline-none focus:border-zinc-900"
                  >
                    {(Object.keys(STATUS_META) as VaultStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {STATUS_META[s].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-zinc-700">优先级</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2 text-[12.5px] outline-none focus:border-zinc-900"
                  >
                    <option value="high">高</option>
                    <option value="medium">中</option>
                    <option value="low">低</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-zinc-700">作者 / 厂商 / 分类</label>
                  <input
                    value={creator}
                    onChange={(e) => setCreator(e.target.value)}
                    className="h-9 w-full rounded-lg border border-zinc-200 px-3 text-[12.5px] outline-none focus:border-zinc-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-zinc-700">价格（可选，元）</label>
                  <input
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="用于装备/冲动消费评估"
                    className="num h-9 w-full rounded-lg border border-zinc-200 px-3 text-[12.5px] outline-none focus:border-zinc-900"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-zinc-700">当前进度</label>
                  <input
                    type="number"
                    value={current}
                    onChange={(e) => setCurrent(Number(e.target.value))}
                    className="num h-9 w-full rounded-lg border border-zinc-200 px-3 text-[12.5px] outline-none focus:border-zinc-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-zinc-700">目标总量</label>
                  <input
                    type="number"
                    value={total}
                    onChange={(e) => setTotal(Number(e.target.value))}
                    className="num h-9 w-full rounded-lg border border-zinc-200 px-3 text-[12.5px] outline-none focus:border-zinc-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-zinc-700">单位</label>
                  <input
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="h-9 w-full rounded-lg border border-zinc-200 px-3 text-[12.5px] outline-none focus:border-zinc-900"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-zinc-700">概览与备注</label>
                <textarea
                  rows={2}
                  value={overview}
                  onChange={(e) => setOverview(e.target.value)}
                  className="w-full resize-none rounded-lg border border-zinc-200 px-3 py-2 text-[12.5px] outline-none focus:border-zinc-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-zinc-700">标签（逗号/空格分隔）</label>
                <input
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-200 px-3 text-[12.5px] outline-none focus:border-zinc-900"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-zinc-100 px-5 py-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 rounded-lg border border-zinc-200 bg-white px-3.5 text-[13px] font-medium text-zinc-700"
              >
                取消
              </button>
              <button
                type="submit"
                className="iu-pressable h-9 rounded-lg bg-zinc-900 px-4 text-[13px] font-semibold text-white hover:bg-zinc-700"
              >
                保存
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
