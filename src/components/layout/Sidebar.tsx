import { useState } from 'react';
import {
  LayoutGrid,
  Swords,
  BookOpenText,
  FolderArchive,
  Library,
  BellRing,
  Plus,
  Timer,
  Download,
  Upload,
  PanelLeftClose,
  Users,
  Check,
  Trash2,
  X,
} from 'lucide-react';
import type { NavKey, UserAccount, UserProfile } from '../../types';
import { computeLevelInfo } from '../../utils/rpg';
import { formatTimerClock } from '../../utils/date';

interface SidebarProps {
  activeNav: NavKey;
  onSelectNav: (nav: NavKey) => void;
  profile: UserProfile;
  users: UserAccount[];
  activeUserId: string;
  onSwitchUser: (userId: string) => void;
  onCreateUser: (payload: { name: string; title?: string; mode: 'blank' | 'demo' }) => void;
  onDeleteUser: (userId: string) => void;
  badges: {
    dailyRemaining: number;
    inboxCount: number;
    notesCount: number;
    filesCount: number;
    vaultCount: number;
    dueReminderCount: number;
  };
  onOpenCapture: () => void;
  activeTimer: {
    questTitle: string;
    displaySeconds: number;
    running: boolean;
  } | null;
  onRestoreTimer: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { key: NavKey; label: string; icon: typeof LayoutGrid; badgeKey?: keyof SidebarProps['badges'] }[] = [
  { key: 'home', label: '今日总览', icon: LayoutGrid },
  { key: 'quests', label: '任务面板', icon: Swords, badgeKey: 'dailyRemaining' },
  { key: 'notes', label: '思考笔记', icon: BookOpenText, badgeKey: 'notesCount' },
  { key: 'files', label: '本地文档', icon: FolderArchive, badgeKey: 'filesCount' },
  { key: 'vault', label: '个人图鉴', icon: Library, badgeKey: 'vaultCount' },
  { key: 'reminders', label: '提醒简报', icon: BellRing, badgeKey: 'dueReminderCount' },
];

export function Sidebar({
  activeNav,
  onSelectNav,
  profile,
  users,
  activeUserId,
  onSwitchUser,
  onCreateUser,
  onDeleteUser,
  badges,
  onOpenCapture,
  activeTimer,
  onRestoreTimer,
  onExportBackup,
  onImportBackup,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const lvl = computeLevelInfo(profile.totalXp);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserMode, setNewUserMode] = useState<'blank' | 'demo'>('blank');

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newUserName.trim();
    if (!name) return;
    onCreateUser({ name, mode: newUserMode });
    setNewUserName('');
    setNewUserMode('blank');
    setUserModalOpen(false);
  };

  const content = (
    <aside className="flex h-full w-[244px] shrink-0 flex-col border-r border-zinc-200 bg-white">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-[13px] font-bold text-white">
            墨
          </div>
          <div className="leading-tight">
            <div className="text-[14px] font-semibold tracking-tight text-zinc-900">墨迹 · ItisMe</div>
            <div className="text-[11px] text-zinc-400">个人秩序与知识中枢</div>
          </div>
        </div>
        <button
          onClick={onCloseMobile}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 lg:hidden"
          aria-label="收起导航"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      {/* Compact User + RPG Status Card */}
      <div className="mx-3 mb-3 rounded-xl border border-zinc-200/90 bg-zinc-50 p-3">
        <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-zinc-200/70">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-bold text-white">
              {(profile.name || '用').slice(0, 1)}
            </div>
            <div className="min-w-0">
              <div className="truncate text-[12.5px] font-semibold text-zinc-900">{profile.name || '旅行者'}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUserModalOpen(true)}
            className="iu-pressable inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-200 bg-white px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-600 hover:border-zinc-900 hover:text-zinc-900"
            title="切换或新建用户空间"
          >
            <Users className="h-3 w-3" />
            切换
          </button>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="num inline-flex h-5 min-w-[36px] items-center justify-center rounded bg-zinc-900 px-1.5 text-[10.5px] font-semibold text-white">
              Lv.{lvl.level}
            </span>
            <span className="text-[12px] font-medium text-zinc-800">{lvl.rankTitle}</span>
          </div>
          <span className="num text-[11px] font-semibold text-emerald-700">{profile.streakDays}天连签</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/80">
          <div
            className="h-full rounded-full bg-zinc-900 transition-all duration-300"
            style={{ width: `${lvl.pct}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-500">
          <span className="num">XP {lvl.currentXp}/{lvl.nextLevelXp}</span>
          <span className="num">总 {profile.totalXp}</span>
        </div>
      </div>

      {/* Quick Capture CTA */}
      <div className="px-3 mb-3">
        <button
          onClick={onOpenCapture}
          className="iu-pressable flex h-9 w-full items-center justify-between rounded-lg bg-zinc-900 px-3 text-[12.5px] font-semibold text-white hover:bg-zinc-700"
        >
          <span className="inline-flex items-center gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            快速捕获
          </span>
          <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-200">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Navigation list */}
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.key;
          const badgeValue = item.badgeKey ? badges[item.badgeKey] : 0;
          const isAlert = item.key === 'reminders' && badgeValue > 0;
          return (
            <button
              key={item.key}
              onClick={() => {
                onSelectNav(item.key);
                onCloseMobile();
              }}
              className={`iu-pressable flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] ${
                active
                  ? 'bg-zinc-900 font-semibold text-white'
                  : 'font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </span>
              {badgeValue > 0 && (
                <span
                  className={`num inline-flex h-[18px] min-w-[20px] items-center justify-center rounded px-1 text-[10.5px] font-semibold leading-none ${
                    active
                      ? 'bg-white/20 text-white'
                      : isAlert
                        ? 'bg-rose-500 text-white'
                        : 'bg-zinc-100 text-zinc-600'
                  }`}
                >
                  {badgeValue}
                </span>
              )}
            </button>
          );
        })}

        {badges.inboxCount > 0 && (
          <button
            onClick={() => {
              onSelectNav('quests');
              onCloseMobile();
            }}
            className="mt-3 flex w-full items-center justify-between rounded-lg border border-dashed border-amber-300 bg-amber-50/70 px-2.5 py-2 text-left text-[12px] font-medium text-amber-900 hover:border-amber-500"
          >
            <span>闪念收件箱待整理</span>
            <span className="num rounded bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-900 border border-amber-300">
              {badges.inboxCount}
            </span>
          </button>
        )}
      </nav>

      {/* Active Minimized Focus Timer Strip */}
      {activeTimer && (
        <div className="mx-3 mb-2">
          <button
            onClick={onRestoreTimer}
            className="iu-pressable flex w-full items-center justify-between rounded-xl border border-zinc-900 bg-zinc-900 px-3 py-2 text-left text-white hover:bg-zinc-800"
          >
            <div className="min-w-0 pr-2">
              <div className="flex items-center gap-1.5 text-[10.5px] text-zinc-400">
                <span className={`h-1.5 w-1.5 rounded-full ${activeTimer.running ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                {activeTimer.running ? '专注计时中' : '计时已暂停'}
              </div>
              <div className="truncate text-[12px] font-medium text-white">{activeTimer.questTitle}</div>
            </div>
            <span className="num inline-flex items-center gap-1 font-mono text-[13px] font-semibold">
              <Timer className="h-3.5 w-3.5 text-zinc-400" />
              {formatTimerClock(activeTimer.displaySeconds)}
            </span>
          </button>
        </div>
      )}

      {/* Footer Backup Controls */}
      <div className="border-t border-zinc-100 px-3 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onExportBackup}
            className="iu-pressable inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white text-[11.5px] font-medium text-zinc-600 hover:border-zinc-900 hover:text-zinc-900"
          >
            <Download className="h-3.5 w-3.5" />
            导出备份
          </button>
          <label className="iu-pressable inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white text-[11.5px] font-medium text-zinc-600 hover:border-zinc-900 hover:text-zinc-900">
            <Upload className="h-3.5 w-3.5" />
            导入恢复
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:flex lg:h-screen lg:sticky lg:top-0">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#0a0a0a]/40" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}

      {/* Multi-User Switcher & Creator Modal */}
      {userModalOpen && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center bg-[#0a0a0a]/45 p-4"
          onClick={() => setUserModalOpen(false)}
        >
          <div
            className="w-full max-w-[460px] overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_12px_36px_rgba(0,0,0,0.14)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
              <div>
                <h3 className="text-[15px] font-semibold text-zinc-900">用户空间切换</h3>
                <p className="text-[11.5px] text-zinc-500">每个用户的任务、笔记、本地文档与图鉴完全独立存储</p>
              </div>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                aria-label="关闭用户切换弹窗"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[240px] overflow-y-auto p-4 space-y-2">
              {users.map((u) => {
                const isActive = u.id === activeUserId;
                return (
                  <div
                    key={u.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition ${
                      isActive
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-white hover:border-zinc-400'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!isActive) onSwitchUser(u.id);
                        setUserModalOpen(false);
                      }}
                      className="flex flex-1 items-center gap-2.5 text-left min-w-0"
                    >
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${
                          isActive ? 'bg-white text-zinc-900' : 'bg-zinc-100 text-zinc-700'
                        }`}
                      >
                        {(u.name || '用').slice(0, 1)}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-semibold">{u.name}</div>
                        <div className={`truncate text-[11px] ${isActive ? 'text-zinc-300' : 'text-zinc-500'}`}>
                          {u.title || '个人空间'}
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 text-[10.5px] font-semibold text-white">
                          <Check className="h-3 w-3" />
                          当前
                        </span>
                      ) : users.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => onDeleteUser(u.id)}
                          className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                          title="删除此用户空间"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleCreateSubmit} className="border-t border-zinc-100 bg-zinc-50 p-4 space-y-3">
              <div className="text-[12.5px] font-semibold text-zinc-900">新建用户空间</div>
              <input
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="输入新用户名称（如：我的空白主号）"
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-[13px] outline-none focus:border-zinc-900"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNewUserMode('blank')}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    newUserMode === 'blank'
                      ? 'border-zinc-900 bg-white ring-1 ring-zinc-900/10'
                      : 'border-zinc-200 bg-white/70 hover:border-zinc-400'
                  }`}
                >
                  <div className="text-[12.5px] font-semibold text-zinc-900">空白起步</div>
                  <div className="mt-0.5 text-[11px] text-zinc-500">仅保留名人名言与常用笔记分类</div>
                </button>
                <button
                  type="button"
                  onClick={() => setNewUserMode('demo')}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    newUserMode === 'demo'
                      ? 'border-zinc-900 bg-white ring-1 ring-zinc-900/10'
                      : 'border-zinc-200 bg-white/70 hover:border-zinc-400'
                  }`}
                >
                  <div className="text-[12.5px] font-semibold text-zinc-900">含示例数据</div>
                  <div className="mt-0.5 text-[11px] text-zinc-500">附带完整演示任务与笔记样例</div>
                </button>
              </div>
              <button
                type="submit"
                disabled={!newUserName.trim()}
                className="iu-pressable h-9 w-full rounded-lg bg-zinc-900 text-[13px] font-semibold text-white hover:bg-zinc-700 disabled:opacity-40"
              >
                创建并切换到新空间
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
