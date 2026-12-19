import { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  Mail,
  Copy,
  Send,
  Volume2,
  Clock,
  CheckCircle2,
  ExternalLink,
  Sparkles,
  Cloud,
  MessageSquare,
  Globe,
  BarChart3,
  Eye,
  Code,
  Snowflake,
  Plus,
  RefreshCw,
} from 'lucide-react';
import type { AppStore, EmailConfig } from '../../types';
import { generateBriefing } from '../../utils/briefing';
import { fetchEmailConfig, saveEmailConfig, sendEmailBriefing } from '../../api/client';
import { playSoftChime } from '../../hooks/useReminderEngine';
import { QUEST_TYPE_META } from '../../utils/rpg';
import { RichMarkdownCard } from '../common/RichMarkdownCard';

interface RemindersBriefingViewProps {
  store: AppStore;
  onToggleQuestReminder: (questId: string, enabled: boolean, time?: string) => void;
  onUpdateBriefingExtraNote: (text: string) => void;
  onToggleBriefingIncludeInbox: (include: boolean) => void;
  onAddInbox: (payload: { text: string; source: string; tag: string; isImpulse: boolean }) => void;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestPermission: () => void;
  onNotify: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

const SMTP_PRESETS = [
  { label: 'QQ 邮箱', host: 'smtp.qq.com', port: 465, secure: true },
  { label: '163 邮箱', host: 'smtp.163.com', port: 465, secure: true },
  { label: 'Gmail', host: 'smtp.gmail.com', port: 465, secure: true },
];

const ROADMAP_ITEMS = [
  {
    icon: Sparkles,
    title: 'AI 自动整理收件箱与笔记提炼',
    desc: '自动识别闪念归属分类、去重合并、从长文中提炼四段思考草稿与行动原则。',
  },
  {
    icon: MessageSquare,
    title: '微信消息 / 收藏夹一键捕获',
    desc: '打通移动端碎片输入入口，彻底替代「微信文件传输助手」。',
  },
  {
    icon: Globe,
    title: '浏览器网页剪藏插件',
    desc: '冲浪时一键截取文章精华与链接，直接落入「网络冲浪」笔记分类。',
  },
  {
    icon: Cloud,
    title: '多端云同步与离线加密备份',
    desc: '在电脑与手机之间实时同步任务、专注计时与个人图鉴。',
  },
  {
    icon: BarChart3,
    title: '长周期精力曲线与习惯热力图',
    desc: '结合专注时长、作息与任务总结，发现自己最清醒的黄金时段。',
  },
];

export function RemindersBriefingView({
  store,
  onToggleQuestReminder,
  onUpdateBriefingExtraNote,
  onToggleBriefingIncludeInbox,
  onAddInbox,
  notificationPermission,
  onRequestPermission,
  onNotify,
}: RemindersBriefingViewProps) {
  const [scope, setScope] = useState<'daily' | 'weekly'>('daily');
  const [previewMode, setPreviewMode] = useState<'card' | 'raw'>('card');
  const [quickInboxText, setQuickInboxText] = useState('');
  const [quickInboxImpulse, setQuickInboxImpulse] = useState(false);

  const [cfg, setCfg] = useState<EmailConfig>({
    host: '',
    port: 465,
    secure: true,
    user: '',
    hasPassword: false,
    pass: '',
    fromName: '墨迹 ItisMe 简报助手',
    to: '',
    autoSendEnabled: false,
    autoSendTime: '21:30',
    lastSentDate: '',
  });
  const [savingCfg, setSavingCfg] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    fetchEmailConfig()
      .then((res) => setCfg((prev) => ({ ...prev, ...res, pass: '' })))
      .catch(() => {
        // offline fallback silently
      });
  }, []);

  const includeInbox = store.briefingIncludeInbox !== false;
  const extraNote = store.briefingExtraNote || '';

  const briefing = useMemo(
    () => generateBriefing(store, scope, { extraNote, includeInbox }),
    [store, scope, extraNote, includeInbox],
  );
  const reminderQuests = useMemo(
    () => store.quests.filter((q) => q.status === 'active'),
    [store.quests],
  );

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(briefing.markdown);
      onNotify('简报 Markdown 已复制到剪贴板', 'success');
    } catch {
      onNotify('复制失败，请手动选中复制', 'error');
    }
  };

  const handleSaveCfg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      const saved = await saveEmailConfig(cfg);
      setCfg((prev) => ({ ...prev, ...saved, pass: '' }));
      onNotify('SMTP 与自动简报配置已保存至本地', 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : '保存失败', 'error');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleSendNow = async () => {
    setSending(true);
    try {
      await sendEmailBriefing({
        to: cfg.to,
        subject: briefing.subject,
        html: briefing.html,
        text: briefing.plainText,
        host: cfg.host,
        port: cfg.port,
        secure: cfg.secure,
        user: cfg.user,
        pass: cfg.pass || undefined,
        fromName: cfg.fromName,
      });
      onNotify(`简报已发送至 ${cfg.to || cfg.user}`, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : '发送失败', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleQuickAddInbox = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInboxText.trim()) return;
    onAddInbox({
      text: quickInboxText.trim(),
      source: quickInboxImpulse ? '冲动念头' : '简报补充',
      tag: quickInboxImpulse ? '冲动冷静' : '闪念',
      isImpulse: quickInboxImpulse,
    });
    setQuickInboxText('');
    setQuickInboxImpulse(false);
  };

  const mailtoUrl = `mailto:${encodeURIComponent(cfg.to || '')}?subject=${encodeURIComponent(briefing.subject)}&body=${encodeURIComponent(briefing.plainText.slice(0, 1600))}`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Auto-generated Briefing Preview + Extra Note + Quick Flash Thought */}
        <div className="space-y-4 xl:col-span-7">
          <section className="iu-panel p-4 md:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-zinc-700" />
                <h2 className="text-[14.5px] font-semibold text-zinc-900">自动简报预览与发送</h2>
                <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                  <RefreshCw className="h-2.5 w-2.5" />
                  实时自动汇总
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5">
                  <button
                    onClick={() => setScope('daily')}
                    className={`rounded-[5px] px-2.5 py-1 text-[12px] font-medium ${
                      scope === 'daily' ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500'
                    }`}
                  >
                    今日简报
                  </button>
                  <button
                    onClick={() => setScope('weekly')}
                    className={`rounded-[5px] px-2.5 py-1 text-[12px] font-medium ${
                      scope === 'weekly' ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500'
                    }`}
                  >
                    本周复盘
                  </button>
                </div>

                <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5">
                  <button
                    onClick={() => setPreviewMode('card')}
                    className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-1 text-[11.5px] font-medium ${
                      previewMode === 'card' ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500'
                    }`}
                  >
                    <Eye className="h-3 w-3" />
                    精排
                  </button>
                  <button
                    onClick={() => setPreviewMode('raw')}
                    className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-1 text-[11.5px] font-medium ${
                      previewMode === 'raw' ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500'
                    }`}
                  >
                    <Code className="h-3 w-3" />
                    源码
                  </button>
                </div>
              </div>
            </div>

            {/* Data Sources Confirmation Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-2 text-[11.5px] text-zinc-600">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium text-zinc-700">自动采集自：</span>
                <span className="rounded bg-white border border-zinc-200 px-1.5 py-0.5">任务与进度</span>
                <span className="rounded bg-white border border-zinc-200 px-1.5 py-0.5">专注时长</span>
                <span className="rounded bg-white border border-zinc-200 px-1.5 py-0.5">任务总结</span>
                <span className="rounded bg-white border border-zinc-200 px-1.5 py-0.5">笔记与原则</span>
                <span className="rounded bg-white border border-zinc-200 px-1.5 py-0.5">定时提醒</span>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-zinc-700">
                <input
                  type="checkbox"
                  checked={includeInbox}
                  onChange={(e) => onToggleBriefingIncludeInbox(e.target.checked)}
                  className="h-3.5 w-3.5 accent-zinc-900"
                />
                附带待处理闪念 ({store.inbox.length})
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleSendNow}
                disabled={sending}
                className="iu-pressable inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-[12.5px] font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {sending ? '发送中…' : '立即发送邮件简报'}
              </button>
              <button
                onClick={handleCopyMarkdown}
                className="iu-pressable inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-[12.5px] font-medium text-zinc-700 hover:border-zinc-900"
              >
                <Copy className="h-3.5 w-3.5" />
                复制 Markdown
              </button>
              <a
                href={mailtoUrl}
                className="iu-pressable inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-[12.5px] font-medium text-zinc-700 hover:border-zinc-900"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                系统邮件客户端打开
              </a>
            </div>

            {/* Extra Note + Quick Flash Thought inside Briefing */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-amber-200/90 bg-amber-50/45 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[12px] font-semibold text-amber-900">
                  <span>简报附加笔记 / 今日补充</span>
                  <span className="text-[10.5px] font-normal text-amber-700">实时写入简报与邮件</span>
                </div>
                <textarea
                  rows={2}
                  value={extraNote}
                  onChange={(e) => onUpdateBriefingExtraNote(e.target.value)}
                  placeholder="想在今天的简报里额外提醒自己一句什么？"
                  className="w-full resize-none rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-[12.5px] text-zinc-800 outline-none focus:border-zinc-900"
                />
              </div>

              <form onSubmit={handleQuickAddInbox} className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[12px] font-semibold text-zinc-800">
                  <span>随手补充一条闪念</span>
                  <button
                    type="button"
                    onClick={() => setQuickInboxImpulse((v) => !v)}
                    className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium border ${
                      quickInboxImpulse
                        ? 'border-blue-200 bg-blue-50 text-blue-700'
                        : 'border-zinc-200 bg-white text-zinc-500'
                    }`}
                  >
                    <Snowflake className="h-2.5 w-2.5" />
                    冷静24h
                  </button>
                </div>
                <div className="flex gap-1.5">
                  <input
                    value={quickInboxText}
                    onChange={(e) => setQuickInboxText(e.target.value)}
                    placeholder="复盘时冒出的新念头…"
                    className="h-[52px] flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[12.5px] outline-none focus:border-zinc-900"
                  />
                  <button
                    type="submit"
                    disabled={!quickInboxText.trim()}
                    className="iu-pressable inline-flex h-[52px] w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-zinc-900 text-[10.5px] font-semibold text-white hover:bg-zinc-700 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    添加
                  </button>
                </div>
              </form>
            </div>

            {/* CardCraft-Enhanced Markdown Briefing Preview */}
            <div className="rounded-xl border border-zinc-200/80 bg-[#fafafa] p-3.5">
              <RichMarkdownCard
                markdown={briefing.markdown}
                plainRaw={previewMode === 'raw'}
                badge={scope === 'daily' ? '今日简报' : '本周复盘'}
                meta={briefing.subject}
                footerLeft="墨迹 · 自动汇总简报"
                footerRight="CardCraft 排版"
                terminalPath={`~/briefing/${scope}.md`}
                defaultTheme="apple"
              />
            </div>
          </section>

          {/* Task Reminders Manager */}
          <section className="iu-panel p-4 md:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-zinc-700" />
                <h2 className="text-[14.5px] font-semibold text-zinc-900">任务定时提醒管理</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    playSoftChime();
                    onNotify('已播放提示音预览', 'default');
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-[11.5px] text-zinc-600 hover:border-zinc-900"
                >
                  <Volume2 className="h-3 w-3" />
                  试听提示音
                </button>
                {notificationPermission !== 'granted' ? (
                  <button
                    onClick={onRequestPermission}
                    className="h-7 rounded-md bg-zinc-900 px-2.5 text-[11.5px] font-semibold text-white hover:bg-zinc-700"
                  >
                    开启桌面通知
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    桌面通知已就绪
                  </span>
                )}
              </div>
            </div>

            <div className="divide-y divide-zinc-100 max-h-[320px] overflow-y-auto">
              {reminderQuests.length === 0 ? (
                <div className="py-6 text-center text-[12.5px] text-zinc-400">暂无活跃任务可设置提醒</div>
              ) : (
                reminderQuests.map((q) => {
                  const enabled = Boolean(q.reminder?.enabled);
                  return (
                    <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${QUEST_TYPE_META[q.type].badgeClass}`}>
                          {QUEST_TYPE_META[q.type].shortLabel}
                        </span>
                        <span className="truncate text-[13px] font-medium text-zinc-800">{q.title}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="time"
                          value={q.reminder?.time || '20:00'}
                          onChange={(e) => onToggleQuestReminder(q.id, true, e.target.value)}
                          className="num h-7 rounded-md border border-zinc-200 bg-zinc-50 px-1.5 text-[11.5px] outline-none focus:border-zinc-900"
                        />
                        <button
                          onClick={() => onToggleQuestReminder(q.id, !enabled, q.reminder?.time || '20:00')}
                          className={`relative h-5 w-9 rounded-full transition ${enabled ? 'bg-zinc-900' : 'bg-zinc-300'}`}
                          aria-label="开关提醒"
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
        </div>

        {/* Right: SMTP Config + Roadmap */}
        <div className="space-y-4 xl:col-span-5">
          <form onSubmit={handleSaveCfg} className="iu-panel p-4 md:p-5 space-y-3.5">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h2 className="text-[14.5px] font-semibold text-zinc-900">SMTP 发信与定时配置</h2>
              <div className="flex gap-1">
                {SMTP_PRESETS.map((p) => (
                  <button
                    type="button"
                    key={p.label}
                    onClick={() => setCfg((prev) => ({ ...prev, host: p.host, port: p.port, secure: p.secure }))}
                    className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-600 hover:border-zinc-900 hover:text-zinc-900"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="mb-1 block text-[11.5px] font-medium text-zinc-600">SMTP 服务器</label>
                <input
                  value={cfg.host}
                  onChange={(e) => setCfg((prev) => ({ ...prev, host: e.target.value }))}
                  placeholder="smtp.qq.com"
                  className="h-8.5 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12.5px] outline-none focus:border-zinc-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-medium text-zinc-600">端口</label>
                <input
                  type="number"
                  value={cfg.port}
                  onChange={(e) => setCfg((prev) => ({ ...prev, port: Number(e.target.value) }))}
                  className="num h-8.5 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12.5px] outline-none focus:border-zinc-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11.5px] font-medium text-zinc-600">发件邮箱账号</label>
                <input
                  value={cfg.user}
                  onChange={(e) => setCfg((prev) => ({ ...prev, user: e.target.value }))}
                  placeholder="name@qq.com"
                  className="h-8.5 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12.5px] outline-none focus:border-zinc-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-medium text-zinc-600">
                  SMTP 授权码 {cfg.hasPassword && <span className="text-emerald-700">(已保存)</span>}
                </label>
                <input
                  type="password"
                  value={cfg.pass || ''}
                  onChange={(e) => setCfg((prev) => ({ ...prev, pass: e.target.value }))}
                  placeholder={cfg.hasPassword ? '留空保持原授权码' : '填写邮箱授权码'}
                  className="h-8.5 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12.5px] outline-none focus:border-zinc-900"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-zinc-600">接收简报的目标邮箱</label>
              <input
                value={cfg.to}
                onChange={(e) => setCfg((prev) => ({ ...prev, to: e.target.value }))}
                placeholder="接收提醒的邮箱地址"
                className="h-8.5 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12.5px] outline-none focus:border-zinc-900"
              />
            </div>

            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-zinc-500" />
                <div>
                  <div className="text-[12px] font-medium text-zinc-900">本地服务运行时每日自动发送</div>
                  <div className="text-[11px] text-zinc-500">每天指定时间自动编译今日简报发出</div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="time"
                  value={cfg.autoSendTime}
                  onChange={(e) => setCfg((prev) => ({ ...prev, autoSendTime: e.target.value }))}
                  className="num h-7 rounded-md border border-zinc-200 bg-white px-1.5 text-[11.5px]"
                />
                <button
                  type="button"
                  onClick={() => setCfg((prev) => ({ ...prev, autoSendEnabled: !prev.autoSendEnabled }))}
                  className={`relative h-5 w-9 rounded-full transition ${cfg.autoSendEnabled ? 'bg-zinc-900' : 'bg-zinc-300'}`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition ${
                      cfg.autoSendEnabled ? 'left-[18px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-zinc-400">配置仅保存在本机 data/config.json，不上传第三方</span>
              <button
                type="submit"
                disabled={savingCfg}
                className="iu-pressable h-8.5 rounded-lg bg-zinc-900 px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
              >
                {savingCfg ? '保存中…' : '保存配置'}
              </button>
            </div>
          </form>

          {/* Roadmap clearly marked 有待开发 */}
          <section className="iu-panel p-4 md:p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h2 className="text-[14.5px] font-semibold text-zinc-900">演进路线图</h2>
              <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-800">
                有待开发
              </span>
            </div>
            <div className="space-y-2.5">
              {ROADMAP_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="iu-subtle flex items-start gap-3 p-3">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-semibold text-zinc-900">{item.title}</span>
                        <span className="shrink-0 rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
                          有待开发
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-zinc-500">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
