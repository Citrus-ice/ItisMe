import express from 'express';
import cors from 'cors';
import multer from 'multer';
import nodemailer from 'nodemailer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createBlankStore, createSeedStore } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const LEGACY_UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const LEGACY_STORE_PATH = path.join(DATA_DIR, 'store.json');
const USERS_DIR = path.join(DATA_DIR, 'users');
const USERS_INDEX_PATH = path.join(DATA_DIR, 'users.json');
const CONFIG_PATH = path.join(DATA_DIR, 'config.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const DEFAULT_USER_ID = 'user-demo';
const PORT = Number(process.env.PORT) || 3001;

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(USERS_DIR, { recursive: true });

function atomicWriteJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function getSafeUserId(rawId) {
  const clean = String(rawId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  return clean || DEFAULT_USER_ID;
}

function getUserPaths(userId) {
  const safeId = getSafeUserId(userId);
  const dir = path.join(USERS_DIR, safeId);
  return {
    id: safeId,
    dir,
    storePath: path.join(dir, 'store.json'),
    uploadsDir: path.join(dir, 'uploads'),
  };
}

function copyDirRecursive(srcDir, dstDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, dstPath);
    } else if (!fs.existsSync(dstPath)) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function ensureUsersInitialized() {
  if (fs.existsSync(USERS_INDEX_PATH)) {
    try {
      const idx = JSON.parse(fs.readFileSync(USERS_INDEX_PATH, 'utf8'));
      if (idx && Array.isArray(idx.users) && idx.users.length > 0) {
        return idx;
      }
    } catch {
      // fall through to recreate
    }
  }

  const demoPaths = getUserPaths(DEFAULT_USER_ID);
  fs.mkdirSync(demoPaths.uploadsDir, { recursive: true });

  // Seamless migration from legacy single-user store.json + uploads/
  if (fs.existsSync(LEGACY_STORE_PATH)) {
    try {
      fs.copyFileSync(LEGACY_STORE_PATH, demoPaths.storePath);
    } catch {
      atomicWriteJson(demoPaths.storePath, createSeedStore(demoPaths.uploadsDir));
    }
  } else {
    atomicWriteJson(demoPaths.storePath, createSeedStore(demoPaths.uploadsDir));
  }

  if (fs.existsSync(LEGACY_UPLOADS_DIR)) {
    copyDirRecursive(LEGACY_UPLOADS_DIR, demoPaths.uploadsDir);
  }

  let demoName = '旅行者';
  let demoTitle = '演示空间 · 含示例数据';
  try {
    const parsed = JSON.parse(fs.readFileSync(demoPaths.storePath, 'utf8'));
    if (parsed?.profile?.name) demoName = parsed.profile.name;
    if (parsed?.profile?.title) demoTitle = parsed.profile.title;
  } catch {
    // ignore
  }

  const index = {
    activeUserId: DEFAULT_USER_ID,
    users: [
      {
        id: DEFAULT_USER_ID,
        name: demoName,
        title: demoTitle,
        createdAt: new Date().toISOString(),
      },
    ],
  };
  atomicWriteJson(USERS_INDEX_PATH, index);
  return index;
}

function readUsersIndex() {
  return ensureUsersInitialized();
}

function resolveRequestUserId(req) {
  const idx = readUsersIndex();
  const headerId = req.get('X-User-Id');
  if (headerId && idx.users.some((u) => u.id === headerId)) {
    return headerId;
  }
  if (idx.users.some((u) => u.id === idx.activeUserId)) {
    return idx.activeUserId;
  }
  return idx.users[0]?.id || DEFAULT_USER_ID;
}

function readStore(userId) {
  const targetId = userId || readUsersIndex().activeUserId || DEFAULT_USER_ID;
  const { storePath, uploadsDir } = getUserPaths(targetId);
  fs.mkdirSync(uploadsDir, { recursive: true });
  if (!fs.existsSync(storePath)) {
    const seeded = targetId === DEFAULT_USER_ID ? createSeedStore(uploadsDir) : createBlankStore();
    atomicWriteJson(storePath, seeded);
    return seeded;
  }
  try {
    const raw = fs.readFileSync(storePath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error(`[store:${targetId}] Failed to read store.json:`, err);
    const fallback = targetId === DEFAULT_USER_ID ? createSeedStore(uploadsDir) : createBlankStore();
    atomicWriteJson(storePath, fallback);
    return fallback;
  }
}

const DEFAULT_EMAIL_CONFIG = {
  host: '',
  port: 465,
  secure: true,
  user: '',
  pass: '',
  fromName: '墨迹 ItisMe 简报助手',
  to: '',
  autoSendEnabled: false,
  autoSendTime: '21:30',
  lastSentDate: '',
};

function readEmailConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    return { ...DEFAULT_EMAIL_CONFIG };
  }
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    return { ...DEFAULT_EMAIL_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_EMAIL_CONFIG };
  }
}

function sanitizeEmailConfig(cfg) {
  return {
    host: cfg.host || '',
    port: Number(cfg.port) || 465,
    secure: Boolean(cfg.secure),
    user: cfg.user || '',
    hasPassword: Boolean(cfg.pass),
    fromName: cfg.fromName || '墨迹 ItisMe 简报助手',
    to: cfg.to || '',
    autoSendEnabled: Boolean(cfg.autoSendEnabled),
    autoSendTime: cfg.autoSendTime || '21:30',
    lastSentDate: cfg.lastSentDate || '',
  };
}

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getNowHHMM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildAutoBriefing(store) {
  const today = getTodayStr();
  const dailyQuests = (store.quests || []).filter((q) => q.type === 'daily' && q.status !== 'archived');
  const dailyDone = dailyQuests.filter((q) => q.lastCompletedDate === today).length;
  const mainQuests = (store.quests || []).filter((q) => q.type === 'main' && q.status === 'active');
  const todaySessions = (store.focusSessions || []).filter((s) => s.date === today);
  const todayMinutes = todaySessions.reduce((acc, s) => acc + (s.minutes || 0), 0);
  const mottos = (store.mottos || []).filter((m) => m.pinned);
  const motto = mottos[0] || (store.mottos || [])[0];
  const reminders = (store.quests || []).filter((q) => q.status === 'active' && q.reminder?.enabled);
  const includeInbox = store.briefingIncludeInbox !== false;
  const inboxItems = includeInbox ? store.inbox || [] : [];
  const extraNote = String(store.briefingExtraNote || '').trim();

  const lines = [
    `墨迹 · 今日简报 (${today})`,
    '',
    motto ? `「${motto.text}」 —— ${motto.author}` : '',
    '',
    `每日委托进度：${dailyDone} / ${dailyQuests.length}`,
    `今日专注时长：${todayMinutes} 分钟`,
    `闪念收件箱待处理：${(store.inbox || []).length} 条`,
    '',
    '【主线推进】',
    ...(mainQuests.length ? mainQuests.map((q) => `- ${q.title} (${q.progress}%)`) : ['- 暂无活跃主线']),
    '',
    '【今日提醒】',
    ...(reminders.length ? reminders.map((q) => `- ${q.reminder.time}  ${q.title}`) : ['- 暂无开启提醒的任务']),
    ...(inboxItems.length
      ? ['', '【待处理闪念】', ...inboxItems.slice(0, 8).map((i) => `- [${i.source || '闪念'}] ${i.text}`)]
      : []),
    ...(extraNote ? ['', '【简报附加笔记】', extraNote] : []),
  ];

  const html = `
    <div style="font-family:Inter,'Microsoft YaHei',sans-serif;background:#f3f4f6;padding:24px;color:#18181b;">
      <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e7;border-radius:16px;padding:24px;">
        <div style="font-size:12px;color:#737373;letter-spacing:0.04em;">墨迹 · ItisMe 自动简报</div>
        <h2 style="margin:6px 0 16px;font-size:20px;color:#111111;">今日简报 · ${today}</h2>
        ${
          motto
            ? `<div style="background:#0e0e11;color:#ffffff;border-radius:12px;padding:16px;margin-bottom:18px;">
                 <div style="font-size:14px;line-height:1.6;">「${escapeHtml(motto.text)}」</div>
                 <div style="font-size:12px;color:#a1a1aa;margin-top:6px;">—— ${escapeHtml(motto.author)}</div>
               </div>`
            : ''
        }
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
          <tr>
            <td style="background:#fafafa;border:1px solid #e4e4e7;border-radius:10px;padding:12px;">
              <div style="font-size:11px;color:#737373;">每日委托</div>
              <div style="font-size:20px;font-weight:700;margin-top:2px;">${dailyDone} / ${dailyQuests.length}</div>
            </td>
            <td style="width:10px;"></td>
            <td style="background:#fafafa;border:1px solid #e4e4e7;border-radius:10px;padding:12px;">
              <div style="font-size:11px;color:#737373;">今日专注</div>
              <div style="font-size:20px;font-weight:700;margin-top:2px;">${todayMinutes} 分钟</div>
            </td>
            <td style="width:10px;"></td>
            <td style="background:#fafafa;border:1px solid #e4e4e7;border-radius:10px;padding:12px;">
              <div style="font-size:11px;color:#737373;">待整理闪念</div>
              <div style="font-size:20px;font-weight:700;margin-top:2px;">${(store.inbox || []).length} 条</div>
            </td>
          </tr>
        </table>
        <h3 style="font-size:14px;margin:16px 0 8px;">主线推进</h3>
        <ul style="padding-left:18px;margin:0;color:#3f3f46;font-size:13px;line-height:1.8;">
          ${mainQuests.map((q) => `<li><strong>${escapeHtml(q.title)}</strong> — ${q.progress}%</li>`).join('') || '<li>暂无活跃主线</li>'}
        </ul>
        <h3 style="font-size:14px;margin:16px 0 8px;">任务提醒</h3>
        <ul style="padding-left:18px;margin:0;color:#3f3f46;font-size:13px;line-height:1.8;">
          ${reminders.map((q) => `<li><code>${escapeHtml(q.reminder.time)}</code> ${escapeHtml(q.title)}</li>`).join('') || '<li>暂无开启的提醒</li>'}
        </ul>
        ${
          inboxItems.length
            ? `<h3 style="font-size:14px;margin:16px 0 8px;">待处理闪念</h3>
               <ul style="padding-left:18px;margin:0;color:#3f3f46;font-size:13px;line-height:1.8;">
                 ${inboxItems.slice(0, 8).map((i) => `<li><strong>[${escapeHtml(i.source || '闪念')}]</strong> ${escapeHtml(i.text)}</li>`).join('')}
               </ul>`
            : ''
        }
        ${
          extraNote
            ? `<div style="margin-top:16px;padding:12px 14px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;font-size:13px;color:#78350f;">
                 <strong>简报附加笔记：</strong><br/>${escapeHtml(extraNote).replace(/\n/g, '<br/>')}
               </div>`
            : ''
        }
        <div style="margin-top:20px;padding-top:12px;border-top:1px solid #f4f4f5;font-size:11px;color:#a1a1aa;">
          本邮件由本地 墨迹 (ItisMe) 服务发送。
        </div>
      </div>
    </div>
  `;

  return { subject: `墨迹 · 今日简报 (${today})`, text: lines.join('\n'), html };
}

async function sendMailWithConfig(cfg, { to, subject, html, text }) {
  if (!cfg.host || !cfg.user || !cfg.pass) {
    throw new Error('请先在 SMTP 配置中填写服务器地址、发件账号与授权码。');
  }
  const recipient = (to || cfg.to || '').trim();
  if (!recipient) {
    throw new Error('请填写接收简报的目标邮箱地址。');
  }
  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: Number(cfg.port) || 465,
    secure: Boolean(cfg.secure),
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });
  return transporter.sendMail({
    from: `"${cfg.fromName || '墨迹 ItisMe'}" <${cfg.user}>`,
    to: recipient,
    subject: subject || `墨迹 · 简报 (${getTodayStr()})`,
    text: text || '',
    html: html || undefined,
  });
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));

// Ensure users index and default user directory exist on startup
ensureUsersInitialized();

// Dynamic per-user Multer upload storage
const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const userId = resolveRequestUserId(req);
    const { uploadsDir } = getUserPaths(userId);
    fs.mkdirSync(uploadsDir, { recursive: true });
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const extRaw = path.extname(file.originalname || '').toLowerCase();
    const ext = extRaw === '.md' ? '.md' : '.txt';
    const id = `file-${randomUUID().slice(0, 12)}`;
    cb(null, `${id}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ext === '.txt' || ext === '.md' || file.mimetype === 'text/plain' || file.mimetype === 'text/markdown') {
      cb(null, true);
    } else {
      cb(new Error('仅支持上传 .txt 或 .md 文档'));
    }
  },
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// ---- Multi-user APIs ----
app.get('/api/users', (_req, res) => {
  res.json(readUsersIndex());
});

app.post('/api/users', (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) {
    return res.status(400).json({ error: '请输入用户名称' });
  }
  const mode = req.body?.mode === 'demo' ? 'demo' : 'blank';
  const title =
    String(req.body?.title || '').trim() ||
    (mode === 'blank' ? '全新秩序 · 空白起步' : '示例空间 · 含演示数据');

  const idx = readUsersIndex();
  const id = `user-${randomUUID().slice(0, 8)}`;
  const { storePath, uploadsDir } = getUserPaths(id);
  fs.mkdirSync(uploadsDir, { recursive: true });

  const initialStore =
    mode === 'demo' ? createSeedStore(uploadsDir, name) : createBlankStore(name);
  initialStore.profile.title = title;
  atomicWriteJson(storePath, initialStore);

  const account = { id, name, title, createdAt: new Date().toISOString() };
  idx.users.push(account);
  idx.activeUserId = id;
  atomicWriteJson(USERS_INDEX_PATH, idx);

  res.json({ activeUserId: idx.activeUserId, users: idx.users, store: initialStore });
});

app.post('/api/users/:id/switch', (req, res) => {
  const idx = readUsersIndex();
  const target = idx.users.find((u) => u.id === req.params.id);
  if (!target) {
    return res.status(404).json({ error: '用户不存在' });
  }
  idx.activeUserId = target.id;
  atomicWriteJson(USERS_INDEX_PATH, idx);
  const store = readStore(target.id);
  res.json({ activeUserId: idx.activeUserId, users: idx.users, store });
});

app.delete('/api/users/:id', (req, res) => {
  const idx = readUsersIndex();
  if (idx.users.length <= 1) {
    return res.status(400).json({ error: '至少保留一个用户空间' });
  }
  const target = idx.users.find((u) => u.id === req.params.id);
  if (!target) {
    return res.status(404).json({ error: '用户不存在' });
  }
  const { dir } = getUserPaths(target.id);
  const usersRoot = path.resolve(USERS_DIR) + path.sep;
  if (path.resolve(dir).startsWith(usersRoot) && fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  idx.users = idx.users.filter((u) => u.id !== target.id);
  if (idx.activeUserId === target.id) {
    idx.activeUserId = idx.users[0].id;
  }
  atomicWriteJson(USERS_INDEX_PATH, idx);
  const store = readStore(idx.activeUserId);
  res.json({ activeUserId: idx.activeUserId, users: idx.users, store });
});

// ---- Store APIs ----
app.get('/api/store', (req, res) => {
  const userId = resolveRequestUserId(req);
  res.json(readStore(userId));
});

app.put('/api/store', (req, res) => {
  const payload = req.body;
  if (!payload || typeof payload !== 'object') {
    return res.status(400).json({ error: '无效的数据格式' });
  }
  const userId = resolveRequestUserId(req);
  const { storePath } = getUserPaths(userId);
  try {
    atomicWriteJson(storePath, payload);
    // Keep profile display name/title synced in users index
    if (payload.profile?.name) {
      const idx = readUsersIndex();
      const u = idx.users.find((item) => item.id === userId);
      if (u && (u.name !== payload.profile.name || u.title !== payload.profile.title)) {
        u.name = payload.profile.name;
        u.title = payload.profile.title || u.title;
        atomicWriteJson(USERS_INDEX_PATH, idx);
      }
    }
    res.json({ ok: true, userId });
  } catch (err) {
    console.error(`[store:${userId}] write error:`, err);
    res.status(500).json({ error: '写入本地数据失败' });
  }
});

app.post('/api/store/reset', (req, res) => {
  const userId = resolveRequestUserId(req);
  const { storePath, uploadsDir } = getUserPaths(userId);
  const mode = req.body?.mode === 'blank' ? 'blank' : 'demo';
  const currentIdx = readUsersIndex();
  const userMeta = currentIdx.users.find((u) => u.id === userId);
  const nextStore =
    mode === 'blank'
      ? createBlankStore(userMeta?.name || '新用户')
      : createSeedStore(uploadsDir, userMeta?.name || '旅行者');
  atomicWriteJson(storePath, nextStore);
  res.json(nextStore);
});

// ---- Local Files APIs (per-user uploads) ----
app.post('/api/files/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: '未收到文件' });
    }
    const userId = resolveRequestUserId(req);
    const { storePath } = getUserPaths(userId);
    const rawName = (req.body.originalName || req.file.originalname || 'untitled.txt').toString().trim();
    const ext = rawName.toLowerCase().endsWith('.md') || req.file.filename.endsWith('.md') ? 'md' : 'txt';
    const fileId = path.basename(req.file.filename, path.extname(req.file.filename));
    const item = {
      id: fileId,
      originalName: rawName,
      storedName: req.file.filename,
      ext,
      size: req.file.size,
      category: (req.body.category || '未分类').toString().trim() || '未分类',
      overview: (req.body.overview || '').toString().trim(),
      tags: (() => {
        if (!req.body.tags) return [];
        try {
          const parsed = JSON.parse(req.body.tags);
          return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
        } catch {
          return String(req.body.tags)
            .split(/[,，\s]+/)
            .map((t) => t.trim())
            .filter(Boolean);
        }
      })(),
      uploadedAt: new Date().toISOString(),
    };

    const store = readStore(userId);
    store.localFiles = [item, ...(store.localFiles || [])];
    atomicWriteJson(storePath, store);

    res.json(item);
  } catch (err) {
    console.error('[files] upload error:', err);
    res.status(500).json({ error: err.message || '上传失败' });
  }
});

function resolveStoredFile(userId, fileId) {
  const { uploadsDir } = getUserPaths(userId);
  const store = readStore(userId);
  const meta = (store.localFiles || []).find((f) => f.id === fileId);
  if (!meta) return null;
  const safeBase = path.basename(meta.storedName);
  const absPath = path.resolve(uploadsDir, safeBase);
  const uploadsRoot = path.resolve(uploadsDir) + path.sep;
  if (!absPath.startsWith(uploadsRoot) || !fs.existsSync(absPath)) {
    return null;
  }
  return { meta, absPath };
}

app.get('/api/files/:id/content', (req, res) => {
  const userId = resolveRequestUserId(req);
  const resolved = resolveStoredFile(userId, req.params.id);
  if (!resolved) {
    return res.status(404).json({ error: '文档不存在或已被移动' });
  }
  try {
    let content = fs.readFileSync(resolved.absPath, 'utf8');
    if (content.charCodeAt(0) === 0xfeff) {
      content = content.slice(1);
    }
    res.json({
      content,
      filename: resolved.meta.originalName,
      ext: resolved.meta.ext,
    });
  } catch {
    res.status(500).json({ error: '读取文档内容失败' });
  }
});

app.get('/api/files/:id/download', (req, res) => {
  const userId = resolveRequestUserId(req);
  const resolved = resolveStoredFile(userId, req.params.id);
  if (!resolved) {
    return res.status(404).json({ error: '文档不存在' });
  }
  res.download(resolved.absPath, resolved.meta.originalName);
});

app.post('/api/files/:id/open', (req, res) => {
  const userId = resolveRequestUserId(req);
  const resolved = resolveStoredFile(userId, req.params.id);
  if (!resolved) {
    return res.status(404).json({ error: '文档不存在或已被删除' });
  }
  try {
    if (process.platform === 'win32') {
      const child = spawn('cmd', ['/c', 'start', '', resolved.absPath], {
        windowsHide: true,
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    } else if (process.platform === 'darwin') {
      const child = spawn('open', [resolved.absPath], { detached: true, stdio: 'ignore' });
      child.unref();
    } else {
      const child = spawn('xdg-open', [resolved.absPath], { detached: true, stdio: 'ignore' });
      child.unref();
    }
    res.json({ ok: true, opened: resolved.meta.originalName, path: resolved.absPath });
  } catch (err) {
    console.error('[files] open error:', err);
    res.status(500).json({ error: '调用本地程序打开失败' });
  }
});

app.delete('/api/files/:id', (req, res) => {
  const userId = resolveRequestUserId(req);
  const { storePath, uploadsDir } = getUserPaths(userId);
  const store = readStore(userId);
  const target = (store.localFiles || []).find((f) => f.id === req.params.id);
  if (!target) {
    return res.status(404).json({ error: '文档不存在' });
  }
  const safeBase = path.basename(target.storedName);
  const absPath = path.resolve(uploadsDir, safeBase);
  const uploadsRoot = path.resolve(uploadsDir) + path.sep;
  if (absPath.startsWith(uploadsRoot) && fs.existsSync(absPath)) {
    try {
      fs.unlinkSync(absPath);
    } catch (err) {
      console.warn('[files] unlink warning:', err);
    }
  }
  store.localFiles = (store.localFiles || []).filter((f) => f.id !== req.params.id);
  atomicWriteJson(storePath, store);
  res.json({ ok: true });
});

// ---- Email Briefing APIs ----
app.get('/api/email/config', (_req, res) => {
  res.json(sanitizeEmailConfig(readEmailConfig()));
});

app.put('/api/email/config', (req, res) => {
  const current = readEmailConfig();
  const body = req.body || {};
  const updated = {
    host: body.host !== undefined ? String(body.host).trim() : current.host,
    port: body.port !== undefined ? Number(body.port) || 465 : current.port,
    secure: body.secure !== undefined ? Boolean(body.secure) : current.secure,
    user: body.user !== undefined ? String(body.user).trim() : current.user,
    pass: body.pass && String(body.pass).length > 0 ? String(body.pass) : body.clearPassword ? '' : current.pass,
    fromName: body.fromName !== undefined ? String(body.fromName).trim() : current.fromName,
    to: body.to !== undefined ? String(body.to).trim() : current.to,
    autoSendEnabled: body.autoSendEnabled !== undefined ? Boolean(body.autoSendEnabled) : current.autoSendEnabled,
    autoSendTime: body.autoSendTime !== undefined ? String(body.autoSendTime).trim() : current.autoSendTime,
    lastSentDate: current.lastSentDate || '',
  };
  atomicWriteJson(CONFIG_PATH, updated);
  res.json(sanitizeEmailConfig(updated));
});

app.post('/api/email/send', async (req, res) => {
  try {
    const cfg = readEmailConfig();
    const body = req.body || {};
    const runtimeCfg = {
      ...cfg,
      ...(body.host ? { host: String(body.host).trim() } : {}),
      ...(body.port ? { port: Number(body.port) } : {}),
      ...(body.secure !== undefined ? { secure: Boolean(body.secure) } : {}),
      ...(body.user ? { user: String(body.user).trim() } : {}),
      ...(body.pass ? { pass: String(body.pass) } : {}),
      ...(body.fromName ? { fromName: String(body.fromName).trim() } : {}),
      ...(body.to ? { to: String(body.to).trim() } : {}),
    };
    const info = await sendMailWithConfig(runtimeCfg, {
      to: runtimeCfg.to,
      subject: body.subject,
      html: body.html,
      text: body.text,
    });
    res.json({ ok: true, messageId: info.messageId, accepted: info.accepted });
  } catch (err) {
    console.error('[email] send error:', err);
    res.status(400).json({ error: err.message || '邮件发送失败，请检查 SMTP 配置与授权码。' });
  }
});

// Background auto-briefing scheduler (runs every 60s for active user)
setInterval(async () => {
  try {
    const cfg = readEmailConfig();
    if (!cfg.autoSendEnabled || !cfg.autoSendTime || !cfg.host || !cfg.user || !cfg.pass || !cfg.to) {
      return;
    }
    const today = getTodayStr();
    const nowHHMM = getNowHHMM();
    if (cfg.lastSentDate === today || nowHHMM !== cfg.autoSendTime) {
      return;
    }
    const store = readStore(readUsersIndex().activeUserId);
    const briefing = buildAutoBriefing(store);
    await sendMailWithConfig(cfg, briefing);
    cfg.lastSentDate = today;
    atomicWriteJson(CONFIG_PATH, cfg);
    console.log(`[email] Auto briefing sent for ${today} at ${nowHHMM}`);
  } catch (err) {
    console.error('[email] Auto briefing failed:', err.message);
  }
}, 60 * 1000);

// Multer error handler
app.use((err, _req, res, next) => {
  if (err instanceof multer.MulterError || (err && err.message)) {
    return res.status(400).json({ error: err.message });
  }
  next(err);
});

// Serve static production build
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API endpoint not found' });
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`[ItisMe] Server running at http://localhost:${PORT}`);
});
