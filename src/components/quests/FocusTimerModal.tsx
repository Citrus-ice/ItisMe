import { useState, useEffect } from 'react';
import { Play, Pause, Minimize2, Check, X, RotateCcw } from 'lucide-react';
import type { Quest } from '../../types';
import { formatTimerClock } from '../../utils/date';
import { QUEST_TYPE_META } from '../../utils/rpg';

export interface ActiveTimerState {
  questId: string;
  questTitle: string;
  questType: Quest['type'];
  mode: 'pomodoro' | 'micro' | 'stopwatch';
  targetSeconds: number;
  elapsedSeconds: number;
  running: boolean;
  minimized: boolean;
  showSummary: boolean;
}

interface FocusTimerModalProps {
  timer: ActiveTimerState | null;
  onToggleRun: () => void;
  onReset: () => void;
  onMinimize: () => void;
  onChangeMode: (mode: 'pomodoro' | 'micro' | 'stopwatch', mins: number) => void;
  onRequestFinish: () => void;
  onCancel: () => void;
  onSaveSummary: (summary: string, minutes: number) => void;
}

export function FocusTimerModal({
  timer,
  onToggleRun,
  onReset,
  onMinimize,
  onChangeMode,
  onRequestFinish,
  onCancel,
  onSaveSummary,
}: FocusTimerModalProps) {
  const [summaryText, setSummaryText] = useState('');

  useEffect(() => {
    if (!timer || timer.minimized) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [timer, onCancel]);

  if (!timer || timer.minimized) return null;

  const isCountdown = timer.mode !== 'stopwatch';
  const displaySeconds = isCountdown
    ? Math.max(0, timer.targetSeconds - timer.elapsedSeconds)
    : timer.elapsedSeconds;
  const pct = isCountdown && timer.targetSeconds > 0
    ? Math.min(100, Math.round((timer.elapsedSeconds / timer.targetSeconds) * 100))
    : 0;
  const computedMins = Math.max(1, Math.round(timer.elapsedSeconds / 60));

  const handleConfirmSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSummary(summaryText.trim() || '完成了一次专注推进，状态稳定。', computedMins);
    setSummaryText('');
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-[#0a0a0a]/45 p-4">
      <div className="w-full max-w-[460px] overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_12px_36px_rgba(0,0,0,0.16)]">
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${QUEST_TYPE_META[timer.questType].badgeClass}`}>
              {QUEST_TYPE_META[timer.questType].shortLabel}
            </span>
            <span className="truncate text-[13.5px] font-semibold text-zinc-900">{timer.questTitle}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {!timer.showSummary && (
              <button
                onClick={onMinimize}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                title="最小化到侧栏继续计时"
              >
                <Minimize2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              onClick={onCancel}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
              title="关闭"
              aria-label="关闭计时器"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {timer.showSummary ? (
          <form onSubmit={handleConfirmSave} className="p-5 space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <div className="text-[12px] font-semibold text-emerald-800">本次专注已完成</div>
              <div className="num mt-0.5 text-[20px] font-bold text-zinc-900">
                {computedMins} <span className="text-[13px] font-normal text-zinc-500">分钟</span>
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-zinc-800">
                写下简短「总结」（完成了什么？哪里卡住了？）
              </label>
              <textarea
                autoFocus
                rows={3}
                value={summaryText}
                onChange={(e) => setSummaryText(e.target.value)}
                placeholder="例如：完成了第 2 节核心概念梳理，比想象中容易进入状态…"
                className="w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-[13.5px] text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="h-9 rounded-lg border border-zinc-200 bg-white px-3.5 text-[13px] font-medium text-zinc-600 hover:border-zinc-900"
              >
                放弃记录
              </button>
              <button
                type="submit"
                className="iu-pressable inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-[13px] font-semibold text-white hover:bg-zinc-700"
              >
                <Check className="h-4 w-4" />
                保存时长与总结
              </button>
            </div>
          </form>
        ) : (
          <div className="p-5">
            {/* Mode Switcher */}
            <div className="flex justify-center">
              <div className="inline-flex items-center gap-0.5 rounded-lg border border-zinc-200 bg-zinc-100/90 p-1">
                {[
                  { label: '2分启动', mode: 'micro' as const, mins: 2 },
                  { label: '25分番茄', mode: 'pomodoro' as const, mins: 25 },
                  { label: '45分深度', mode: 'pomodoro' as const, mins: 45 },
                  { label: '正计时', mode: 'stopwatch' as const, mins: 0 },
                ].map((opt) => {
                  const active =
                    timer.mode === opt.mode &&
                    (opt.mode === 'stopwatch' || timer.targetSeconds === opt.mins * 60);
                  return (
                    <button
                      key={opt.label}
                      onClick={() => onChangeMode(opt.mode, opt.mins)}
                      className={`rounded-[5px] px-2.5 py-1 text-[11.5px] font-medium transition ${
                        active ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Big Tabular Clock */}
            <div className="my-7 text-center">
              <div className="num font-mono text-[54px] font-bold leading-none tracking-tight text-zinc-900">
                {formatTimerClock(displaySeconds)}
              </div>
              <div className="mt-2 text-[12px] text-zinc-500">
                {timer.mode === 'micro'
                  ? '只需熬过前 2 分钟，大脑会自动接管惯性'
                  : timer.mode === 'stopwatch'
                    ? '正计时模式 · 随时记录已完成时长'
                    : '保持单一窗口，放下手机与多余标签页'}
              </div>
              {isCountdown && (
                <div className="mx-auto mt-5 h-1.5 w-full max-w-[300px] overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full bg-zinc-900 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-2.5">
              <button
                onClick={onReset}
                className="iu-pressable inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-900 hover:text-zinc-900"
                title="重置计时"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                onClick={onToggleRun}
                className="iu-pressable inline-flex h-10 min-w-[130px] items-center justify-center gap-2 rounded-lg bg-zinc-900 px-5 text-[13.5px] font-semibold text-white hover:bg-zinc-700"
              >
                {timer.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                {timer.running ? '暂停' : '继续专注'}
              </button>
              <button
                onClick={onRequestFinish}
                className="iu-pressable inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 text-[13px] font-semibold text-zinc-800 hover:border-zinc-900 hover:bg-white"
              >
                <Check className="h-4 w-4" />
                完成并总结
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
