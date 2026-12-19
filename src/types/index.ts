export type NavKey = 'home' | 'quests' | 'notes' | 'files' | 'vault' | 'reminders';

export type QuestType = 'daily' | 'main' | 'periodic' | 'side';
export type Priority = 'high' | 'medium' | 'low';
export type QuestStatus = 'active' | 'completed' | 'archived';

export interface QuestStep {
  id: string;
  text: string;
  done: boolean;
}

export interface QuestReminder {
  enabled: boolean;
  time: string; // HH:mm
  mode: 'daily' | 'once';
  date?: string; // YYYY-MM-DD when mode === 'once'
}

export interface QuestSummaryLog {
  id: string;
  date: string; // ISO string
  durationMinutes: number;
  content: string;
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  type: QuestType;
  priority: Priority;
  status: QuestStatus;
  xpReward: number;
  progress: number; // 0-100
  tags: string[];
  cycleLabel?: string; // e.g., 每周一次 · 周日
  steps: QuestStep[];
  reminder?: QuestReminder;
  estimatedMinutes: number;
  trackedMinutes: number;
  lastCompletedDate?: string; // YYYY-MM-DD for daily quests
  completedAt?: string;
  summaryLogs: QuestSummaryLog[];
  createdAt: string;
}

export interface InboxItem {
  id: string;
  text: string;
  source: string;
  tag: string;
  isImpulse: boolean;
  createdAt: string;
}

export interface MottoItem {
  id: string;
  text: string;
  author: string;
  kind: 'quote' | 'principle';
  pinned: boolean;
  tag: string;
  createdAt: string;
}

export interface NoteSubCategory {
  id: string;
  name: string;
}

export interface NoteCategory {
  id: string;
  name: string;
  children: NoteSubCategory[];
}

export interface MindMapNode {
  id: string;
  label: string;
  children: MindMapNode[];
}

export interface NoteSections {
  origin: string;
  divergence: string;
  conclusion: string;
  principle: string;
}

export interface NoteItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  mode: 'structured' | 'free';
  parentCategoryId: string;
  subCategoryId: string;
  tags: string[];
  linkedQuestId?: string;
  progress: number; // 0-100
  sections: NoteSections;
  freeContent: string;
  mindMap: MindMapNode;
  updatedAt: string;
}

export interface LocalFileItem {
  id: string;
  originalName: string;
  storedName: string;
  ext: 'md' | 'txt';
  size: number;
  category: string;
  overview: string;
  tags: string[];
  uploadedAt: string;
}

export type VaultKind = 'book' | 'game' | 'plan' | 'item' | 'goal';
export type VaultStatus = 'planned' | 'in_progress' | 'completed' | 'paused' | 'cooling';

export interface VaultItem {
  id: string;
  kind: VaultKind;
  title: string;
  creator: string;
  status: VaultStatus;
  priority: Priority;
  current: number;
  total: number;
  unit: string;
  price?: number;
  overview: string;
  tags: string[];
  updatedAt: string;
}

export interface FocusSession {
  id: string;
  questId: string;
  questTitle: string;
  minutes: number;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface UserProfile {
  name: string;
  title: string;
  totalXp: number;
  streakDays: number;
  lastActiveDate: string;
  soundEnabled: boolean;
}

export interface UserAccount {
  id: string;
  name: string;
  title: string;
  createdAt: string;
}

export interface UsersState {
  activeUserId: string;
  users: UserAccount[];
}

export type ReaderThemeId = 'ink' | 'apple' | 'retro' | 'terminal';
export type ReaderFontSize = 'sm' | 'md' | 'lg';

export interface AppStore {
  version: number;
  profile: UserProfile;
  mottos: MottoItem[];
  quests: Quest[];
  inbox: InboxItem[];
  noteCategories: NoteCategory[];
  notes: NoteItem[];
  localFiles: LocalFileItem[];
  vaultItems: VaultItem[];
  focusSessions: FocusSession[];
  scratchpad?: string;
  briefingExtraNote?: string;
  briefingIncludeInbox?: boolean;
}

export interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  hasPassword?: boolean;
  pass?: string;
  fromName: string;
  to: string;
  autoSendEnabled: boolean;
  autoSendTime: string;
  lastSentDate?: string;
}

export interface DueReminder {
  key: string;
  questId: string;
  title: string;
  time: string;
  questType: QuestType;
  snoozedUntil?: number;
}
