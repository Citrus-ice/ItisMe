import fs from 'node:fs';
import path from 'node:path';

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getOffsetDateStr(offsetDays) {
  const now = new Date();
  now.setDate(now.getDate() + offsetDays);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const SAMPLE_MD_CONTENT = `# 个人知识整理与信息降噪指南

> 目标：把大脑从「记忆仓库」还原为「思考处理器」。

## 一、为什么我们总是觉得脑力不足？

1. **未闭合的回路**：想到一件事却没有记下来，大脑会反复在后台提醒你。
2. **输入过载、输出过少**：刷了大量资讯、收藏夹越来越满，却很少提炼出可复用的原则。
3. **启动摩擦过大**：面对「写论文」「学完一门课」这种大任务，大脑只会选择逃避和刷手机。

## 二、墨迹的五步信息流

- **捕获（Inbox）**：任何闪念、链接、冲动购物想法先丢进收件箱，不打断当前专注。
- **冷静（Buffer）**：对于「想买的东西 / 想开的新坑」，先放进冷静清单 48 小时。
- **分解（Quest）**：转成每日委托 / 主线任务 / 周期任务，写清「只需先做 2 分钟的那一步」。
- **提炼（Note）**：用 \`起因 → 发散 → 结论 → 原则\` 四段式结构把零散信息固化为可复用认知。
- **回响（Motto & Briefing）**：提取出的个人原则推送到主页座右铭轮播，并在每日邮件简报里温习。

## 三、今日行动清单

- [ ] 清空今日 4 项每日委托
- [ ] 对 1 条积压的闪念做分类处理
- [ ] 启动一次 2 分钟微专注，打破拖延惯性
`;

export const CURATED_QUOTES = [
  {
    id: 'q-quote-1',
    text: '我们受苦更多是因为想象，而不是因为现实。',
    author: '塞涅卡 · Seneca',
    kind: 'quote',
    pinned: true,
    tag: '内耗',
  },
  {
    id: 'q-quote-2',
    text: '你拥有对心智的控制权，而非对外界事件。意识到这一点，你便拥有力量。',
    author: '马可·奥勒留 · 《沉思录》',
    kind: 'quote',
    pinned: false,
    tag: '掌控感',
  },
  {
    id: 'q-quote-3',
    text: '破山中贼易，破心中贼难。知行合一，重在事上磨练。',
    author: '王阳明',
    kind: 'quote',
    pinned: false,
    tag: '行动',
  },
  {
    id: 'q-quote-4',
    text: '把问题写清楚，就已经解决了一半。',
    author: '查理·芒格',
    kind: 'quote',
    pinned: false,
    tag: '思考',
  },
  {
    id: 'q-quote-5',
    text: '凡事预则立，不预则废；物来顺应，未来不迎，当时不杂，既过不恋。',
    author: '曾国藩',
    kind: 'quote',
    pinned: false,
    tag: '专注',
  },
  {
    id: 'q-quote-6',
    text: '如果你不能用简单的话向别人解释清楚，说明你自己还没真正理解。',
    author: '理查德·费曼',
    kind: 'quote',
    pinned: false,
    tag: '学习',
  },
  {
    id: 'q-quote-7',
    text: '渴望是一份你与自己签下的合同：在得到想要的东西之前，你不允许自己快乐。',
    author: '纳瓦尔 · Naval',
    kind: 'quote',
    pinned: false,
    tag: '欲望管理',
  },
  {
    id: 'q-quote-8',
    text: '种一棵树最好的时间是十年前，其次是现在。',
    author: '谚语',
    kind: 'quote',
    pinned: false,
    tag: '开始',
  },
  {
    id: 'q-quote-9',
    text: '自律不是靠咬牙硬扛，而是靠清晰的路线和更低的启动门槛。',
    author: '系统设计',
    kind: 'quote',
    pinned: false,
    tag: '系统',
  },
];

export const DEFAULT_NOTE_CATEGORIES = [
  {
    id: 'cat-study',
    name: '学习',
    children: [
      { id: 'sub-code', name: '编程技术' },
      { id: 'sub-english', name: '英语与阅读' },
      { id: 'sub-method', name: '方法论' },
    ],
  },
  {
    id: 'cat-play',
    name: '玩乐',
    children: [
      { id: 'sub-game', name: '游戏评测' },
      { id: 'sub-media', name: '影视音乐' },
      { id: 'sub-hobby', name: '兴趣探索' },
    ],
  },
  {
    id: 'cat-life',
    name: '生活与自律',
    children: [
      { id: 'sub-sport', name: '运动健康' },
      { id: 'sub-journal', name: '日记复盘' },
      { id: 'sub-desire', name: '欲望控制' },
    ],
  },
  {
    id: 'cat-surf',
    name: '网络冲浪',
    children: [
      { id: 'sub-excerpt', name: '优质摘录' },
      { id: 'sub-spark', name: '碎片灵感' },
    ],
  },
];

export function createBlankStore(name = '新用户') {
  const today = getTodayStr();
  return {
    version: 1,
    profile: {
      name: String(name || '新用户').trim() || '新用户',
      title: '全新秩序 · 空白起步',
      totalXp: 0,
      streakDays: 0,
      lastActiveDate: today,
      soundEnabled: true,
    },
    mottos: CURATED_QUOTES.map((q) => ({
      ...q,
      createdAt: `${today}T09:00:00`,
    })),
    quests: [],
    inbox: [],
    noteCategories: DEFAULT_NOTE_CATEGORIES.map((c) => ({
      ...c,
      children: c.children.map((sub) => ({ ...sub })),
    })),
    notes: [],
    localFiles: [],
    vaultItems: [],
    focusSessions: [],
    scratchpad: '',
    briefingExtraNote: '',
    briefingIncludeInbox: true,
  };
}

export function createSeedStore(uploadsDir, name = '旅行者') {
  const today = getTodayStr();
  const yesterday = getOffsetDateStr(-1);
  const twoDaysAgo = getOffsetDateStr(-2);
  const threeDaysAgo = getOffsetDateStr(-3);
  const fourDaysAgo = getOffsetDateStr(-4);
  const fiveDaysAgo = getOffsetDateStr(-5);
  const sixDaysAgo = getOffsetDateStr(-6);

  const sampleFileId = 'file-seed-guide';
  const sampleStoredName = `${sampleFileId}.md`;
  let sampleSize = Buffer.byteLength(SAMPLE_MD_CONTENT, 'utf8');

  if (uploadsDir) {
    fs.mkdirSync(uploadsDir, { recursive: true });
    const fullPath = path.join(uploadsDir, sampleStoredName);
    if (!fs.existsSync(fullPath)) {
      fs.writeFileSync(fullPath, SAMPLE_MD_CONTENT, 'utf8');
    }
    sampleSize = fs.statSync(fullPath).size;
  }

  return {
    version: 1,
    profile: {
      name: String(name || '旅行者').trim() || '旅行者',
      title: '秩序重建中 · 清醒行动派',
      totalXp: 1420,
      streakDays: 6,
      lastActiveDate: today,
      soundEnabled: true,
    },
    mottos: [
      {
        id: 'm-1',
        text: '我们受苦更多是因为想象，而不是因为现实。',
        author: '塞涅卡 · Seneca',
        kind: 'quote',
        pinned: true,
        tag: '内耗',
        createdAt: `${twoDaysAgo}T09:00:00`,
      },
      {
        id: 'm-2',
        text: '大脑宕机时，不思考全局，只执行清单上最小的那一步。',
        author: '个人原则',
        kind: 'principle',
        pinned: true,
        tag: '启动',
        createdAt: `${today}T08:30:00`,
      },
      {
        id: 'm-3',
        text: '你拥有对心智的控制权，而非对外界事件。意识到这一点，你便拥有力量。',
        author: '马可·奥勒留 · 《沉思录》',
        kind: 'quote',
        pinned: false,
        tag: '掌控感',
        createdAt: `${threeDaysAgo}T09:00:00`,
      },
      {
        id: 'm-4',
        text: '破山中贼易，破心中贼难。知行合一，重在事上磨练。',
        author: '王阳明',
        kind: 'quote',
        pinned: false,
        tag: '行动',
        createdAt: `${threeDaysAgo}T09:00:00`,
      },
      {
        id: 'm-5',
        text: '所有想立刻买的东西、想立刻刷的视频，先丢进「冲动冷静池」等 24 小时。',
        author: '个人原则',
        kind: 'principle',
        pinned: false,
        tag: '克制',
        createdAt: `${yesterday}T21:15:00`,
      },
      {
        id: 'm-6',
        text: '把问题写清楚，就已经解决了一半。',
        author: '查理·芒格',
        kind: 'quote',
        pinned: false,
        tag: '思考',
        createdAt: `${fourDaysAgo}T09:00:00`,
      },
      {
        id: 'm-7',
        text: '凡事预则立，不预则废；物来顺应，未来不迎，当时不杂，既过不恋。',
        author: '曾国藩',
        kind: 'quote',
        pinned: false,
        tag: '专注',
        createdAt: `${fourDaysAgo}T09:00:00`,
      },
      {
        id: 'm-8',
        text: '如果你不能用简单的话向别人解释清楚，说明你自己还没真正理解。',
        author: '理查德·费曼',
        kind: 'quote',
        pinned: false,
        tag: '学习',
        createdAt: `${fiveDaysAgo}T09:00:00`,
      },
      {
        id: 'm-9',
        text: '灵感和焦虑都不要留在脑子里过夜，用 1 分钟写下来再关机。',
        author: '个人原则',
        kind: 'principle',
        pinned: false,
        tag: '降噪',
        createdAt: `${yesterday}T23:10:00`,
      },
      {
        id: 'm-10',
        text: '渴望是一份你与自己签下的合同：在得到想要的东西之前，你不允许自己快乐。',
        author: '纳瓦尔 · Naval',
        kind: 'quote',
        pinned: false,
        tag: '欲望管理',
        createdAt: `${fiveDaysAgo}T09:00:00`,
      },
      {
        id: 'm-11',
        text: '种一棵树最好的时间是十年前，其次是现在。',
        author: '谚语',
        kind: 'quote',
        pinned: false,
        tag: '开始',
        createdAt: `${sixDaysAgo}T09:00:00`,
      },
      {
        id: 'm-12',
        text: '自律不是靠咬牙硬扛，而是靠清晰的路线和更低的启动门槛。',
        author: '系统设计',
        kind: 'quote',
        pinned: false,
        tag: '系统',
        createdAt: `${sixDaysAgo}T09:00:00`,
      },
      {
        id: 'm-13',
        text: '每天不需要完美完成 10 件事，只要稳住 4 项每日委托，节奏就不会断。',
        author: '个人原则',
        kind: 'principle',
        pinned: false,
        tag: '节奏',
        createdAt: `${twoDaysAgo}T10:00:00`,
      },
    ],
    quests: [
      {
        id: 'q-daily-1',
        title: '晨间清脑与今日目标确认',
        description: '花 5 分钟写下今天最想推进的一件事，避免一睁眼就陷入信息流。',
        type: 'daily',
        priority: 'high',
        status: 'active',
        xpReward: 40,
        progress: 100,
        tags: ['习惯', '清晰'],
        steps: [
          { id: 's-d1-1', text: '浏览今日座右铭与未完成主线', done: true },
          { id: 's-d1-2', text: '选定今天最优先的 1 个行动微步', done: true },
        ],
        reminder: { enabled: true, time: '09:00', mode: 'daily' },
        estimatedMinutes: 10,
        trackedMinutes: 12,
        lastCompletedDate: today,
        summaryLogs: [
          {
            id: 'sl-1',
            date: `${today}T09:12:00`,
            durationMinutes: 12,
            content: '明确了今天要先推进知识库架构整理，关掉了两个分散注意力的标签页。',
          },
        ],
        createdAt: `${sixDaysAgo}T08:00:00`,
      },
      {
        id: 'q-daily-2',
        title: '核心深度学习 45 分钟（无手机）',
        description: '手机放到视线之外，只打开与当前主题直接相关的资料。',
        type: 'daily',
        priority: 'high',
        status: 'active',
        xpReward: 60,
        progress: 50,
        tags: ['学习', '专注'],
        steps: [
          { id: 's-d2-1', text: '先做 2 分钟微启动，打开学习资料', done: true },
          { id: 's-d2-2', text: '完成至少 1 轮 25 分钟深度专注', done: false },
          { id: 's-d2-3', text: '用 3 句话写下本次学习总结', done: false },
        ],
        reminder: { enabled: true, time: '20:30', mode: 'daily' },
        estimatedMinutes: 45,
        trackedMinutes: 25,
        summaryLogs: [
          {
            id: 'sl-2',
            date: `${yesterday}T21:20:00`,
            durationMinutes: 45,
            content: '阅读了两节系统设计笔记，比纯看视频记忆深刻很多。',
          },
        ],
        createdAt: `${sixDaysAgo}T08:00:00`,
      },
      {
        id: 'q-daily-3',
        title: '身体激活与运动 30 分钟',
        description: '跑步、力量训练或拉伸均可，关键是不中断身体正反馈。',
        type: 'daily',
        priority: 'medium',
        status: 'active',
        xpReward: 50,
        progress: 0,
        tags: ['运动', '健康'],
        steps: [
          { id: 's-d3-1', text: '换好运动装备并热身 3 分钟', done: false },
          { id: 's-d3-2', text: '完成 25 分钟核心锻炼/慢跑', done: false },
        ],
        reminder: { enabled: true, time: '18:30', mode: 'daily' },
        estimatedMinutes: 30,
        trackedMinutes: 0,
        summaryLogs: [],
        createdAt: `${sixDaysAgo}T08:00:00`,
      },
      {
        id: 'q-daily-4',
        title: '睡前清空大脑与明日总结',
        description: '把脑子里残余的念头、欲望和明天要做的第一步全部卸载到墨迹里。',
        type: 'daily',
        priority: 'medium',
        status: 'active',
        xpReward: 40,
        progress: 0,
        tags: ['复盘', '睡眠'],
        steps: [
          { id: 's-d4-1', text: '处理收件箱中的新想法', done: false },
          { id: 's-d4-2', text: '写 1 句今日总结与 1 句明日提醒', done: false },
        ],
        reminder: { enabled: true, time: '22:45', mode: 'daily' },
        estimatedMinutes: 15,
        trackedMinutes: 0,
        summaryLogs: [],
        createdAt: `${sixDaysAgo}T08:00:00`,
      },
      {
        id: 'q-main-1',
        title: '建立可复用的个人知识与任务系统',
        description: '彻底告别微信文件传输助手和散落桌面的 txt 文档，让信息可检索、可沉淀。',
        type: 'main',
        priority: 'high',
        status: 'active',
        xpReward: 300,
        progress: 50,
        tags: ['系统', '效率'],
        steps: [
          { id: 's-m1-1', text: '梳理日常任务类型（每日/主线/周期/支线）', done: true },
          { id: 's-m1-2', text: '确定笔记 4 段式结构与两级分类目录', done: true },
          { id: 's-m1-3', text: '导入 3 份历史散落的 txt/md 本地文档', done: false },
          { id: 's-m1-4', text: '配置每日邮件简报并试运行一周', done: false },
        ],
        reminder: { enabled: true, time: '14:00', mode: 'daily' },
        estimatedMinutes: 180,
        trackedMinutes: 95,
        summaryLogs: [
          {
            id: 'sl-3',
            date: `${twoDaysAgo}T16:40:00`,
            durationMinutes: 50,
            content: '确定了学习/玩乐/生活/冲浪四大一级分类，终于不再纠结放哪了。',
          },
          {
            id: 'sl-4',
            date: `${today}T10:30:00`,
            durationMinutes: 45,
            content: '搭好了个人图鉴的几个核心维度，准备把待读书单逐步迁进来。',
          },
        ],
        createdAt: `${fiveDaysAgo}T10:00:00`,
      },
      {
        id: 'q-main-2',
        title: '重拾英语阅读与核心输出能力',
        description: '每周精读 1 篇优质英文长文，提炼生词和观点进入思考笔记。',
        type: 'main',
        priority: 'high',
        status: 'active',
        xpReward: 240,
        progress: 33,
        tags: ['学习', '英语'],
        steps: [
          { id: 's-m2-1', text: '选定第一篇感兴趣的科技/认知英文文章', done: true },
          { id: 's-m2-2', text: '精读前一半并摘录 5 个实用表达', done: false },
          { id: 's-m2-3', text: '写下自己的 200 字读后思考', done: false },
        ],
        reminder: { enabled: false, time: '19:30', mode: 'daily' },
        estimatedMinutes: 120,
        trackedMinutes: 40,
        summaryLogs: [],
        createdAt: `${fourDaysAgo}T14:00:00`,
      },
      {
        id: 'q-main-3',
        title: '体能与作息重建 30 天挑战',
        description: '稳定 23:30 前入睡与每周 4 次规律锻炼，直接提升清醒度与行动力。',
        type: 'main',
        priority: 'medium',
        status: 'active',
        xpReward: 320,
        progress: 25,
        tags: ['运动', '自律'],
        steps: [
          { id: 's-m3-1', text: '连续 3 天 23:30 前放下手机', done: true },
          { id: 's-m3-2', text: '记录基础体能基线（5km配速/俯卧撑）', done: false },
          { id: 's-m3-3', text: '完成第一周 4 次运动打卡', done: false },
          { id: 's-m3-4', text: '月底写一份体感变化复盘', done: false },
        ],
        reminder: { enabled: false, time: '23:00', mode: 'daily' },
        estimatedMinutes: 300,
        trackedMinutes: 65,
        summaryLogs: [],
        createdAt: `${sixDaysAgo}T11:00:00`,
      },
      {
        id: 'q-per-1',
        title: '每周日：信息收件箱大扫除与周复盘',
        description: '把一周收集的碎片笔记分类、归档或果断删除，保持系统轻盈。',
        type: 'periodic',
        priority: 'high',
        status: 'active',
        xpReward: 100,
        cycleLabel: '每周一次 · 周日',
        progress: 0,
        tags: ['复盘', '降噪'],
        steps: [
          { id: 's-p1-1', text: '清空闪念收件箱（保留<3条）', done: false },
          { id: 's-p1-2', text: '复盘本周专注时长与已完成任务总结', done: false },
          { id: 's-p1-3', text: '生成并发送本周简报到邮箱', done: false },
        ],
        reminder: { enabled: true, time: '21:00', mode: 'daily' },
        estimatedMinutes: 30,
        trackedMinutes: 0,
        summaryLogs: [],
        createdAt: `${fiveDaysAgo}T12:00:00`,
      },
      {
        id: 'q-per-2',
        title: '清理浏览器书签与桌面散落文件',
        description: '将有价值的 .txt/.md 上传到本地文档库并写上 1 句概览，其余直接删掉。',
        type: 'periodic',
        priority: 'low',
        status: 'active',
        xpReward: 80,
        cycleLabel: '双周一次',
        progress: 50,
        tags: ['整理', '减负'],
        steps: [
          { id: 's-p2-1', text: '整理浏览器书签栏，保留高频入口', done: true },
          { id: 's-p2-2', text: '把桌面旧文本文档迁移至本地文档库', done: false },
        ],
        reminder: { enabled: false, time: '16:00', mode: 'daily' },
        estimatedMinutes: 25,
        trackedMinutes: 15,
        summaryLogs: [],
        createdAt: `${threeDaysAgo}T15:00:00`,
      },
      {
        id: 'q-per-3',
        title: '月度欲望与消费复盘',
        description: '检查冲动冷静清单，统计真正带来长期愉悦的购买与纯浪费。',
        type: 'periodic',
        priority: 'medium',
        status: 'active',
        xpReward: 120,
        cycleLabel: '每月一次',
        progress: 0,
        tags: ['克制', '财务'],
        steps: [
          { id: 's-p3-1', text: '核对本月冲动消费与冷静成功次数', done: false },
          { id: 's-p3-2', text: '更新一条最实用的欲望控制原则', done: false },
        ],
        reminder: { enabled: false, time: '20:00', mode: 'daily' },
        estimatedMinutes: 20,
        trackedMinutes: 0,
        summaryLogs: [],
        createdAt: `${fourDaysAgo}T16:00:00`,
      },
      {
        id: 'q-side-1',
        title: '通关《塞尔达传说：旷野之息》神庙支线',
        description: '合理安排在每日任务完成后的放松时间，享受而非沉迷逃避。',
        type: 'side',
        priority: 'low',
        status: 'active',
        xpReward: 50,
        progress: 40,
        tags: ['玩乐', '游戏'],
        steps: [
          { id: 's-s1-1', text: '探索海布拉区域未点亮高塔', done: true },
          { id: 's-s1-2', text: '写一篇简短的关卡设计体验笔记', done: false },
        ],
        reminder: { enabled: false, time: '21:30', mode: 'daily' },
        estimatedMinutes: 60,
        trackedMinutes: 45,
        summaryLogs: [],
        createdAt: `${threeDaysAgo}T20:00:00`,
      },
      {
        id: 'q-side-2',
        title: '整理微信收藏里积压的优质长文',
        description: '只提取真正有启发的 3 篇转入思考笔记，其余果断断舍离。',
        type: 'side',
        priority: 'medium',
        status: 'active',
        xpReward: 70,
        progress: 0,
        tags: ['整理', '冲浪'],
        steps: [
          { id: 's-s2-1', text: '筛选最近 30 天的微信收藏', done: false },
          { id: 's-s2-2', text: '用四段式总结最值得留下的 1 篇', done: false },
        ],
        reminder: { enabled: false, time: '15:00', mode: 'daily' },
        estimatedMinutes: 30,
        trackedMinutes: 0,
        summaryLogs: [],
        createdAt: `${twoDaysAgo}T18:00:00`,
      },
      {
        id: 'q-side-3',
        title: '写一篇「我的 3 条防摆烂规则」',
        description: '从近期状态崩溃的经历出发，沉淀一套大脑宕机时也能照做的应急流程。',
        type: 'side',
        priority: 'high',
        status: 'active',
        xpReward: 90,
        progress: 50,
        tags: ['思考', '方法论'],
        steps: [
          { id: 's-s3-1', text: '列出最近 3 次摆烂的共同触发源', done: true },
          { id: 's-s3-2', text: '提炼对应的 2 分钟启动动作并加入座右铭', done: false },
        ],
        reminder: { enabled: false, time: '21:00', mode: 'daily' },
        estimatedMinutes: 25,
        trackedMinutes: 15,
        summaryLogs: [],
        createdAt: `${yesterday}T14:00:00`,
      },
    ],
    inbox: [
      {
        id: 'in-1',
        text: '在 B 站看到一个讲「如何用最小阻力启动学习」的视频，核心是把环境准备好。',
        source: 'B站冲浪',
        tag: '方法论',
        isImpulse: false,
        createdAt: `${today}T11:20:00`,
      },
      {
        id: 'in-2',
        text: '有点想买一把客制化机械键盘（约 699 元），先放这里冷静 48 小时再决定。',
        source: '购物念头',
        tag: '冲动冷静',
        isImpulse: true,
        createdAt: `${yesterday}T22:15:00`,
      },
      {
        id: 'in-3',
        text: '可以把经常玩的单机游戏关卡设计记录成「玩乐-游戏评测」笔记，把娱乐也变成输出。',
        source: '突发灵感',
        tag: '灵感',
        isImpulse: false,
        createdAt: `${twoDaysAgo}T17:05:00`,
      },
    ],
    noteCategories: [
      {
        id: 'cat-study',
        name: '学习',
        children: [
          { id: 'sub-code', name: '编程技术' },
          { id: 'sub-english', name: '英语与阅读' },
          { id: 'sub-method', name: '方法论' },
        ],
      },
      {
        id: 'cat-play',
        name: '玩乐',
        children: [
          { id: 'sub-game', name: '游戏评测' },
          { id: 'sub-media', name: '影视音乐' },
          { id: 'sub-hobby', name: '兴趣探索' },
        ],
      },
      {
        id: 'cat-life',
        name: '生活与自律',
        children: [
          { id: 'sub-sport', name: '运动健康' },
          { id: 'sub-journal', name: '日记复盘' },
          { id: 'sub-desire', name: '欲望控制' },
        ],
      },
      {
        id: 'cat-surf',
        name: '网络冲浪',
        children: [
          { id: 'sub-excerpt', name: '优质摘录' },
          { id: 'sub-spark', name: '碎片灵感' },
        ],
      },
    ],
    notes: [
      {
        id: 'n-1',
        title: '为什么大脑总是过载？从「摆烂循环」到「最小启动机制」',
        date: today,
        mode: 'structured',
        parentCategoryId: 'cat-study',
        subCategoryId: 'sub-method',
        tags: ['自律', '认知', '防摆烂'],
        linkedQuestId: 'q-side-3',
        progress: 75,
        sections: {
          origin:
            '<p>最近经常出现一种状态：脑子里同时装着 <strong>学习、运动、想看的内容、没收拾的文件</strong>，结果越想越累，最后干脆躺平刷手机几个小时，事后又深深自责。</p><blockquote><p>核心问题不是懒，而是大脑内存被未分类、无优先级的信息塞满了。</p></blockquote>',
          divergence:
            '<ul><li><p><strong>原因拆解：</strong>任务粒度太粗（比如「提升自己」），大脑找不到抓手，只能本能回避。</p></li><li><p><strong>欲望陷阱：</strong>短视频和信息流提供极低成本的即时多巴胺，刚好接住了逃避时的空虚。</p></li><li><p><strong>对比实验：</strong><mark>当我把任务拆成「先打开文档写 1 行字」时，启动阻力骤降 80%。</mark></p></li><li><p><strong>游戏化启发：</strong>像《原神》一样区分「每日委托 / 主线 / 周期」，每天清楚知道只要稳住 4 件事就赢了。</p></li></ul>',
          conclusion:
            '<ol><li><p>大脑负责<strong>判断与创造</strong>，不要用它充当临时记事本。</p></li><li><p>出现宕机感时，立刻打开墨迹「此刻聚焦」，执行 <u>2 分钟微启动</u>。</p></li><li><p>允许自己每天只推进一个小进度，用连续记录代替一次性完美主义。</p></li></ol>',
          principle:
            '<p><strong>原则 01：</strong>大脑宕机时，不思考全局，只执行清单上最小的那一步。</p><p><strong>原则 02：</strong>灵感和焦虑都不要留在脑子里过夜，用 1 分钟写下来再关机。</p>',
        },
        freeContent: '',
        mindMap: {
          id: 'mm-root-1',
          label: '大脑过载与最小启动机制',
          children: [
            {
              id: 'mm-1-1',
              label: '01 起因与触发',
              children: [
                { id: 'mm-1-1-a', label: '未分类信息塞满大脑内存', children: [] },
                { id: 'mm-1-1-b', label: '想得多做得少导致自责', children: [] },
              ],
            },
            {
              id: 'mm-1-2',
              label: '02 发散思考',
              children: [
                { id: 'mm-1-2-a', label: '任务粒度太粗缺乏抓手', children: [] },
                { id: 'mm-1-2-b', label: '即时多巴胺接管空虚', children: [] },
                { id: 'mm-1-2-c', label: '借鉴 RPG 每日委托结构', children: [] },
              ],
            },
            {
              id: 'mm-1-3',
              label: '03 结果结论',
              children: [
                { id: 'mm-1-3-a', label: '外置记忆卸载焦虑', children: [] },
                { id: 'mm-1-3-b', label: '2 分钟微启动破局', children: [] },
              ],
            },
            {
              id: 'mm-1-4',
              label: '04 提取的原则',
              children: [
                { id: 'mm-1-4-a', label: '宕机时只做最小一步', children: [] },
                { id: 'mm-1-4-b', label: '念头不过夜', children: [] },
              ],
            },
          ],
        },
        updatedAt: `${today}T14:20:00`,
      },
      {
        id: 'n-2',
        title: '《塞尔达传说：旷野之息》引导设计拆解',
        date: yesterday,
        mode: 'structured',
        parentCategoryId: 'cat-play',
        subCategoryId: 'sub-game',
        tags: ['游戏设计', '玩乐输出'],
        linkedQuestId: 'q-side-1',
        progress: 60,
        sections: {
          origin:
            '<p>玩了很久还是惊叹于它<strong>几乎没有强迫感却总让人想继续探索</strong>的体验，正好借此反推自己的个人任务系统设计。</p>',
          divergence:
            '<ul><li><p><strong>三角法则：</strong>视野中永远同时存在近、中、远三个兴趣点，不让人迷茫。</p></li><li><p><strong>奖励节奏：</strong>神庙、克洛格种子提供清晰而即时的微正反馈。</p></li><li><p><strong>自由度与约束：</strong>初始台地先教规则，再放开世界。</p></li></ul>',
          conclusion:
            '<p>好的任务管理界面也应该像初始台地一样：一眼看清「我现在在哪、下一步能点哪里、做完有什么反馈」。</p>',
          principle:
            '<p>玩乐也可以有回响：记录下游戏里打动自己的设计，娱乐就成了审美与思考的养料。</p>',
        },
        freeContent: '',
        mindMap: {
          id: 'mm-root-2',
          label: '旷野之息引导设计',
          children: [
            {
              id: 'mm-2-1',
              label: '01 起因',
              children: [{ id: 'mm-2-1-a', label: '低强迫感的高探索欲', children: [] }],
            },
            {
              id: 'mm-2-2',
              label: '02 发散',
              children: [
                { id: 'mm-2-2-a', label: '三角法则视线引导', children: [] },
                { id: 'mm-2-2-b', label: '即时微正反馈', children: [] },
              ],
            },
            {
              id: 'mm-2-3',
              label: '03 结论',
              children: [{ id: 'mm-2-3-a', label: '映射到任务面板设计', children: [] }],
            },
            {
              id: 'mm-2-4',
              label: '04 原则',
              children: [{ id: 'mm-2-4-a', label: '玩乐亦可沉淀为思考', children: [] }],
            },
          ],
        },
        updatedAt: `${yesterday}T21:45:00`,
      },
      {
        id: 'n-3',
        title: '欲望冷却实验：如何控制冲动消费与无意识刷屏',
        date: twoDaysAgo,
        mode: 'structured',
        parentCategoryId: 'cat-life',
        subCategoryId: 'sub-desire',
        tags: ['欲望控制', '复盘'],
        progress: 90,
        sections: {
          origin:
            '<p>每次熬夜刷测评或电商平台后，第二天都会发现大半想买的东西其实根本不需要，真正损失的是睡眠和注意力。</p>',
          divergence:
            '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked><span></span></label><div><p>想买东西时先写进「冲动冷静池」，记录价格与真正用途</p></div></li><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked><span></span></label><div><p>设置 24~48 小时冷却期</p></div></li><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>睡前 1 小时把手机放到客厅充电</p></div></li></ul>',
          conclusion:
            '<p>冲动往往只有 <strong>15 分钟的高峰期</strong>，只要给它一个合法的「暂存处」而不是硬压抑，80% 的多余欲望都会自然消退。</p>',
          principle:
            '<p>所有想立刻买的东西、想立刻刷的视频，先丢进「冲动冷静池」等 24 小时。</p>',
        },
        freeContent: '',
        mindMap: {
          id: 'mm-root-3',
          label: '欲望冷却实验',
          children: [
            {
              id: 'mm-3-1',
              label: '01 起因',
              children: [{ id: 'mm-3-1-a', label: '深夜冲动消费与刷屏', children: [] }],
            },
            {
              id: 'mm-3-2',
              label: '02 策略',
              children: [
                { id: 'mm-3-2-a', label: '合法暂存而非硬压', children: [] },
                { id: 'mm-3-2-b', label: '24-48h 冷却机制', children: [] },
              ],
            },
            {
              id: 'mm-3-3',
              label: '03 结论',
              children: [{ id: 'mm-3-3-a', label: '高峰期仅约 15 分钟', children: [] }],
            },
            {
              id: 'mm-3-4',
              label: '04 原则',
              children: [{ id: 'mm-3-4-a', label: '先冷静 24 小时再决定', children: [] }],
            },
          ],
        },
        updatedAt: `${twoDaysAgo}T23:05:00`,
      },
    ],
    localFiles: [
      {
        id: sampleFileId,
        originalName: '个人知识整理与信息降噪指南.md',
        storedName: sampleStoredName,
        ext: 'md',
        size: sampleSize,
        category: '方法论',
        overview: '汇总大脑过载的原因与墨迹「捕获 → 冷静 → 分解 → 提炼 → 回响」五步信息流，适合迷茫时快速翻看。',
        tags: ['指南', '降噪', '信息管理'],
        uploadedAt: `${today}T08:45:00`,
      },
    ],
    vaultItems: [
      {
        id: 'v-1',
        kind: 'book',
        title: '《沉思录》',
        creator: '马可·奥勒留',
        status: 'in_progress',
        priority: 'high',
        current: 4,
        total: 12,
        unit: '卷',
        overview: '对抗焦虑和外界干扰的床头书，每次读 1~2 节就能迅速冷静下来。',
        tags: ['哲学', '心态'],
        updatedAt: today,
      },
      {
        id: 'v-2',
        kind: 'book',
        title: '《卡片笔记写作法》',
        creator: '申克·阿伦斯',
        status: 'planned',
        priority: 'high',
        current: 0,
        total: 15,
        unit: '章',
        overview: '系统理解如何把碎片信息变成可复用的个人知识网络。',
        tags: ['方法论', '写作'],
        updatedAt: yesterday,
      },
      {
        id: 'v-3',
        kind: 'game',
        title: '《塞尔达传说：旷野之息》',
        creator: 'Nintendo',
        status: 'in_progress',
        priority: 'medium',
        current: 48,
        total: 120,
        unit: '神庙',
        overview: '当作完成每日任务后的高质量放松奖励，同时留意其关卡引导设计。',
        tags: ['开放世界', 'Switch'],
        updatedAt: yesterday,
      },
      {
        id: 'v-4',
        kind: 'game',
        title: '《极乐迪斯科》',
        creator: 'ZA/UM',
        status: 'planned',
        priority: 'medium',
        current: 0,
        total: 100,
        unit: '%',
        overview: '待体验的叙事神作，留给假期整段空余时间沉浸游玩。',
        tags: ['RPG', '叙事'],
        updatedAt: threeDaysAgo,
      },
      {
        id: 'v-5',
        kind: 'plan',
        title: '慢跑 5 公里无痛达成计划',
        creator: '运动计划',
        status: 'in_progress',
        priority: 'high',
        current: 3,
        total: 12,
        unit: '次',
        overview: '不追求配速，每周 3 次循序渐进提升心肺耐力与日常精力。',
        tags: ['运动', '体能'],
        updatedAt: today,
      },
      {
        id: 'v-6',
        kind: 'plan',
        title: 'TypeScript 与全栈工程化学习路线',
        creator: '学习计划',
        status: 'in_progress',
        priority: 'high',
        current: 5,
        total: 16,
        unit: '节',
        overview: '以做项目驱动学习，一边完善墨迹一边强化实战能力。',
        tags: ['编程', '进阶'],
        updatedAt: twoDaysAgo,
      },
      {
        id: 'v-7',
        kind: 'item',
        title: '降噪耳机（索尼 WH-1000XM5）',
        creator: '生产力装备',
        status: 'completed',
        priority: 'high',
        current: 1,
        total: 1,
        unit: '件',
        price: 1799,
        overview: '高频使用，显著降低环境噪声干扰，专注投入度明显提升。',
        tags: ['数码', '专注工具'],
        updatedAt: fiveDaysAgo,
      },
      {
        id: 'v-8',
        kind: 'item',
        title: '客制化机械键盘',
        creator: '待定清单',
        status: 'cooling',
        priority: 'low',
        current: 0,
        total: 1,
        unit: '件',
        price: 699,
        overview: '当前键盘完全够用，先在冲动冷静池观察 48 小时，确认不是纯多巴胺驱动。',
        tags: ['外设', '冷静中'],
        updatedAt: yesterday,
      },
      {
        id: 'v-9',
        kind: 'goal',
        title: '构建稳定、清醒、可自主掌控的生活秩序',
        creator: '人生理想',
        status: 'in_progress',
        priority: 'high',
        current: 35,
        total: 100,
        unit: '%',
        overview: '减少无意义的焦虑和摆烂，把精力持续投向真正重要的学习、创作与健康。',
        tags: ['长期愿景', '秩序'],
        updatedAt: today,
      },
      {
        id: 'v-10',
        kind: 'goal',
        title: '拥有一套持续更新 3 年以上的个人知识库',
        creator: '人生目标',
        status: 'in_progress',
        priority: 'high',
        current: 20,
        total: 100,
        unit: '%',
        overview: '未来可以接入 AI 帮自己自动归纳、检索和提醒过去提炼过的原则。',
        tags: ['知识库', '复利'],
        updatedAt: today,
      },
    ],
    focusSessions: [
      { id: 'fs-1', questId: 'q-main-1', questTitle: '建立可复用的个人知识与任务系统', minutes: 45, date: today, note: '梳理个人图鉴分类与字段' },
      { id: 'fs-2', questId: 'q-daily-1', questTitle: '晨间清脑与今日目标确认', minutes: 12, date: today, note: '确认今日核心微步' },
      { id: 'fs-3', questId: 'q-daily-2', questTitle: '核心深度学习 45 分钟（无手机）', minutes: 25, date: today, note: '第一轮番茄钟已完成' },
      { id: 'fs-4', questId: 'q-daily-2', questTitle: '核心深度学习 45 分钟（无手机）', minutes: 45, date: yesterday, note: '阅读两节系统设计笔记' },
      { id: 'fs-5', questId: 'q-side-1', questTitle: '通关《塞尔达传说：旷野之息》神庙支线', minutes: 35, date: yesterday, note: '探索神庙并记录引导体验' },
      { id: 'fs-6', questId: 'q-main-1', questTitle: '建立可复用的个人知识与任务系统', minutes: 50, date: twoDaysAgo, note: '完成四段式笔记模板设计' },
      { id: 'fs-7', questId: 'q-daily-3', questTitle: '身体激活与运动 30 分钟', minutes: 35, date: threeDaysAgo, note: '慢跑 4km 体感良好' },
      { id: 'fs-8', questId: 'q-main-2', questTitle: '重拾英语阅读与核心输出能力', minutes: 40, date: fourDaysAgo, note: '英文长文精读' },
      { id: 'fs-9', questId: 'q-daily-2', questTitle: '核心深度学习 45 分钟（无手机）', minutes: 60, date: fiveDaysAgo, note: '专注学习状态很稳' },
      { id: 'fs-10', questId: 'q-main-3', questTitle: '体能与作息重建 30 天挑战', minutes: 30, date: sixDaysAgo, note: '核心拉伸与规划作息' },
    ],
    scratchpad: '随手记：\n- 想到就写下来，不留在脑子里过夜\n- 晚间睡前抽 3 分钟分拣到闪念清单或笔记',
    briefingExtraNote: '',
    briefingIncludeInbox: true,
  };
}
