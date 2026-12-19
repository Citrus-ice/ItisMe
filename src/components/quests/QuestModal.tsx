import { useState, useEffect } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import type { Priority, Quest, QuestType } from '../../types';
import { genId } from '../../utils/date';

interface QuestModalProps {
  open: boolean;
  initialQuest?: Quest | null;
  defaultType?: QuestType;
  onClose: () => void;
  onSave: (quest: Omit<Quest, 'id' | 'createdAt' | 'summaryLogs' | 'trackedMinutes'> & { id?: string }) => void;
}

export function QuestModal({ open, initialQuest, defaultType = 'daily', onClose, onSave }: QuestModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<QuestType>(defaultType);
  const [priority, setPriority] = useState<Priority>('medium');
  const [xpReward, setXpReward] = useState(50);
  const [estimatedMinutes, setEstimatedMinutes] = useState(25);
  const [cycleLabel, setCycleLabel] = useState('每周一次');
  const [tagsText, setTagsText] = useState('');
  const [steps, setSteps] = useState<{ id: string; text: string; done: boolean }[]>([]);
  const [newStep, setNewStep] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('20:00');
  const [reminderMode, setReminderMode] = useState<'daily' | 'once'>('daily');
  const [reminderDate, setReminderDate] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialQuest) {
      setTitle(initialQuest.title);
      setDescription(initialQuest.description || '');
      setType(initialQuest.type);
      setPriority(initialQuest.priority);
      setXpReward(initialQuest.xpReward);
      setEstimatedMinutes(initialQuest.estimatedMinutes || 25);
      setCycleLabel(initialQuest.cycleLabel || '每周一次');
      setTagsText(initialQuest.tags.join(', '));
      setSteps(initialQuest.steps || []);
      setReminderEnabled(Boolean(initialQuest.reminder?.enabled));
      setReminderTime(initialQuest.reminder?.time || '20:00');
      setReminderMode(initialQuest.reminder?.mode || 'daily');
      setReminderDate(initialQuest.reminder?.date || '');
    } else {
      setTitle('');
      setDescription('');
      setType(defaultType);
      setPriority('medium');
      setXpReward(defaultType === 'main' ? 200 : defaultType === 'periodic' ? 90 : 50);
      setEstimatedMinutes(defaultType === 'main' ? 120 : 25);
      setCycleLabel('每周一次');
      setTagsText('');
      setSteps([]);
      setReminderEnabled(false);
      setReminderTime('20:00');
      setReminderMode('daily');
      setReminderDate('');
    }
    setNewStep('');
  }, [open, initialQuest, defaultType]);

  if (!open) return null;

  const handleAddStep = () => {
    if (!newStep.trim()) return;
    setSteps((prev) => [...prev, { id: genId('s'), text: newStep.trim(), done: false }]);
    setNewStep('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const finalSteps = newStep.trim()
      ? [...steps, { id: genId('s'), text: newStep.trim(), done: false }]
      : steps;
    const doneCount = finalSteps.filter((s) => s.done).length;
    const progress =
      finalSteps.length > 0
        ? Math.round((doneCount / finalSteps.length) * 100)
        : initialQuest?.progress || 0;

    onSave({
      id: initialQuest?.id,
      title: title.trim(),
      description: description.trim(),
      type,
      priority,
      status: initialQuest?.status || 'active',
      xpReward: Number(xpReward) || 50,
      progress,
      tags: tagsText
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      cycleLabel: type === 'periodic' ? cycleLabel.trim() || '周期循环' : undefined,
      steps: finalSteps,
      reminder: {
        enabled: reminderEnabled,
        time: reminderTime || '20:00',
        mode: reminderMode,
        date: reminderMode === 'once' ? reminderDate : undefined,
      },
      estimatedMinutes: Number(estimatedMinutes) || 25,
      lastCompletedDate: initialQuest?.lastCompletedDate,
      completedAt: initialQuest?.completedAt,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0a0a0a]/40 p-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[540px] max-h-[88vh] flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.12)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
          <h3 className="text-[15px] font-semibold text-zinc-900">{initialQuest ? '编辑任务' : '新建任务委托'}</h3>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-zinc-700">任务标题 *</label>
            <input
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：精读 1 篇英文技术文章"
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-[13.5px] text-zinc-900 outline-none focus:border-zinc-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[12px] font-medium text-zinc-700">任务类型</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as QuestType)}
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] text-zinc-900 outline-none focus:border-zinc-900"
              >
                <option value="daily">每日委托</option>
                <option value="main">主线任务</option>
                <option value="periodic">周期任务</option>
                <option value="side">支线委托</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium text-zinc-700">优先级</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] text-zinc-900 outline-none focus:border-zinc-900"
              >
                <option value="high">高优先</option>
                <option value="medium">中优先</option>
                <option value="low">低优先</option>
              </select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="mb-1 block text-[12px] font-medium text-zinc-700">XP 奖励</label>
              <input
                type="number"
                min={5}
                max={2000}
                value={xpReward}
                onChange={(e) => setXpReward(Number(e.target.value))}
                className="num h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          {type === 'periodic' && (
            <div>
              <label className="mb-1 block text-[12px] font-medium text-zinc-700">周期说明</label>
              <input
                value={cycleLabel}
                onChange={(e) => setCycleLabel(e.target.value)}
                placeholder="如：每周一次 · 周日 / 每月月底"
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-[12px] font-medium text-zinc-700">目标与备注（写清为什么做）</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="简要描述完成标准，降低大脑启动阻力…"
              className="w-full resize-none rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[13px] text-zinc-900 outline-none focus:border-zinc-900"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12px] font-medium text-zinc-700">预计时长（分钟）</label>
              <input
                type="number"
                min={1}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="num h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium text-zinc-700">标签（逗号或空格分隔）</label>
              <input
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="学习, 专注, 整理"
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          {/* Sub-steps */}
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-zinc-700">拆解子步骤（第一步尽量小）</label>
            <div className="space-y-1.5 mb-2">
              {steps.map((s) => (
                <div key={s.id} className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5">
                  <input
                    type="checkbox"
                    checked={s.done}
                    onChange={() =>
                      setSteps((prev) => prev.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))
                    }
                    className="h-3.5 w-3.5 accent-zinc-900"
                  />
                  <span className={`flex-1 text-[12.5px] ${s.done ? 'line-through text-zinc-400' : 'text-zinc-800'}`}>
                    {s.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSteps((prev) => prev.filter((x) => x.id !== s.id))}
                    className="text-zinc-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={newStep}
                onChange={(e) => setNewStep(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddStep();
                  }
                }}
                placeholder="添加子步骤，回车确认…"
                className="h-8 flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[12.5px] outline-none focus:border-zinc-900"
              />
              <button
                type="button"
                onClick={handleAddStep}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-[12px] font-medium text-zinc-700 hover:border-zinc-900"
              >
                <Plus className="h-3.5 w-3.5" />
                添加
              </button>
            </div>
          </div>

          {/* Reminder Settings */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[12.5px] font-medium text-zinc-900">定时提醒</div>
                <div className="text-[11px] text-zinc-500">到点触发桌面通知与铃声提醒</div>
              </div>
              <button
                type="button"
                onClick={() => setReminderEnabled((v) => !v)}
                className={`relative h-5 w-9 rounded-full transition ${reminderEnabled ? 'bg-zinc-900' : 'bg-zinc-300'}`}
                aria-label="切换定时提醒"
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition ${
                    reminderEnabled ? 'left-[18px]' : 'left-0.5'
                  }`}
                />
              </button>
            </div>
            {reminderEnabled && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="num h-8 rounded-lg border border-zinc-200 bg-white px-2 text-[12.5px] outline-none focus:border-zinc-900"
                />
                <select
                  value={reminderMode}
                  onChange={(e) => setReminderMode(e.target.value as 'daily' | 'once')}
                  className="h-8 rounded-lg border border-zinc-200 bg-white px-2 text-[12px] outline-none focus:border-zinc-900"
                >
                  <option value="daily">每天重复</option>
                  <option value="once">仅指定日期</option>
                </select>
                {reminderMode === 'once' && (
                  <input
                    type="date"
                    value={reminderDate}
                    onChange={(e) => setReminderDate(e.target.value)}
                    className="num h-8 rounded-lg border border-zinc-200 bg-white px-2 text-[12px] outline-none focus:border-zinc-900"
                  />
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-100 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="iu-pressable h-9 rounded-lg border border-zinc-200 bg-white px-3.5 text-[13px] font-medium text-zinc-700 hover:border-zinc-900"
          >
            取消
          </button>
          <button
            type="submit"
            className="iu-pressable h-9 rounded-lg bg-zinc-900 px-4 text-[13px] font-semibold text-white hover:bg-zinc-700"
          >
            保存任务
          </button>
        </div>
      </form>
    </div>
  );
}
