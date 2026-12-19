import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import type {
  AppStore,
  InboxItem,
  LocalFileItem,
  NavKey,
  NoteItem,
  Quest,
  QuestType,
  UserAccount,
  VaultItem,
} from './types';
import {
  createUser,
  deleteUser,
  fetchStore,
  fetchUsers,
  saveStore,
  setApiUserId,
  switchUser,
} from './api/client';
import { genId, getTodayStr } from './utils/date';
import { isDailyCompletedToday, isQuestDone } from './utils/rpg';
import { useReminderEngine, playSoftChime } from './hooks/useReminderEngine';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { CommandPalette } from './components/layout/CommandPalette';
import { Toast, type ToastMessage } from './components/layout/Toast';
import { HomeView } from './components/dashboard/HomeView';
import { QuestsView } from './components/quests/QuestsView';
import { QuestModal } from './components/quests/QuestModal';
import { FocusTimerModal, type ActiveTimerState } from './components/quests/FocusTimerModal';
import { NotesView } from './components/notes/NotesView';
import { LocalFilesView } from './components/files/LocalFilesView';
import { VaultView } from './components/vault/VaultView';
import { RemindersBriefingView } from './components/reminders/RemindersBriefingView';

export default function App() {
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [activeUserId, setActiveUserId] = useState<string>('user-demo');
  const activeUserIdRef = useRef<string>('user-demo');

  const [store, setStore] = useState<AppStore | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [saving, setSaving] = useState(false);

  const [activeNav, setActiveNav] = useState<NavKey>('home');
  const [highlightedId, setHighlightedId] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteMode, setPaletteMode] = useState<'search' | 'capture'>('capture');
  const [quickQuestModalOpen, setQuickQuestModalOpen] = useState(false);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [activeTimer, setActiveTimer] = useState<ActiveTimerState | null>(null);

  const saveTimeoutRef = useRef<number | null>(null);
  const initializedRef = useRef(false);

  const notify = useCallback((text: string, tone: 'default' | 'success' | 'error' = 'default') => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  // Load users list then active user's store
  useEffect(() => {
    fetchUsers()
      .then((uState) => {
        setUsers(uState.users);
        setActiveUserId(uState.activeUserId);
        activeUserIdRef.current = uState.activeUserId;
        return fetchStore(uState.activeUserId);
      })
      .catch(() => fetchStore())
      .then(({ store: loaded, offline: isOff }) => {
        setStore(loaded);
        setOffline(isOff);
        initializedRef.current = true;
      })
      .catch((err) => {
        setLoadError(err.message || '加载失败');
      })
      .finally(() => setLoading(false));
  }, []);

  // Debounced auto-save scoped strictly to activeUserIdRef
  useEffect(() => {
    if (!store || !initializedRef.current) return;
    const targetUserId = activeUserIdRef.current;
    if (saveTimeoutRef.current) window.clearTimeout(saveTimeoutRef.current);
    setSaving(true);
    saveTimeoutRef.current = window.setTimeout(async () => {
      const ok = await saveStore(store, targetUserId);
      setOffline(!ok);
      setSaving(false);
    }, 350);
    return () => {
      if (saveTimeoutRef.current) window.clearTimeout(saveTimeoutRef.current);
    };
  }, [store]);

  // Global Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteMode('capture');
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Focus timer ticking interval
  useEffect(() => {
    if (!activeTimer || !activeTimer.running || activeTimer.showSummary) return;
    const interval = window.setInterval(() => {
      setActiveTimer((prev) => {
        if (!prev || !prev.running) return prev;
        const nextElapsed = prev.elapsedSeconds + 1;
        const isCountdown = prev.mode !== 'stopwatch';
        if (isCountdown && nextElapsed >= prev.targetSeconds) {
          if (store?.profile.soundEnabled) playSoftChime();
          return {
            ...prev,
            elapsedSeconds: prev.targetSeconds,
            running: false,
            minimized: false,
            showSummary: true,
          };
        }
        return { ...prev, elapsedSeconds: nextElapsed };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeTimer?.running, activeTimer?.showSummary, store?.profile.soundEnabled]);

  const reminderEngine = useReminderEngine(store?.quests || [], Boolean(store?.profile.soundEnabled));

  const updateStore = useCallback((updater: (prev: AppStore) => AppStore) => {
    setStore((prev) => (prev ? updater(prev) : prev));
  }, []);

  const applyUserSwitchResult = (res: { activeUserId: string; users: UserAccount[]; store: AppStore }) => {
    if (saveTimeoutRef.current) {
      window.clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    setActiveTimer(null);
    setHighlightedId(undefined);
    activeUserIdRef.current = res.activeUserId;
    setApiUserId(res.activeUserId);
    setUsers(res.users);
    setActiveUserId(res.activeUserId);
    setStore(res.store);
    setSaving(false);
  };

  const handleSwitchUser = async (userId: string) => {
    try {
      const res = await switchUser(userId);
      applyUserSwitchResult(res);
      notify(`已切换至「${res.store.profile.name}」`, 'success');
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : '切换用户失败', 'error');
    }
  };

  const handleCreateUser = async (payload: { name: string; title?: string; mode: 'blank' | 'demo' }) => {
    try {
      const res = await createUser(payload);
      applyUserSwitchResult(res);
      notify(
        payload.mode === 'blank'
          ? `已创建空白空间「${payload.name}」`
          : `已创建示例空间「${payload.name}」`,
        'success',
      );
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : '创建用户失败', 'error');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      const res = await deleteUser(userId);
      applyUserSwitchResult(res);
      notify('已删除用户空间', 'default');
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : '删除失败', 'error');
    }
  };

  const handleUpdateInbox = (updated: InboxItem) => {
    updateStore((prev) => ({
      ...prev,
      inbox: prev.inbox.map((i) => (i.id === updated.id ? updated : i)),
    }));
    notify('闪念已更新', 'success');
  };

  const handleUpdateScratchpad = (text: string) => {
    updateStore((prev) => ({
      ...prev,
      scratchpad: text,
    }));
  };

  const handleUpdateBriefingExtraNote = (text: string) => {
    updateStore((prev) => ({
      ...prev,
      briefingExtraNote: text,
    }));
  };

  const handleToggleBriefingIncludeInbox = (include: boolean) => {
    updateStore((prev) => ({
      ...prev,
      briefingIncludeInbox: include,
    }));
  };

  const handleNavigate = (nav: NavKey, targetId?: string) => {
    setActiveNav(nav);
    setHighlightedId(targetId);
  };

  // --- Motto handlers ---
  const handleAddMotto = (payload: { text: string; author: string; kind: 'quote' | 'principle'; tag: string }) => {
    updateStore((prev) => ({
      ...prev,
      mottos: [
        {
          id: genId('m'),
          text: payload.text,
          author: payload.author,
          kind: payload.kind,
          pinned: payload.kind === 'principle',
          tag: payload.tag,
          createdAt: new Date().toISOString(),
        },
        ...prev.mottos,
      ],
    }));
    notify(payload.kind === 'principle' ? '个人原则已加入主页轮播' : '名言已收藏至轮播', 'success');
  };

  const handleTogglePinMotto = (id: string) => {
    updateStore((prev) => ({
      ...prev,
      mottos: prev.mottos.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m)),
    }));
  };

  const handleDeleteMotto = (id: string) => {
    updateStore((prev) => ({
      ...prev,
      mottos: prev.mottos.filter((m) => m.id !== id),
    }));
    notify('已移除该条座右铭');
  };

  // --- Quest handlers ---
  const handleToggleQuestDone = (questId: string) => {
    const today = getTodayStr();
    updateStore((prev) => {
      let xpDelta = 0;
      const quests = prev.quests.map((q) => {
        if (q.id !== questId) return q;
        if (q.type === 'daily') {
          const already = q.lastCompletedDate === today;
          xpDelta = already ? -q.xpReward : q.xpReward;
          return {
            ...q,
            lastCompletedDate: already ? undefined : today,
            progress: already ? 0 : 100,
          };
        }
        const already = q.status === 'completed';
        xpDelta = already ? -q.xpReward : q.xpReward;
        return {
          ...q,
          status: (already ? 'active' : 'completed') as Quest['status'],
          progress: already ? q.progress : 100,
          completedAt: already ? undefined : new Date().toISOString(),
        };
      });
      if (xpDelta > 0) notify(`委托完成！+${xpDelta} XP`, 'success');
      return {
        ...prev,
        quests,
        profile: {
          ...prev.profile,
          totalXp: Math.max(0, prev.profile.totalXp + xpDelta),
        },
      };
    });
  };

  const handleToggleStep = (questId: string, stepId: string) => {
    updateStore((prev) => ({
      ...prev,
      quests: prev.quests.map((q) => {
        if (q.id !== questId) return q;
        const steps = q.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s));
        const doneCount = steps.filter((s) => s.done).length;
        const progress = steps.length > 0 ? Math.round((doneCount / steps.length) * 100) : q.progress;
        return { ...q, steps, progress };
      }),
    }));
  };

  const handleSaveQuest = (
    payload: Omit<Quest, 'id' | 'createdAt' | 'summaryLogs' | 'trackedMinutes'> & { id?: string },
  ) => {
    updateStore((prev) => {
      if (payload.id) {
        return {
          ...prev,
          quests: prev.quests.map((q) => (q.id === payload.id ? { ...q, ...payload } : q)),
        };
      }
      const created: Quest = {
        ...payload,
        id: genId('q'),
        trackedMinutes: 0,
        summaryLogs: [],
        createdAt: new Date().toISOString(),
      };
      return { ...prev, quests: [created, ...prev.quests] };
    });
    notify(payload.id ? '任务已更新' : '新任务已加入委托板', 'success');
  };

  const handleQuickCreateQuest = (payload: { title: string; type: QuestType; tag: string }) => {
    handleSaveQuest({
      title: payload.title,
      description: '',
      type: payload.type,
      priority: 'medium',
      status: 'active',
      xpReward: payload.type === 'main' ? 200 : payload.type === 'periodic' ? 90 : 50,
      progress: 0,
      tags: payload.tag ? [payload.tag] : [],
      steps: [],
      reminder: { enabled: false, time: '20:00', mode: 'daily' },
      estimatedMinutes: 25,
    });
  };

  const handleDeleteQuest = (questId: string) => {
    updateStore((prev) => ({
      ...prev,
      quests: prev.quests.filter((q) => q.id !== questId),
    }));
    notify('任务已删除');
  };

  const handleArchiveQuest = (questId: string) => {
    updateStore((prev) => ({
      ...prev,
      quests: prev.quests.map((q) => (q.id === questId ? { ...q, status: 'archived' } : q)),
    }));
    notify('任务已归档');
  };

  const handleRestoreQuest = (questId: string) => {
    updateStore((prev) => ({
      ...prev,
      quests: prev.quests.map((q) => (q.id === questId ? { ...q, status: 'active' } : q)),
    }));
    notify('任务已恢复至进行中', 'success');
  };

  const handleAddSummary = (questId: string, content: string, durationMinutes: number) => {
    const today = getTodayStr();
    updateStore((prev) => {
      const target = prev.quests.find((q) => q.id === questId);
      const quests = prev.quests.map((q) => {
        if (q.id !== questId) return q;
        return {
          ...q,
          trackedMinutes: q.trackedMinutes + durationMinutes,
          summaryLogs: [
            {
              id: genId('sl'),
              date: new Date().toISOString(),
              durationMinutes,
              content,
            },
            ...q.summaryLogs,
          ],
        };
      });
      const focusSessions =
        durationMinutes > 0 && target
          ? [
              {
                id: genId('fs'),
                questId,
                questTitle: target.title,
                minutes: durationMinutes,
                date: today,
                note: content,
              },
              ...prev.focusSessions,
            ]
          : prev.focusSessions;
      const bonusXp = durationMinutes > 0 ? Math.max(5, Math.round(durationMinutes * 1.2)) : 10;
      return {
        ...prev,
        quests,
        focusSessions,
        profile: {
          ...prev.profile,
          totalXp: prev.profile.totalXp + bonusXp,
        },
      };
    });
    notify('总结已记录', 'success');
  };

  const handleToggleQuestReminder = (questId: string, enabled: boolean, time?: string) => {
    updateStore((prev) => ({
      ...prev,
      quests: prev.quests.map((q) =>
        q.id === questId
          ? {
              ...q,
              reminder: {
                enabled,
                time: time || q.reminder?.time || '20:00',
                mode: q.reminder?.mode || 'daily',
                date: q.reminder?.date,
              },
            }
          : q,
      ),
    }));
  };

  // --- Inbox handlers ---
  const handleAddInbox = (payload: { text: string; source: string; tag: string; isImpulse: boolean }) => {
    updateStore((prev) => ({
      ...prev,
      inbox: [
        {
          id: genId('in'),
          ...payload,
          createdAt: new Date().toISOString(),
        },
        ...prev.inbox,
      ],
    }));
    notify(payload.isImpulse ? '已放入冲动冷静池，先等 24 小时' : '闪念已捕获，释放大脑内存', 'success');
  };

  const handleDeleteInbox = (inboxId: string) => {
    updateStore((prev) => ({
      ...prev,
      inbox: prev.inbox.filter((i) => i.id !== inboxId),
    }));
  };

  const handleConvertInboxToQuest = (inboxId: string) => {
    if (!store) return;
    const item = store.inbox.find((i) => i.id === inboxId);
    if (!item) return;
    handleSaveQuest({
      title: item.text.slice(0, 60),
      description: item.text.length > 60 ? item.text : `来自闪念收件箱（${item.source}）`,
      type: 'side',
      priority: 'medium',
      status: 'active',
      xpReward: 50,
      progress: 0,
      tags: item.tag ? [item.tag] : [],
      steps: [],
      reminder: { enabled: false, time: '20:00', mode: 'daily' },
      estimatedMinutes: 25,
    });
    handleDeleteInbox(inboxId);
  };

  const handleConvertInboxToNote = (inboxId: string) => {
    if (!store) return;
    const item = store.inbox.find((i) => i.id === inboxId);
    if (!item) return;
    const firstCat = store.noteCategories[0];
    const newNote: NoteItem = {
      id: genId('n'),
      title: item.text.slice(0, 28),
      date: getTodayStr(),
      mode: 'structured',
      parentCategoryId: firstCat?.id || 'cat-study',
      subCategoryId: firstCat?.children[0]?.id || '',
      tags: item.tag ? [item.tag] : [],
      progress: 10,
      sections: {
        origin: `<p>${item.text}</p>`,
        divergence: '',
        conclusion: '',
        principle: '',
      },
      freeContent: '',
      mindMap: {
        id: genId('mm'),
        label: item.text.slice(0, 20),
        children: [
          { id: genId('mm'), label: '01 起因与触发', children: [] },
          { id: genId('mm'), label: '02 发散思考', children: [] },
          { id: genId('mm'), label: '03 结果结论', children: [] },
          { id: genId('mm'), label: '04 提取的原则', children: [] },
        ],
      },
      updatedAt: new Date().toISOString(),
    };
    updateStore((prev) => ({
      ...prev,
      notes: [newNote, ...prev.notes],
      inbox: prev.inbox.filter((i) => i.id !== inboxId),
    }));
    handleNavigate('notes', newNote.id);
    notify('已转为四段思考笔记', 'success');
  };

  const handleConvertInboxToCoolingVault = (inboxId: string) => {
    if (!store) return;
    const item = store.inbox.find((i) => i.id === inboxId);
    if (!item) return;
    const vItem: VaultItem = {
      id: genId('v'),
      kind: 'item',
      title: item.text.slice(0, 32),
      creator: item.source || '闪念转入',
      status: item.isImpulse ? 'cooling' : 'planned',
      priority: 'low',
      current: 0,
      total: 1,
      unit: '件',
      overview: item.text,
      tags: item.tag ? [item.tag] : [],
      updatedAt: getTodayStr(),
    };
    updateStore((prev) => ({
      ...prev,
      vaultItems: [vItem, ...prev.vaultItems],
      inbox: prev.inbox.filter((i) => i.id !== inboxId),
    }));
    notify(item.isImpulse ? '已转入图鉴「冲动冷静中」' : '已存入个人图鉴', 'success');
  };

  // --- Notes handlers ---
  const handleSaveNote = (note: NoteItem) => {
    updateStore((prev) => {
      const exists = prev.notes.some((n) => n.id === note.id);
      return {
        ...prev,
        notes: exists ? prev.notes.map((n) => (n.id === note.id ? note : n)) : [note, ...prev.notes],
      };
    });
  };

  const handleDeleteNote = (noteId: string) => {
    updateStore((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== noteId),
    }));
    notify('笔记已删除');
  };

  const handleAddCategory = (name: string) => {
    updateStore((prev) => ({
      ...prev,
      noteCategories: [...prev.noteCategories, { id: genId('cat'), name, children: [] }],
    }));
    notify(`已新增分类：${name}`, 'success');
  };

  const handleAddSubCategory = (parentId: string, name: string) => {
    updateStore((prev) => ({
      ...prev,
      noteCategories: prev.noteCategories.map((c) =>
        c.id === parentId ? { ...c, children: [...c.children, { id: genId('sub'), name }] } : c,
      ),
    }));
  };

  // --- Local files metadata sync (server already persisted file + store.json on upload/delete) ---
  const handleFileAdded = (file: LocalFileItem) => {
    updateStore((prev) => ({
      ...prev,
      localFiles: [file, ...prev.localFiles.filter((f) => f.id !== file.id)],
    }));
  };

  const handleFileUpdated = (file: LocalFileItem) => {
    updateStore((prev) => ({
      ...prev,
      localFiles: prev.localFiles.map((f) => (f.id === file.id ? file : f)),
    }));
  };

  const handleFileDeleted = (id: string) => {
    updateStore((prev) => ({
      ...prev,
      localFiles: prev.localFiles.filter((f) => f.id !== id),
    }));
  };

  // --- Vault handlers ---
  const handleSaveVaultItem = (item: VaultItem) => {
    updateStore((prev) => {
      const exists = prev.vaultItems.some((v) => v.id === item.id);
      return {
        ...prev,
        vaultItems: exists
          ? prev.vaultItems.map((v) => (v.id === item.id ? item : v))
          : [item, ...prev.vaultItems],
      };
    });
    notify('图鉴条目已保存', 'success');
  };

  const handleDeleteVaultItem = (id: string) => {
    updateStore((prev) => ({
      ...prev,
      vaultItems: prev.vaultItems.filter((v) => v.id !== id),
    }));
    notify('已从图鉴移除');
  };

  const handleSpawnQuestFromVault = (item: VaultItem) => {
    handleSaveQuest({
      title: `推进：${item.title}`,
      description: item.overview || '从个人图鉴生成的行动任务',
      type: item.kind === 'goal' ? 'main' : 'side',
      priority: item.priority,
      status: 'active',
      xpReward: item.kind === 'goal' ? 180 : 60,
      progress: 0,
      tags: item.tags.slice(0, 3),
      steps: [{ id: genId('s'), text: '先启动前 10 分钟，记录一点小进展', done: false }],
      reminder: { enabled: false, time: '20:00', mode: 'daily' },
      estimatedMinutes: 30,
    });
  };

  // --- Focus timer handlers ---
  const handleStartFocus = (quest: Quest, mode: 'pomodoro' | 'micro' | 'stopwatch', minutes = 25) => {
    setActiveTimer({
      questId: quest.id,
      questTitle: quest.title,
      questType: quest.type,
      mode,
      targetSeconds: mode === 'stopwatch' ? 0 : minutes * 60,
      elapsedSeconds: 0,
      running: true,
      minimized: false,
      showSummary: false,
    });
  };

  // --- Backup JSON export / import ---
  const handleExportBackup = () => {
    if (!store) return;
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `itisme-backup-${getTodayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('已导出 JSON 备份文件', 'success');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppStore;
      if (!parsed || !Array.isArray(parsed.quests)) throw new Error('无效的备份文件格式');
      setStore(parsed);
      notify('备份已恢复并同步', 'success');
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : '导入失败', 'error');
    }
  };

  const badges = useMemo(() => {
    if (!store) {
      return { dailyRemaining: 0, inboxCount: 0, notesCount: 0, filesCount: 0, vaultCount: 0, dueReminderCount: 0 };
    }
    const dailyRemaining = store.quests.filter(
      (q) => q.type === 'daily' && q.status === 'active' && !isDailyCompletedToday(q),
    ).length;
    return {
      dailyRemaining,
      inboxCount: store.inbox.length,
      notesCount: store.notes.length,
      filesCount: store.localFiles.length,
      vaultCount: store.vaultItems.length,
      dueReminderCount: reminderEngine.dueReminders.length,
    };
  }, [store, reminderEngine.dueReminders.length]);

  const upcomingQuests = useMemo(() => {
    if (!store) return [];
    return store.quests
      .filter((q) => q.status === 'active' && q.reminder?.enabled && !isQuestDone(q))
      .sort((a, b) => (a.reminder?.time || '').localeCompare(b.reminder?.time || ''));
  }, [store]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f3f4f6] text-[13.5px] text-zinc-500">
        正在唤醒 墨迹 · ItisMe …
      </div>
    );
  }

  if (loadError || !store) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[#f3f4f6] p-6 text-center">
        <div className="max-w-md rounded-2xl border border-zinc-200 bg-white p-6">
          <h2 className="text-[16px] font-semibold text-zinc-900">无法连接到本地服务</h2>
          <p className="mt-2 text-[13px] text-zinc-500">{loadError}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 h-9 rounded-lg bg-zinc-900 px-4 text-[13px] font-semibold text-white"
          >
            重试连接
          </button>
        </div>
      </div>
    );
  }

  const sidebarTimerDisplay = activeTimer
    ? {
        questTitle: activeTimer.questTitle,
        running: activeTimer.running,
        displaySeconds:
          activeTimer.mode === 'stopwatch'
            ? activeTimer.elapsedSeconds
            : Math.max(0, activeTimer.targetSeconds - activeTimer.elapsedSeconds),
      }
    : null;

  return (
    <div className="flex min-h-screen bg-[#f3f4f6] text-[#0a0a0a]">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={(nav) => handleNavigate(nav)}
        profile={store.profile}
        users={users}
        activeUserId={activeUserId}
        onSwitchUser={handleSwitchUser}
        onCreateUser={handleCreateUser}
        onDeleteUser={handleDeleteUser}
        badges={badges}
        onOpenCapture={() => {
          setPaletteMode('capture');
          setPaletteOpen(true);
        }}
        activeTimer={sidebarTimerDisplay}
        onRestoreTimer={() => setActiveTimer((prev) => (prev ? { ...prev, minimized: false } : prev))}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          activeNav={activeNav}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenPalette={(m) => {
            setPaletteMode(m);
            setPaletteOpen(true);
          }}
          dueReminders={reminderEngine.dueReminders}
          upcomingQuests={upcomingQuests}
          onDismissReminder={reminderEngine.dismissReminder}
          onSnoozeReminder={(k) => {
            reminderEngine.snoozeReminder(k, 15);
            notify('已延后 15 分钟再提醒');
          }}
          onCompleteQuestFromReminder={(qid, rkey) => {
            handleToggleQuestDone(qid);
            reminderEngine.dismissReminder(rkey);
          }}
          soundEnabled={store.profile.soundEnabled}
          onToggleSound={() =>
            updateStore((prev) => ({
              ...prev,
              profile: { ...prev.profile, soundEnabled: !prev.profile.soundEnabled },
            }))
          }
          notificationPermission={reminderEngine.notificationPermission}
          onRequestPermission={reminderEngine.requestNotificationPermission}
          offline={offline}
          saving={saving}
          onQuickAddQuest={() => setQuickQuestModalOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 md:p-6">
          {activeNav === 'home' && (
            <HomeView
              store={store}
              onAddMotto={handleAddMotto}
              onTogglePinMotto={handleTogglePinMotto}
              onDeleteMotto={handleDeleteMotto}
              onToggleDailyComplete={handleToggleQuestDone}
              onStartFocus={handleStartFocus}
              onNavigate={handleNavigate}
              onAddInbox={handleAddInbox}
              onUpdateInbox={handleUpdateInbox}
              onUpdateScratchpad={handleUpdateScratchpad}
              onConvertInboxToQuest={handleConvertInboxToQuest}
              onConvertInboxToNote={handleConvertInboxToNote}
              onConvertInboxToCoolingVault={handleConvertInboxToCoolingVault}
              onDeleteInbox={handleDeleteInbox}
              onToggleQuestReminder={handleToggleQuestReminder}
              notificationPermission={reminderEngine.notificationPermission}
              onRequestPermission={reminderEngine.requestNotificationPermission}
              onNotify={notify}
            />
          )}

          {activeNav === 'quests' && (
            <QuestsView
              store={store}
              highlightedId={highlightedId}
              onToggleQuestDone={handleToggleQuestDone}
              onToggleStep={handleToggleStep}
              onSaveQuest={handleSaveQuest}
              onDeleteQuest={handleDeleteQuest}
              onArchiveQuest={handleArchiveQuest}
              onRestoreQuest={handleRestoreQuest}
              onAddSummary={handleAddSummary}
              onStartFocus={handleStartFocus}
              onAddInbox={handleAddInbox}
              onConvertInboxToQuest={handleConvertInboxToQuest}
              onConvertInboxToNote={handleConvertInboxToNote}
              onConvertInboxToCoolingVault={handleConvertInboxToCoolingVault}
              onDeleteInbox={handleDeleteInbox}
            />
          )}

          {activeNav === 'notes' && (
            <NotesView
              store={store}
              initialSelectedId={highlightedId}
              onSaveNote={handleSaveNote}
              onDeleteNote={handleDeleteNote}
              onAddCategory={handleAddCategory}
              onAddSubCategory={handleAddSubCategory}
              onPromotePrinciple={(text, tag) =>
                handleAddMotto({ text, author: '个人原则', kind: 'principle', tag })
              }
              onFileAdded={handleFileAdded}
              onNotify={notify}
            />
          )}

          {activeNav === 'files' && (
            <LocalFilesView
              files={store.localFiles}
              initialSelectedId={highlightedId}
              onFileAdded={handleFileAdded}
              onFileUpdated={handleFileUpdated}
              onFileDeleted={handleFileDeleted}
              onNotify={notify}
            />
          )}

          {activeNav === 'vault' && (
            <VaultView
              items={store.vaultItems}
              highlightedId={highlightedId}
              onSaveItem={handleSaveVaultItem}
              onDeleteItem={handleDeleteVaultItem}
              onSpawnQuest={handleSpawnQuestFromVault}
            />
          )}

          {activeNav === 'reminders' && (
            <RemindersBriefingView
              store={store}
              onToggleQuestReminder={handleToggleQuestReminder}
              onUpdateBriefingExtraNote={handleUpdateBriefingExtraNote}
              onToggleBriefingIncludeInbox={handleToggleBriefingIncludeInbox}
              onAddInbox={handleAddInbox}
              notificationPermission={reminderEngine.notificationPermission}
              onRequestPermission={reminderEngine.requestNotificationPermission}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Global Overlays */}
      <CommandPalette
        open={paletteOpen}
        initialMode={paletteMode}
        store={store}
        onClose={() => setPaletteOpen(false)}
        onAddInbox={handleAddInbox}
        onQuickCreateQuest={handleQuickCreateQuest}
        onAddMotto={handleAddMotto}
        onNavigate={handleNavigate}
      />

      <QuestModal
        open={quickQuestModalOpen}
        defaultType="daily"
        onClose={() => setQuickQuestModalOpen(false)}
        onSave={handleSaveQuest}
      />

      <FocusTimerModal
        timer={activeTimer}
        onToggleRun={() => setActiveTimer((p) => (p ? { ...p, running: !p.running } : p))}
        onReset={() => setActiveTimer((p) => (p ? { ...p, elapsedSeconds: 0, running: false } : p))}
        onMinimize={() => setActiveTimer((p) => (p ? { ...p, minimized: true } : p))}
        onChangeMode={(mode, mins) =>
          setActiveTimer((p) =>
            p
              ? {
                  ...p,
                  mode,
                  targetSeconds: mode === 'stopwatch' ? 0 : mins * 60,
                  elapsedSeconds: 0,
                  running: true,
                }
              : p,
          )
        }
        onRequestFinish={() =>
          setActiveTimer((p) => (p ? { ...p, running: false, showSummary: true } : p))
        }
        onCancel={() => setActiveTimer(null)}
        onSaveSummary={(summary, minutes) => {
          if (activeTimer) {
            handleAddSummary(activeTimer.questId, summary, minutes);
          }
          setActiveTimer(null);
        }}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
