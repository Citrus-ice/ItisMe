import type { AppStore } from '../types';
import { getOffsetDateStr, getTodayStr } from './date';
import { isDailyCompletedToday, QUEST_TYPE_META } from './rpg';

function stripHtml(html: string): string {
  return (html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface GeneratedBriefing {
  subject: string;
  markdown: string;
  plainText: string;
  html: string;
}

export function generateBriefing(
  store: AppStore,
  scope: 'daily' | 'weekly',
  options?: { extraNote?: string; includeInbox?: boolean },
): GeneratedBriefing {
  const today = getTodayStr();
  const weekStart = getOffsetDateStr(-6);
  const titleLabel = scope === 'daily' ? '今日简报' : '本周复盘简报';
  const rangeLabel = scope === 'daily' ? today : `${weekStart} ~ ${today}`;
  const extraNote = (options?.extraNote ?? store.briefingExtraNote ?? '').trim();
  const includeInbox = options?.includeInbox ?? store.briefingIncludeInbox ?? true;

  const dailyQuests = store.quests.filter((q) => q.type === 'daily' && q.status !== 'archived');
  const dailyDoneCount = dailyQuests.filter((q) => isDailyCompletedToday(q)).length;
  const mainQuests = store.quests.filter((q) => q.type === 'main' && q.status === 'active');
  const periodicQuests = store.quests.filter((q) => q.type === 'periodic' && q.status === 'active');
  const reminders = store.quests.filter((q) => q.status === 'active' && q.reminder?.enabled);

  const relevantSessions = store.focusSessions.filter((s) =>
    scope === 'daily' ? s.date === today : s.date >= weekStart && s.date <= today,
  );
  const focusMinutes = relevantSessions.reduce((acc, s) => acc + s.minutes, 0);

  const recentSummaries = store.quests
    .flatMap((q) =>
      (q.summaryLogs || []).map((log) => ({
        questTitle: q.title,
        questType: q.type,
        date: log.date.slice(0, 10),
        durationMinutes: log.durationMinutes,
        content: log.content,
      })),
    )
    .filter((s) => (scope === 'daily' ? s.date === today : s.date >= weekStart && s.date <= today))
    .sort((a, b) => b.date.localeCompare(a.date));

  const recentPrinciples = store.mottos
    .filter((m) => m.kind === 'principle')
    .slice(0, 4);
  const pinnedMotto = store.mottos.find((m) => m.pinned) || store.mottos[0];

  const recentNotes = store.notes
    .filter((n) => (scope === 'daily' ? n.date === today : n.date >= weekStart && n.date <= today))
    .slice(0, 5);

  const impulseCount = store.inbox.filter((i) => i.isImpulse).length;

  const mdLines: string[] = [
    `# 墨迹 · ${titleLabel} (${rangeLabel})`,
    '',
    pinnedMotto ? `> 「${pinnedMotto.text}」 —— ${pinnedMotto.author}` : '',
    '',
    `## 一、核心状态`,
    `- 每日委托：${dailyDoneCount} / ${dailyQuests.length} 已完成`,
    `- ${scope === 'daily' ? '今日' : '近 7 天'}专注时长：${focusMinutes} 分钟（${relevantSessions.length} 次记录）`,
    `- 闪念收件箱：${store.inbox.length} 条待整理（其中冲动冷静池 ${impulseCount} 条）`,
    `- 连续活跃：${store.profile.streakDays} 天 · 累计 XP：${store.profile.totalXp}`,
    '',
    `## 二、主线任务推进`,
    ...(mainQuests.length
      ? mainQuests.map((q) => {
          const nextStep = q.steps.find((s) => !s.done)?.text || '已接近完成';
          return `- **${q.title}**（${q.progress}%）— 下一步：${nextStep}`;
        })
      : ['- 暂无活跃主线任务']),
    '',
    `## 三、${scope === 'daily' ? '今日' : '本周'}任务总结`,
    ...(recentSummaries.length
      ? recentSummaries.map(
          (s) => `- [${QUEST_TYPE_META[s.questType].shortLabel}] **${s.questTitle}**（${s.durationMinutes}m）：${s.content}`,
        )
      : ['- 暂未填写任务总结，记得在专注结束后用 1 句话留痕。']),
    '',
    `## 四、思考笔记与个人原则`,
    ...(recentNotes.length
      ? recentNotes.map((n) => {
          const p = stripHtml(n.sections.principle);
          return `- **${n.title}**（${n.date}）${p ? `｜原则：${p.slice(0, 80)}` : ''}`;
        })
      : ['- 当前周期暂无新笔记。']),
    '',
    ...(recentPrinciples.length
      ? [
          '### 常驻个人原则',
          ...recentPrinciples.map((p) => `- ${p.text}`),
          '',
        ]
      : []),
    `## 五、待办提醒与周期维护`,
    ...(reminders.length
      ? reminders.map((q) => `- \`${q.reminder?.time}\` [${QUEST_TYPE_META[q.type].shortLabel}] ${q.title}`)
      : ['- 暂无开启提醒的任务']),
    ...(periodicQuests.length
      ? [
          '',
          '### 周期任务一览',
          ...periodicQuests.map((q) => `- ${q.title}（${q.cycleLabel || '周期循环'} · ${q.progress}%）`),
        ]
      : []),
    ...(includeInbox && store.inbox.length > 0
      ? [
          '',
          `## 六、待整理闪念（${store.inbox.length} 条）`,
          ...store.inbox.slice(0, 10).map(
            (i) => `- ${i.isImpulse ? '[冷静24h] ' : ''}[${i.source || '闪念'}] ${i.text}`,
          ),
        ]
      : []),
    ...(extraNote
      ? [
          '',
          '## 附加笔记与今日补充',
          extraNote,
        ]
      : []),
  ];

  const markdown = mdLines.filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
  const plainText = markdown.replace(/[#>*`]/g, '');

  const html = `
    <div style="font-family:Inter,'PingFang SC','Microsoft YaHei',sans-serif;background:#f3f4f6;padding:24px;color:#18181b;line-height:1.6;">
      <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e7;border-radius:16px;padding:26px;">
        <div style="font-size:11.5px;color:#737373;letter-spacing:0.04em;text-transform:uppercase;">墨迹 · ItisMe 个人中枢</div>
        <h1 style="margin:6px 0 4px;font-size:21px;color:#111111;">${escapeHtml(titleLabel)}</h1>
        <div style="font-size:12.5px;color:#737373;margin-bottom:18px;">周期：${escapeHtml(rangeLabel)}</div>

        ${
          pinnedMotto
            ? `<div style="background:#0e0e11;color:#ffffff;border-radius:12px;padding:16px 18px;margin-bottom:20px;">
                 <div style="font-size:14.5px;line-height:1.65;">「${escapeHtml(pinnedMotto.text)}」</div>
                 <div style="font-size:12px;color:#a1a1aa;margin-top:6px;">—— ${escapeHtml(pinnedMotto.author)}</div>
               </div>`
            : ''
        }

        <table style="width:100%;border-collapse:separate;border-spacing:8px 0;margin:0 -8px 18px;">
          <tr>
            <td style="width:33%;background:#fafafa;border:1px solid #e4e4e7;border-radius:10px;padding:12px;">
              <div style="font-size:11px;color:#737373;">每日委托</div>
              <div style="font-size:19px;font-weight:700;color:#111111;margin-top:2px;">${dailyDoneCount} / ${dailyQuests.length}</div>
            </td>
            <td style="width:33%;background:#fafafa;border:1px solid #e4e4e7;border-radius:10px;padding:12px;">
              <div style="font-size:11px;color:#737373;">专注时长</div>
              <div style="font-size:19px;font-weight:700;color:#111111;margin-top:2px;">${focusMinutes} 分钟</div>
            </td>
            <td style="width:33%;background:#fafafa;border:1px solid #e4e4e7;border-radius:10px;padding:12px;">
              <div style="font-size:11px;color:#737373;">待处理闪念</div>
              <div style="font-size:19px;font-weight:700;color:#111111;margin-top:2px;">${store.inbox.length} 条</div>
            </td>
          </tr>
        </table>

        <h3 style="font-size:14px;color:#111111;margin:18px 0 8px;border-bottom:1px solid #f4f4f5;padding-bottom:6px;">主线推进</h3>
        <ul style="margin:0;padding-left:18px;font-size:13px;color:#3f3f46;">
          ${
            mainQuests
              .map(
                (q) =>
                  `<li style="margin:5px 0;"><strong>${escapeHtml(q.title)}</strong> <span style="color:#2563eb;font-weight:600;">${q.progress}%</span><br/><span style="color:#737373;font-size:12px;">下一步：${escapeHtml(q.steps.find((s) => !s.done)?.text || '准备收尾归档')}</span></li>`,
              )
              .join('') || '<li>暂无活跃主线</li>'
          }
        </ul>

        <h3 style="font-size:14px;color:#111111;margin:18px 0 8px;border-bottom:1px solid #f4f4f5;padding-bottom:6px;">任务总结记录</h3>
        <ul style="margin:0;padding-left:18px;font-size:13px;color:#3f3f46;">
          ${
            recentSummaries
              .map(
                (s) =>
                  `<li style="margin:5px 0;"><strong>${escapeHtml(s.questTitle)}</strong>（${s.durationMinutes}m）：${escapeHtml(s.content)}</li>`,
              )
              .join('') || '<li style="color:#737373;">暂未填写总结</li>'
          }
        </ul>

        ${
          recentPrinciples.length
            ? `<h3 style="font-size:14px;color:#111111;margin:18px 0 8px;border-bottom:1px solid #f4f4f5;padding-bottom:6px;">个人原则提醒</h3>
               <ul style="margin:0;padding-left:18px;font-size:13px;color:#3f3f46;">
                 ${recentPrinciples.map((p) => `<li style="margin:4px 0;">${escapeHtml(p.text)}</li>`).join('')}
               </ul>`
            : ''
        }

        <h3 style="font-size:14px;color:#111111;margin:18px 0 8px;border-bottom:1px solid #f4f4f5;padding-bottom:6px;">活跃提醒</h3>
        <ul style="margin:0;padding-left:18px;font-size:13px;color:#3f3f46;">
          ${
            reminders
              .map(
                (q) =>
                  `<li style="margin:4px 0;"><code style="background:#f4f4f5;padding:1px 5px;border-radius:4px;font-size:12px;">${escapeHtml(q.reminder?.time || '')}</code> ${escapeHtml(q.title)}</li>`,
              )
              .join('') || '<li style="color:#737373;">暂无开启提醒的任务</li>'
          }
        </ul>

        ${
          includeInbox && store.inbox.length > 0
            ? `<h3 style="font-size:14px;color:#111111;margin:18px 0 8px;border-bottom:1px solid #f4f4f5;padding-bottom:6px;">待整理闪念 (${store.inbox.length})</h3>
               <ul style="margin:0;padding-left:18px;font-size:13px;color:#3f3f46;">
                 ${store.inbox
                   .slice(0, 10)
                   .map(
                     (i) =>
                       `<li style="margin:4px 0;">${i.isImpulse ? '<span style="color:#1d4ed8;font-weight:600;">[冷静24h]</span> ' : ''}<strong>[${escapeHtml(i.source || '闪念')}]</strong> ${escapeHtml(i.text)}</li>`,
                   )
                   .join('')}
               </ul>`
            : ''
        }

        ${
          extraNote
            ? `<div style="margin-top:18px;padding:12px 14px;background:#fffbeb;border:1px solid #fde68a;border-left:3px solid #d97706;border-radius:10px;font-size:13px;color:#78350f;">
                 <div style="font-weight:600;margin-bottom:4px;">附加笔记与今日补充</div>
                 <div>${escapeHtml(extraNote).replace(/\n/g, '<br/>')}</div>
               </div>`
            : ''
        }

        <div style="margin-top:22px;padding-top:12px;border-top:1px solid #f4f4f5;font-size:11.5px;color:#a1a1aa;">
          由本地 墨迹 (ItisMe) 生成并发送 · 大脑负责思考，记录交给系统。
        </div>
      </div>
    </div>
  `;

  return {
    subject: `墨迹 · ${titleLabel} (${rangeLabel})`,
    markdown,
    plainText,
    html,
  };
}
