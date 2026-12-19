import { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  Trash2,
  GitBranch,
  FileText,
  Quote,
  Tag,
  X,
  Maximize2,
  Minimize2,
  BookOpen,
  PenSquare,
  ExternalLink,
  Upload,
  Eye,
  Code,
  ArrowUpRight,
} from 'lucide-react';
import type { AppStore, LocalFileItem, MindMapNode, NoteItem } from '../../types';
import { RichEditor } from './RichEditor';
import { MindMapView } from './MindMapView';
import { RichMarkdownCard } from '../common/RichMarkdownCard';
import { formatFileSize, genId, getTodayStr } from '../../utils/date';
import { getLocalFileContent, openLocalFile, uploadLocalFile } from '../../api/client';

interface NotesViewProps {
  store: AppStore;
  initialSelectedId?: string;
  onSaveNote: (note: NoteItem) => void;
  onDeleteNote: (noteId: string) => void;
  onAddCategory: (name: string) => void;
  onAddSubCategory: (parentId: string, name: string) => void;
  onPromotePrinciple: (text: string, tag: string) => void;
  onFileAdded: (file: LocalFileItem) => void;
  onNotify: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

const SECTION_META = [
  {
    key: 'origin' as const,
    num: '01',
    title: '起因与触发',
    desc: '是什么现象、困惑、文章或情绪触发了这次记录？',
    placeholder: '记录具体的背景或触动点…',
    borderClass: 'border-l-blue-600',
    badgeClass: 'bg-blue-600 text-white',
    tintClass: 'bg-blue-50/45 border-blue-200/70',
  },
  {
    key: 'divergence' as const,
    num: '02',
    title: '发散与深度思考',
    desc: '自由拆解因果、反例、联想、参考信息，不怕凌乱。',
    placeholder: '用列表、高亮、引用把思路彻底摊开…',
    borderClass: 'border-l-indigo-600',
    badgeClass: 'bg-indigo-600 text-white',
    tintClass: 'bg-indigo-50/40 border-indigo-200/70',
  },
  {
    key: 'conclusion' as const,
    num: '03',
    title: '结果与结论',
    desc: '收束发散：我现在最认同的判断和下一步具体行动是什么？',
    placeholder: '写成简洁、可执行、能被检验的结论…',
    borderClass: 'border-l-emerald-600',
    badgeClass: 'bg-emerald-600 text-white',
    tintClass: 'bg-emerald-50/40 border-emerald-200/70',
  },
  {
    key: 'principle' as const,
    num: '04',
    title: '提取的原则',
    desc: '压缩成一句话规则，沉淀为可复用的个人认知。',
    placeholder: '例如：大脑宕机时，不思考全局，只执行最小的一步…',
    borderClass: 'border-l-amber-600',
    badgeClass: 'bg-amber-600 text-white',
    tintClass: 'bg-amber-50/45 border-amber-200/70',
  },
];

function htmlToPlainLines(html: string): string[] {
  const cleaned = (html || '')
    .replace(/<\/(p|li|h[1-3]|div|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
  return cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 4)
    .map((l) => (l.length > 22 ? `${l.slice(0, 21)}…` : l));
}

function buildMindMapFromNote(note: NoteItem): MindMapNode {
  if (note.mode === 'free') {
    const lines = htmlToPlainLines(note.freeContent);
    return {
      id: genId('mm'),
      label: note.title || '思考主题',
      children: lines.map((l) => ({ id: genId('mm'), label: l, children: [] })),
    };
  }
  return {
    id: genId('mm'),
    label: note.title || '思考主题',
    children: SECTION_META.map((d) => ({
      id: genId('mm'),
      label: `${d.num} ${d.title}`,
      children: htmlToPlainLines(note.sections[d.key]).map((l) => ({
        id: genId('mm'),
        label: l,
        children: [],
      })),
    })),
  };
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildNoteReaderHtml(note: NoteItem): string {
  const titleHtml = `<h1>${escapeHtml(note.title || '未命名思考笔记')}</h1>`;
  if (note.mode === 'free') {
    return `${titleHtml}${note.freeContent || '<p>暂无正文内容</p>'}`;
  }
  const blocks = SECTION_META.map((sec) => {
    const body = note.sections[sec.key] || '<p style="opacity:0.5">（暂无内容）</p>';
    return `<div class="cc-section-card"><div class="cc-section-label"><span>${sec.num}</span><span>${sec.title}</span></div><div>${body}</div></div>`;
  }).join('');
  return `${titleHtml}${blocks}`;
}

export function NotesView({
  store,
  initialSelectedId,
  onSaveNote,
  onDeleteNote,
  onAddCategory,
  onAddSubCategory,
  onPromotePrinciple,
  onFileAdded,
  onNotify,
}: NotesViewProps) {
  const [selectedNoteId, setSelectedNoteId] = useState<string>(
    initialSelectedId || store.notes[0]?.id || '',
  );
  const [selectedLocalFileId, setSelectedLocalFileId] = useState<string | null>(null);
  const [localFileContent, setLocalFileContent] = useState<string>('');
  const [loadingLocalFile, setLoadingLocalFile] = useState(false);
  const [localFileRaw, setLocalFileRaw] = useState(false);

  const [selectedParentId, setSelectedParentId] = useState<string>('');
  const [selectedSubId, setSelectedSubId] = useState<string>('');
  const [tagFilter, setTagFilter] = useState<string>('');
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    store.noteCategories.forEach((c) => {
      m[c.id] = true;
    });
    return m;
  });
  const [viewMode, setViewMode] = useState<'edit' | 'read' | 'mindmap'>('edit');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [newTagText, setNewTagText] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [addingSubFor, setAddingSubFor] = useState<string | null>(null);
  const [newSubName, setNewSubName] = useState('');
  const [principleDraft, setPrincipleDraft] = useState('');

  // ESC exits fullscreen workspace
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  // Load selected local file content when viewing local doc in NotesView
  const activeLocalFile = selectedLocalFileId
    ? store.localFiles.find((f) => f.id === selectedLocalFileId) || null
    : null;

  useEffect(() => {
    if (!activeLocalFile) {
      setLocalFileContent('');
      return;
    }
    let cancelled = false;
    setLoadingLocalFile(true);
    getLocalFileContent(activeLocalFile.id)
      .then((res) => {
        if (!cancelled) setLocalFileContent(res.content);
      })
      .catch((err) => {
        if (!cancelled) {
          setLocalFileContent('');
          onNotify(err.message || '读取本地文档失败', 'error');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingLocalFile(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeLocalFile?.id]);

  const filteredNotes = useMemo(() => {
    return store.notes
      .filter((n) => {
        if (selectedParentId && n.parentCategoryId !== selectedParentId) return false;
        if (selectedSubId && n.subCategoryId !== selectedSubId) return false;
        if (tagFilter && !n.tags.includes(tagFilter)) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [store.notes, selectedParentId, selectedSubId, tagFilter]);

  const activeNote =
    !activeLocalFile
      ? store.notes.find((n) => n.id === selectedNoteId) || filteredNotes[0] || store.notes[0] || null
      : null;

  const allTags = useMemo(() => {
    const s = new Set<string>();
    store.notes.forEach((n) => n.tags.forEach((t) => s.add(t)));
    return Array.from(s);
  }, [store.notes]);

  const handleCreateNote = () => {
    const parentId = selectedParentId || store.noteCategories[0]?.id || 'cat-study';
    const parentObj = store.noteCategories.find((c) => c.id === parentId);
    const subId = selectedSubId || parentObj?.children[0]?.id || '';
    const fresh: NoteItem = {
      id: genId('n'),
      title: '未命名思考笔记',
      date: getTodayStr(),
      mode: 'structured',
      parentCategoryId: parentId,
      subCategoryId: subId,
      tags: [],
      progress: 0,
      sections: { origin: '', divergence: '', conclusion: '', principle: '' },
      freeContent: '',
      mindMap: {
        id: genId('mm'),
        label: '新思考主题',
        children: [
          { id: genId('mm'), label: '01 起因与触发', children: [] },
          { id: genId('mm'), label: '02 发散思考', children: [] },
          { id: genId('mm'), label: '03 结果结论', children: [] },
          { id: genId('mm'), label: '04 提取的原则', children: [] },
        ],
      },
      updatedAt: new Date().toISOString(),
    };
    onSaveNote(fresh);
    setSelectedLocalFileId(null);
    setSelectedNoteId(fresh.id);
    setViewMode('edit');
  };

  const handleQuickUploadLocalFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      const lower = file.name.toLowerCase();
      if (!lower.endsWith('.txt') && !lower.endsWith('.md')) {
        onNotify(`仅支持 .txt / .md：${file.name}`, 'error');
        continue;
      }
      try {
        const created = await uploadLocalFile(file, {
          category: '笔记导入',
          overview: '从思考笔记侧栏快捷导入的本地文档',
          tags: ['导入'],
        });
        onFileAdded(created);
        setSelectedLocalFileId(created.id);
        onNotify(`已导入：${created.originalName}`, 'success');
      } catch (err: unknown) {
        onNotify(err instanceof Error ? err.message : '导入失败', 'error');
      }
    }
  };

  const handleConvertLocalFileToNote = (file: LocalFileItem, rawText: string) => {
    const parentId = store.noteCategories[0]?.id || 'cat-study';
    const subId = store.noteCategories[0]?.children[0]?.id || '';
    const htmlParagraphs = rawText
      .split(/\n{2,}/)
      .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`)
      .join('');
    const newNote: NoteItem = {
      id: genId('n'),
      title: file.originalName.replace(/\.(md|txt)$/i, ''),
      date: getTodayStr(),
      mode: 'free',
      parentCategoryId: parentId,
      subCategoryId: subId,
      tags: Array.from(new Set([...file.tags, '本地导入'])),
      progress: 50,
      sections: { origin: '', divergence: '', conclusion: '', principle: '' },
      freeContent: htmlParagraphs,
      mindMap: {
        id: genId('mm'),
        label: file.originalName.replace(/\.(md|txt)$/i, ''),
        children: [],
      },
      updatedAt: new Date().toISOString(),
    };
    onSaveNote(newNote);
    setSelectedLocalFileId(null);
    setSelectedNoteId(newNote.id);
    setViewMode('edit');
    onNotify('已转为可编辑的思考笔记', 'success');
  };

  const patchNote = (patch: Partial<NoteItem>) => {
    if (!activeNote) return;
    onSaveNote({
      ...activeNote,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const selectedParentObj = activeNote
    ? store.noteCategories.find((c) => c.id === activeNote.parentCategoryId)
    : undefined;

  const workspaceContent = activeLocalFile ? (
    <div className={`iu-panel flex flex-col p-4 md:p-6 space-y-4 ${isFullscreen ? 'h-full overflow-y-auto rounded-none border-none max-w-[1040px] mx-auto w-full bg-white' : 'min-h-[calc(100vh-132px)]'}`}>
      {/* Local file header inside NotesView */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase text-blue-700">
              本地 {activeLocalFile.ext}
            </span>
            <h2 className="truncate text-[18px] font-bold tracking-tight text-zinc-900">
              {activeLocalFile.originalName}
            </h2>
          </div>
          {activeLocalFile.overview && (
            <p className="mt-1 text-[12.5px] text-zinc-500">{activeLocalFile.overview}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {activeLocalFile.ext === 'md' && (
            <button
              onClick={() => setLocalFileRaw((v) => !v)}
              className="iu-pressable inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[12px] font-medium text-zinc-700 hover:border-zinc-900"
            >
              {localFileRaw ? <Eye className="h-3.5 w-3.5" /> : <Code className="h-3.5 w-3.5" />}
              {localFileRaw ? '精排预览' : '源码'}
            </button>
          )}
          <button
            onClick={() => handleConvertLocalFileToNote(activeLocalFile, localFileContent)}
            className="iu-pressable inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-[12px] font-medium text-zinc-800 hover:border-zinc-900 hover:bg-zinc-900 hover:text-white"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            转为可编辑笔记
          </button>
          <button
            onClick={async () => {
              try {
                const res = await openLocalFile(activeLocalFile.id);
                onNotify(`已本地打开：${res.opened}`, 'success');
              } catch (err: unknown) {
                onNotify(err instanceof Error ? err.message : '打开失败', 'error');
              }
            }}
            className="iu-pressable inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-900 px-3 text-[12px] font-semibold text-white hover:bg-zinc-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            本地打开
          </button>
          <button
            onClick={() => setIsFullscreen((v) => !v)}
            className="iu-pressable inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[12px] font-medium text-zinc-700 hover:border-zinc-900"
            title={isFullscreen ? '退出全屏 (Esc)' : '全屏放大'}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {isFullscreen ? '退出' : '全屏'}
          </button>
        </div>
      </div>

      {loadingLocalFile ? (
        <div className="py-16 text-center text-[13px] text-zinc-400">正在加载本地文档内容…</div>
      ) : (
        <RichMarkdownCard
          markdown={localFileContent}
          plainRaw={activeLocalFile.ext === 'txt' || localFileRaw}
          badge={activeLocalFile.category || '本地文档'}
          meta={`${activeLocalFile.ext.toUpperCase()} · ${formatFileSize(activeLocalFile.size)}`}
          footerLeft={activeLocalFile.originalName}
          footerRight="墨迹 · 本地归档"
          terminalPath={`~/docs/${activeLocalFile.originalName}`}
          defaultTheme="apple"
          allowFullscreen={!isFullscreen}
        />
      )}
    </div>
  ) : !activeNote ? (
    <div className="iu-panel flex h-[420px] flex-col items-center justify-center gap-3 text-zinc-400">
      <FileText className="h-8 w-8" />
      <div className="text-[13.5px]">还没有选中的笔记，点击左上角「新笔记」开始头脑风暴</div>
    </div>
  ) : (
    <div className={`iu-panel p-4 md:p-6 space-y-4 ${isFullscreen ? 'h-full overflow-y-auto rounded-none border-none max-w-[1060px] mx-auto w-full bg-white' : ''}`}>
      {/* Title + Top Controls */}
      <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4">
        <div className="flex items-start justify-between gap-3">
          <input
            value={activeNote.title}
            onChange={(e) => patchNote({ title: e.target.value })}
            placeholder="输入思考主题标题…"
            className="w-full text-[20px] font-bold tracking-tight text-zinc-900 placeholder:text-zinc-300 outline-none"
          />
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              onClick={() => setIsFullscreen((v) => !v)}
              className="iu-pressable inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[12px] font-medium text-zinc-700 hover:border-zinc-900"
              title={isFullscreen ? '退出全屏 (Esc)' : '全屏放大编辑/阅读'}
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isFullscreen ? '退出全屏' : '放大'}</span>
            </button>
            <button
              onClick={() => onDeleteNote(activeNote.id)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-400 hover:border-rose-300 hover:text-rose-600"
              title="删除这篇笔记"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Meta bar */}
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <input
            type="date"
            value={activeNote.date}
            onChange={(e) => patchNote({ date: e.target.value })}
            className="num h-8 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-[12px] text-zinc-700 outline-none focus:border-zinc-900 focus:bg-white"
          />
          <select
            value={activeNote.parentCategoryId}
            onChange={(e) => {
              const pId = e.target.value;
              const p = store.noteCategories.find((c) => c.id === pId);
              patchNote({ parentCategoryId: pId, subCategoryId: p?.children[0]?.id || '' });
            }}
            className="h-8 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-[12px] text-zinc-700 outline-none focus:border-zinc-900"
          >
            {store.noteCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={activeNote.subCategoryId}
            onChange={(e) => patchNote({ subCategoryId: e.target.value })}
            className="h-8 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-[12px] text-zinc-700 outline-none focus:border-zinc-900"
          >
            {(selectedParentObj?.children || []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={activeNote.linkedQuestId || ''}
            onChange={(e) => patchNote({ linkedQuestId: e.target.value || undefined })}
            className="h-8 max-w-[180px] rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-[12px] text-zinc-700 outline-none focus:border-zinc-900"
          >
            <option value="">关联任务（可选）</option>
            {store.quests.filter((q) => q.status === 'active').map((q) => (
              <option key={q.id} value={q.id}>
                {q.title}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 h-8">
            <span className="text-zinc-500">进度</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={activeNote.progress}
              onChange={(e) => patchNote({ progress: Number(e.target.value) })}
              className="w-16 accent-zinc-900"
            />
            <span className="num w-8 font-semibold text-zinc-900">{activeNote.progress}%</span>
          </div>
        </div>

        {/* Tags + Mode Switchers */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 text-zinc-400" />
            {activeNote.tags.map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700"
              >
                #{t}
                <button
                  onClick={() => patchNote({ tags: activeNote.tags.filter((x) => x !== t) })}
                  className="text-zinc-400 hover:text-zinc-900"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const v = newTagText.trim();
                if (!v || activeNote.tags.includes(v)) return;
                patchNote({ tags: [...activeNote.tags, v] });
                setNewTagText('');
              }}
            >
              <input
                value={newTagText}
                onChange={(e) => setNewTagText(e.target.value)}
                placeholder="+ 加标签回车"
                className="h-6 w-[96px] rounded-full border border-dashed border-zinc-300 bg-white px-2 text-[11px] outline-none focus:border-zinc-900"
              />
            </form>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === 'edit' && (
              <div className="inline-flex items-center gap-0.5 rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5">
                <button
                  onClick={() => patchNote({ mode: 'structured' })}
                  className={`rounded-[5px] px-2 py-1 text-[11.5px] font-medium transition ${
                    activeNote.mode === 'structured' ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500'
                  }`}
                >
                  四段思考
                </button>
                <button
                  onClick={() => patchNote({ mode: 'free' })}
                  className={`rounded-[5px] px-2 py-1 text-[11.5px] font-medium transition ${
                    activeNote.mode === 'free' ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500'
                  }`}
                >
                  自由文档
                </button>
              </div>
            )}

            <div className="inline-flex items-center gap-0.5 rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5">
              <button
                onClick={() => setViewMode('edit')}
                className={`inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1 text-[11.5px] font-medium transition ${
                  viewMode === 'edit' ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500'
                }`}
              >
                <PenSquare className="h-3 w-3" />
                编辑
              </button>
              <button
                onClick={() => setViewMode('read')}
                className={`inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1 text-[11.5px] font-medium transition ${
                  viewMode === 'read' ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500'
                }`}
              >
                <BookOpen className="h-3 w-3" />
                阅读
              </button>
              <button
                onClick={() => setViewMode('mindmap')}
                className={`inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1 text-[11.5px] font-medium transition ${
                  viewMode === 'mindmap' ? 'bg-white font-semibold text-zinc-900 shadow-xs' : 'text-zinc-500'
                }`}
              >
                <GitBranch className="h-3 w-3" />
                思维导图
              </button>
            </div>
          </div>
        </div>
      </div>

      {viewMode === 'mindmap' ? (
        <MindMapView
          root={activeNote.mindMap}
          onChange={(next) => patchNote({ mindMap: next })}
          onSyncFromNote={() => patchNote({ mindMap: buildMindMapFromNote(activeNote) })}
        />
      ) : viewMode === 'read' ? (
        <RichMarkdownCard
          htmlContent={buildNoteReaderHtml(activeNote)}
          badge={selectedParentObj?.name || '思考笔记'}
          meta={`${activeNote.date} · 进度 ${activeNote.progress}%`}
          footerLeft={activeNote.tags.map((t) => `#${t}`).join(' ') || '墨迹 · 结构化笔记'}
          footerRight="阅读模式 · CardCraft"
          terminalPath={`~/notes/${activeNote.date}.md`}
          defaultTheme="ink"
          allowFullscreen={!isFullscreen}
        />
      ) : activeNote.mode === 'free' ? (
        <RichEditor
          key={`${activeNote.id}-free`}
          value={activeNote.freeContent}
          onChange={(html) => patchNote({ freeContent: html })}
          placeholder="自由书写你的想法、日记、读书摘录或冲浪收获…"
          tall
        />
      ) : (
        <div className="space-y-4">
          {SECTION_META.map((sec) => (
            <div
              key={sec.key}
              className={`rounded-xl border border-zinc-200/80 border-l-[3px] ${sec.borderClass} bg-white p-3 space-y-2`}
            >
              <div className={`flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-1.5 ${sec.tintClass}`}>
                <span className={`num inline-flex h-5 items-center justify-center rounded px-1.5 text-[10.5px] font-bold ${sec.badgeClass}`}>
                  {sec.num}
                </span>
                <span className="text-[13px] font-semibold text-zinc-900">{sec.title}</span>
                <span className="text-[11.5px] text-zinc-500">{sec.desc}</span>
              </div>
              <RichEditor
                key={`${activeNote.id}-${sec.key}`}
                value={activeNote.sections[sec.key]}
                onChange={(html) =>
                  patchNote({
                    sections: { ...activeNote.sections, [sec.key]: html },
                  })
                }
                placeholder={sec.placeholder}
              />
            </div>
          ))}

          {/* Promote principle directly to Home Motto Carousel */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!principleDraft.trim()) return;
              onPromotePrinciple(principleDraft.trim(), activeNote.tags[0] || '笔记提炼');
              setPrincipleDraft('');
            }}
            className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3 sm:flex-row sm:items-center"
          >
            <Quote className="h-4 w-4 shrink-0 text-amber-700" />
            <input
              value={principleDraft}
              onChange={(e) => setPrincipleDraft(e.target.value)}
              placeholder="提炼一句核心原则，一键推送至主页座右铭轮播提醒自己…"
              className="h-8 flex-1 rounded-lg border border-amber-200 bg-white px-2.5 text-[12.5px] outline-none focus:border-zinc-900"
            />
            <button
              type="submit"
              disabled={!principleDraft.trim()}
              className="iu-pressable h-8 shrink-0 rounded-lg bg-zinc-900 px-3 text-[12px] font-semibold text-white hover:bg-zinc-700 disabled:opacity-40"
            >
              推送到主页座右铭
            </button>
          </form>
        </div>
      )}
    </div>
  );

  return (
    <>
      {isFullscreen && (
        <div className="fixed inset-0 z-[80] bg-white overflow-y-auto">
          {workspaceContent}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left Sidebar: 2-level Categories + Note List + Imported Local Docs */}
        <div className="space-y-4 xl:col-span-4 2xl:col-span-3">
          <div className="iu-panel p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[12.5px] font-semibold text-zinc-900">两级分类目录</span>
              <button
                onClick={handleCreateNote}
                className="iu-pressable inline-flex h-7 items-center gap-1 rounded-md bg-zinc-900 px-2.5 text-[11.5px] font-semibold text-white hover:bg-zinc-700"
              >
                <Plus className="h-3 w-3" />
                新笔记
              </button>
            </div>

            <button
              onClick={() => {
                setSelectedParentId('');
                setSelectedSubId('');
              }}
              className={`mb-1 flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[12.5px] font-medium ${
                !selectedParentId && !selectedSubId
                  ? 'bg-zinc-900 text-white'
                  : 'text-zinc-600 hover:bg-zinc-100'
              }`}
            >
              <span>全部笔记</span>
              <span className="num text-[11px] opacity-75">{store.notes.length}</span>
            </button>

            <div className="space-y-0.5">
              {store.noteCategories.map((cat) => {
                const isOpen = Boolean(expandedCats[cat.id]);
                const catActive = selectedParentId === cat.id && !selectedSubId;
                const catCount = store.notes.filter((n) => n.parentCategoryId === cat.id).length;
                return (
                  <div key={cat.id}>
                    <div className="flex items-center gap-0.5">
                      <button
                        onClick={() => setExpandedCats((p) => ({ ...p, [cat.id]: !p[cat.id] }))}
                        className="rounded p-1 text-zinc-400 hover:text-zinc-800"
                      >
                        {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        onClick={() => {
                          setSelectedParentId(cat.id);
                          setSelectedSubId('');
                        }}
                        className={`flex flex-1 items-center justify-between rounded-lg px-2 py-1.5 text-[12.5px] font-medium ${
                          catActive ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 truncate">
                          {isOpen ? <FolderOpen className="h-3.5 w-3.5 shrink-0" /> : <Folder className="h-3.5 w-3.5 shrink-0" />}
                          {cat.name}
                        </span>
                        <span className="num text-[10.5px] opacity-70">{catCount}</span>
                      </button>
                      <button
                        onClick={() => setAddingSubFor((v) => (v === cat.id ? null : cat.id))}
                        className="rounded p-1 text-zinc-400 hover:text-zinc-900"
                        title="新增子分类"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    {isOpen && (
                      <div className="ml-6 mt-0.5 space-y-0.5">
                        {cat.children.map((sub) => {
                          const subActive = selectedSubId === sub.id;
                          const subCount = store.notes.filter((n) => n.subCategoryId === sub.id).length;
                          return (
                            <button
                              key={sub.id}
                              onClick={() => {
                                setSelectedParentId(cat.id);
                                setSelectedSubId(sub.id);
                              }}
                              className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-[12px] ${
                                subActive
                                  ? 'bg-zinc-200/80 font-semibold text-zinc-900'
                                  : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
                              }`}
                            >
                              <span className="truncate">{sub.name}</span>
                              <span className="num text-[10.5px] opacity-70">{subCount}</span>
                            </button>
                          );
                        })}
                        {addingSubFor === cat.id && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!newSubName.trim()) return;
                              onAddSubCategory(cat.id, newSubName.trim());
                              setNewSubName('');
                              setAddingSubFor(null);
                            }}
                            className="flex gap-1 pt-1"
                          >
                            <input
                              autoFocus
                              value={newSubName}
                              onChange={(e) => setNewSubName(e.target.value)}
                              placeholder="新子分类名"
                              className="h-7 flex-1 rounded-md border border-zinc-200 bg-white px-2 text-[11.5px] outline-none focus:border-zinc-900"
                            />
                            <button
                              type="submit"
                              className="h-7 rounded-md bg-zinc-900 px-2 text-[11px] font-semibold text-white"
                            >
                              加
                            </button>
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCatName.trim()) return;
                onAddCategory(newCatName.trim());
                setNewCatName('');
              }}
              className="mt-3 flex gap-1.5 border-t border-zinc-100 pt-2.5"
            >
              <input
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="新增一级分类…"
                className="h-7 flex-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 text-[11.5px] outline-none focus:border-zinc-900 focus:bg-white"
              />
              <button
                type="submit"
                className="h-7 rounded-md border border-zinc-200 bg-white px-2 text-[11.5px] font-medium text-zinc-700 hover:border-zinc-900"
              >
                添加
              </button>
            </form>
          </div>

          {/* Note List */}
          <div className="iu-panel p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[12px] font-semibold text-zinc-900">
                笔记列表 <span className="num text-zinc-400">({filteredNotes.length})</span>
              </span>
            </div>
            {allTags.length > 0 && (
              <div className="mb-2.5 flex flex-wrap gap-1">
                {allTags.slice(0, 8).map((tag) => (
                  <button
                    key={tag}
                    onClick={() => setTagFilter((t) => (t === tag ? '' : tag))}
                    className={`rounded-full border px-2 py-0.5 text-[10.5px] transition ${
                      tagFilter === tag
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-400'
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
            <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-0.5">
              {filteredNotes.length === 0 ? (
                <div className="py-6 text-center text-[12px] text-zinc-400">该分类下暂无笔记</div>
              ) : (
                filteredNotes.map((n) => {
                  const active = !activeLocalFile && activeNote?.id === n.id;
                  return (
                    <button
                      key={n.id}
                      onClick={() => {
                        setSelectedLocalFileId(null);
                        setSelectedNoteId(n.id);
                      }}
                      className={`w-full rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-200 bg-white text-zinc-800 hover:border-zinc-400'
                      }`}
                    >
                      <div className="truncate text-[13px] font-semibold">{n.title || '未命名笔记'}</div>
                      <div className={`mt-1 flex items-center justify-between text-[11px] ${active ? 'text-zinc-300' : 'text-zinc-400'}`}>
                        <span className="num">{n.date}</span>
                        <span className="num">进度 {n.progress}%</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Synced Local Documents (.md / .txt) inside NotesView */}
          <div className="iu-panel border-t-2 border-t-blue-600 p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-zinc-900">
                本地导入文档 <span className="num text-zinc-400">({store.localFiles.length})</span>
              </span>
              <label className="iu-pressable inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 text-[11px] font-medium text-zinc-700 hover:border-zinc-900">
                <Upload className="h-3 w-3" />
                导入
                <input
                  type="file"
                  accept=".txt,.md"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleQuickUploadLocalFile(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-0.5">
              {store.localFiles.length === 0 ? (
                <div className="py-4 text-center text-[11.5px] text-zinc-400">
                  暂无本地导入文档，可在此或「本地文档」页上传
                </div>
              ) : (
                store.localFiles.map((f) => {
                  const active = activeLocalFile?.id === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() => setSelectedLocalFileId(f.id)}
                      className={`w-full rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-zinc-200 bg-white text-zinc-800 hover:border-blue-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-[12.5px] font-medium">{f.originalName}</span>
                        <span
                          className={`shrink-0 rounded px-1 py-0.5 font-mono text-[9.5px] font-semibold uppercase ${
                            active
                              ? 'bg-white/20 text-white'
                              : f.ext === 'md'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'bg-zinc-100 text-zinc-600'
                          }`}
                        >
                          {f.ext}
                        </span>
                      </div>
                      <div className={`mt-1 text-[10.5px] ${active ? 'text-blue-100' : 'text-zinc-400'}`}>
                        <span className="num">{formatFileSize(f.size)}</span> · {f.category}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Workspace */}
        <div className="xl:col-span-8 2xl:col-span-9">{!isFullscreen && workspaceContent}</div>
      </div>
    </>
  );
}
