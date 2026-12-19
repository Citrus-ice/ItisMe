import type { AppStore, EmailConfig, LocalFileItem, UsersState } from '../types';

const LS_PREFIX = 'itisme_store_v2_';
let currentUserId = 'user-demo';

export function setApiUserId(userId: string) {
  currentUserId = userId || 'user-demo';
}

function getHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    'X-User-Id': currentUserId,
    ...extra,
  };
}

function getLsKey(userId = currentUserId) {
  return `${LS_PREFIX}${userId}`;
}

export async function fetchUsers(): Promise<UsersState> {
  const res = await fetch('/api/users');
  if (!res.ok) throw new Error('读取用户列表失败');
  const data = (await res.json()) as UsersState;
  setApiUserId(data.activeUserId);
  return data;
}

export async function createUser(payload: {
  name: string;
  title?: string;
  mode: 'blank' | 'demo';
}): Promise<UsersState & { store: AppStore }> {
  const res = await fetch('/api/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '新建用户失败');
  setApiUserId(data.activeUserId);
  try {
    localStorage.setItem(getLsKey(data.activeUserId), JSON.stringify(data.store));
  } catch {
    // ignore
  }
  return data;
}

export async function switchUser(userId: string): Promise<UsersState & { store: AppStore }> {
  const res = await fetch(`/api/users/${encodeURIComponent(userId)}/switch`, {
    method: 'POST',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '切换用户失败');
  setApiUserId(data.activeUserId);
  try {
    localStorage.setItem(getLsKey(data.activeUserId), JSON.stringify(data.store));
  } catch {
    // ignore
  }
  return data;
}

export async function deleteUser(userId: string): Promise<UsersState & { store: AppStore }> {
  const res = await fetch(`/api/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '删除用户失败');
  setApiUserId(data.activeUserId);
  try {
    localStorage.removeItem(getLsKey(userId));
    localStorage.setItem(getLsKey(data.activeUserId), JSON.stringify(data.store));
  } catch {
    // ignore
  }
  return data;
}

export async function fetchStore(userId?: string): Promise<{ store: AppStore; offline: boolean }> {
  const targetId = userId || currentUserId;
  try {
    const res = await fetch('/api/store', { headers: { 'X-User-Id': targetId } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as AppStore;
    try {
      localStorage.setItem(getLsKey(targetId), JSON.stringify(data));
    } catch {
      // ignore quota errors
    }
    return { store: data, offline: false };
  } catch {
    const cached = localStorage.getItem(getLsKey(targetId));
    if (cached) {
      return { store: JSON.parse(cached) as AppStore, offline: true };
    }
    throw new Error('无法连接本地服务，请先运行 start.bat 或 npm run dev');
  }
}

export async function saveStore(store: AppStore, userId?: string): Promise<boolean> {
  const targetId = userId || currentUserId;
  try {
    localStorage.setItem(getLsKey(targetId), JSON.stringify(store));
  } catch {
    // ignore
  }
  try {
    const res = await fetch('/api/store', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': targetId,
      },
      body: JSON.stringify(store),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function resetStore(mode: 'demo' | 'blank' = 'demo'): Promise<AppStore> {
  const res = await fetch('/api/store/reset', {
    method: 'POST',
    headers: getHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ mode }),
  });
  if (!res.ok) throw new Error('重置失败');
  const data = (await res.json()) as AppStore;
  localStorage.setItem(getLsKey(), JSON.stringify(data));
  return data;
}

export async function uploadLocalFile(
  file: File,
  meta: { category: string; overview: string; tags: string[] },
): Promise<LocalFileItem> {
  const fd = new FormData();
  fd.append('file', file);
  // Pass UTF-8 filename separately to avoid Multer latin1 mojibake for Chinese filenames
  fd.append('originalName', file.name);
  fd.append('category', meta.category);
  fd.append('overview', meta.overview);
  fd.append('tags', JSON.stringify(meta.tags));

  const res = await fetch('/api/files/upload', {
    method: 'POST',
    headers: getHeaders(),
    body: fd,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '上传失败');
  return data as LocalFileItem;
}

export async function getLocalFileContent(
  id: string,
): Promise<{ content: string; filename: string; ext: 'md' | 'txt' }> {
  const res = await fetch(`/api/files/${encodeURIComponent(id)}/content`, {
    headers: getHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '读取文档失败');
  return data;
}

export async function openLocalFile(id: string): Promise<{ ok: boolean; opened: string; path: string }> {
  const res = await fetch(`/api/files/${encodeURIComponent(id)}/open`, {
    method: 'POST',
    headers: getHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '打开本地文件失败');
  return data;
}

export async function deleteLocalFile(id: string): Promise<void> {
  const res = await fetch(`/api/files/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: getHeaders(),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || '删除失败');
  }
}

export async function fetchEmailConfig(): Promise<EmailConfig> {
  const res = await fetch('/api/email/config');
  if (!res.ok) throw new Error('读取邮件配置失败');
  return (await res.json()) as EmailConfig;
}

export async function saveEmailConfig(
  cfg: Partial<EmailConfig> & { clearPassword?: boolean },
): Promise<EmailConfig> {
  const res = await fetch('/api/email/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cfg),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '保存邮件配置失败');
  return data as EmailConfig;
}

export async function sendEmailBriefing(payload: {
  to?: string;
  subject: string;
  html: string;
  text: string;
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
  fromName?: string;
}): Promise<{ ok: boolean; messageId?: string }> {
  const res = await fetch('/api/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '发送邮件失败');
  return data;
}
