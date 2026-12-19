import { useEffect, useRef, useState } from 'react';
import type { DueReminder, Quest } from '../types';
import { getNowHHMM, getTodayStr } from '../utils/date';
import { isQuestDone } from '../utils/rpg';

export function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.48);
  } catch {
    // Audio playback may be blocked until user gesture
  }
}

export function useReminderEngine(quests: Quest[], soundEnabled: boolean) {
  const [dueReminders, setDueReminders] = useState<DueReminder[]>([]);
  const firedRef = useRef<Set<string>>(new Set());
  const snoozedRef = useRef<Map<string, number>>(new Map());
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );

  const requestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    const res = await Notification.requestPermission();
    setPermission(res);
    return res;
  };

  useEffect(() => {
    const check = () => {
      const today = getTodayStr();
      const nowHHMM = getNowHHMM();
      const nowMs = Date.now();

      for (const q of quests) {
        if (q.status !== 'active' || !q.reminder?.enabled || isQuestDone(q)) continue;
        if (q.reminder.mode === 'once' && q.reminder.date && q.reminder.date !== today) continue;

        const key = `${q.id}:${today}:${q.reminder.time}`;
        const snoozeUntil = snoozedRef.current.get(key);
        const isSnoozeDue = snoozeUntil !== undefined && nowMs >= snoozeUntil;
        const isClockDue = q.reminder.time === nowHHMM && !firedRef.current.has(key);

        if (isClockDue || isSnoozeDue) {
          firedRef.current.add(key);
          snoozedRef.current.delete(key);

          setDueReminders((prev) => {
            if (prev.some((r) => r.key === key)) return prev;
            return [
              {
                key,
                questId: q.id,
                title: q.title,
                time: q.reminder!.time,
                questType: q.type,
              },
              ...prev,
            ];
          });

          if (soundEnabled) {
            playSoftChime();
          }

          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try {
              new Notification(`墨迹提醒 · ${q.reminder.time}`, {
                body: q.title,
                tag: key,
              });
            } catch {
              // ignore notification errors
            }
          }
        }
      }
    };

    check();
    const timer = window.setInterval(check, 15000);
    return () => window.clearInterval(timer);
  }, [quests, soundEnabled]);

  const dismissReminder = (key: string) => {
    setDueReminders((prev) => prev.filter((r) => r.key !== key));
  };

  const snoozeReminder = (key: string, minutes = 15) => {
    snoozedRef.current.set(key, Date.now() + minutes * 60 * 1000);
    setDueReminders((prev) => prev.filter((r) => r.key !== key));
  };

  return {
    dueReminders,
    dismissReminder,
    snoozeReminder,
    notificationPermission: permission,
    requestNotificationPermission,
  };
}
