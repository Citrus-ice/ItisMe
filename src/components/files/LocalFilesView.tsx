import { useState, useEffect, useMemo } from 'react';
import {
  Upload,
  FileText,
  ExternalLink,
  Download,
  Trash2,
  Search,
  Tag,
  Eye,
  Code,
  X,
} from 'lucide-react';
import type { LocalFileItem } from '../../types';
import { formatFileSize } from '../../utils/date';
import { deleteLocalFile, getLocalFileContent, openLocalFile, uploadLocalFile } from '../../api/client';
import { RichMarkdownCard } from '../common/RichMarkdownCard';

interface LocalFilesViewProps {
  files: LocalFileItem[];
  initialSelectedId?: string;
  onFileAdded: (file: LocalFileItem) => void;
  onFileUpdated: (file: LocalFileItem) => void;
  onFileDeleted: (id: string) => void;
  onNotify: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

export function LocalFilesView({
  files,
  initialSelectedId,
  onFileAdded,
  onFileUpdated,
  onFileDeleted,
  onNotify,
}: LocalFilesViewProps) {
  const [selectedId, setSelectedId] = useState<string>(initialSelectedId || files[0]?.id || '');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [content, setContent] = useState<string>('');
  const [loadingContent, setLoadingContent] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [newTag, setNewTag] = useState('');

  const [uploadCategory, setUploadCategory] = useState('学习资料');
  const [uploadOverview, setUploadOverview] = useState('');
  const [uploadTags, setUploadTags] = useState('');

  const categories = useMemo(() => {
    const s = new Set<string>();
    files.forEach((f) => s.add(f.category || '未分类'));
    return Array.from(s);
  }, [files]);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter((f) => {
      if (catFilter && f.category !== catFilter) return false;
      if (!q) return true;
      return (
        f.originalName.toLowerCase().includes(q) ||
        f.overview.toLowerCase().includes(q) ||
        f.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [files, search, catFilter]);

  const activeFile = files.find((f) => f.id === selectedId) || filteredFiles[0] || null;

  useEffect(() => {
    if (!activeFile) {
      setContent('');
      return;
    }
    let cancelled = false;
    setLoadingContent(true);
    getLocalFileContent(activeFile.id)
      .then((res) => {
        if (!cancelled) setContent(res.content);
      })
      .catch((err) => {
        if (!cancelled) {
          setContent('');
          onNotify(err.message || '读取文档失败', 'error');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingContent(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeFile?.id]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(fileList)) {
        const lower = file.name.toLowerCase();
        if (!lower.endsWith('.txt') && !lower.endsWith('.md')) {
          onNotify(`跳过不支持的格式：${file.name}（仅支持 .txt / .md）`, 'error');
          continue;
        }
        const tags = uploadTags
          .split(/[,，\s]+/)
          .map((t) => t.trim())
          .filter(Boolean);
        const created = await uploadLocalFile(file, {
          category: uploadCategory.trim() || '未分类',
          overview: uploadOverview.trim(),
          tags,
        });
        onFileAdded(created);
        setSelectedId(created.id);
      }
      setUploadOverview('');
      setUploadTags('');
      onNotify('本地文档已归档入库（同步显示在思考笔记侧栏）', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '上传失败';
      onNotify(msg, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleOpenLocal = async (file: LocalFileItem) => {
    try {
      const res = await openLocalFile(file.id);
      onNotify(`已调用系统默认程序打开：${res.opened}`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '本地打开失败';
      onNotify(msg, 'error');
    }
  };

  const handleDelete = async (file: LocalFileItem) => {
    try {
      await deleteLocalFile(file.id);
      onFileDeleted(file.id);
      if (selectedId === file.id) setSelectedId('');
      onNotify('文档已从档案库移除', 'default');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '删除失败';
      onNotify(msg, 'error');
    }
  };

  return (
    <div className="flex flex-col gap-3 lg:h-[calc(100vh-108px)]">
      {/* Compact Upload Dropzone Bar */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFilesSelected(e.dataTransfer.files);
        }}
        className={`iu-panel shrink-0 px-4 py-3 transition ${dragOver ? 'border-zinc-900 bg-zinc-50' : ''}`}
      >
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700">
              <Upload className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-zinc-900">
                归档本地 .txt / .md 文档
                <span className="ml-2 text-[11px] font-normal text-zinc-400">上传后同步在「思考笔记」侧栏可见</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value)}
              placeholder="分类"
              className="h-8 w-[92px] rounded-lg border border-zinc-200 bg-white px-2 text-[12px] outline-none focus:border-zinc-900"
            />
            <input
              value={uploadOverview}
              onChange={(e) => setUploadOverview(e.target.value)}
              placeholder="可选：自定义概览"
              className="h-8 w-[150px] rounded-lg border border-zinc-200 bg-white px-2 text-[12px] outline-none focus:border-zinc-900"
            />
            <input
              value={uploadTags}
              onChange={(e) => setUploadTags(e.target.value)}
              placeholder="标签"
              className="h-8 w-[100px] rounded-lg border border-zinc-200 bg-white px-2 text-[12px] outline-none focus:border-zinc-900"
            />
            <label className="iu-pressable inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-[12px] font-semibold text-white hover:bg-zinc-700">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? '上传中…' : '选择文件'}
              <input
                type="file"
                accept=".txt,.md"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Full-Height Split View: File List + Expanded Live Reader */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left List */}
        <div className="iu-panel flex min-h-0 flex-col p-3.5 space-y-2.5 xl:col-span-4 2xl:col-span-3">
          <div className="relative shrink-0">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="筛选文件名、概览或标签…"
              className="h-8.5 w-full rounded-lg border border-zinc-200 bg-zinc-50 pl-8 pr-3 py-1.5 text-[12.5px] outline-none focus:border-zinc-900 focus:bg-white"
            />
          </div>

          <div className="flex shrink-0 flex-wrap gap-1.5">
            <button
              onClick={() => setCatFilter('')}
              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                catFilter === '' ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-600'
              }`}
            >
              全部 ({files.length})
            </button>
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setCatFilter((prev) => (prev === c ? '' : c))}
                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                  catFilter === c ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-600'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
            {filteredFiles.length === 0 ? (
              <div className="py-10 text-center text-[12.5px] text-zinc-400">暂无匹配的本地文档</div>
            ) : (
              filteredFiles.map((f) => {
                const active = activeFile?.id === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => setSelectedId(f.id)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-white hover:border-zinc-900'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className={`h-4 w-4 shrink-0 ${active ? 'text-zinc-300' : 'text-zinc-500'}`} />
                        <span className="truncate text-[13px] font-semibold">{f.originalName}</span>
                      </div>
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          active
                            ? 'border-white/20 bg-white/10 text-zinc-100'
                            : f.ext === 'md'
                              ? 'border-blue-200 bg-blue-50 text-blue-700'
                              : 'border-zinc-200 bg-zinc-50 text-zinc-600'
                        }`}
                      >
                        {f.ext}
                      </span>
                    </div>
                    {f.overview && (
                      <p className={`mt-1.5 line-clamp-2 text-[12px] ${active ? 'text-zinc-300' : 'text-zinc-500'}`}>
                        {f.overview}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px] text-zinc-400">
                      <span className="num">{formatFileSize(f.size)}</span>
                      <span>·</span>
                      <span>{f.category}</span>
                      {f.tags.map((t) => (
                        <span
                          key={t}
                          className={`rounded px-1 py-0.2 ${
                            active ? 'bg-white/10 text-zinc-200' : 'bg-zinc-100 text-zinc-600'
                          }`}
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Preview & Metadata Editor (fills remaining viewport height) */}
        <div className="iu-panel flex min-h-0 flex-col overflow-hidden xl:col-span-8 2xl:col-span-9">
          {!activeFile ? (
            <div className="flex flex-1 min-h-[420px] flex-col items-center justify-center gap-2 text-zinc-400">
              <FileText className="h-8 w-8" />
              <span className="text-[13px]">选择左侧文档进行精排预览、编辑概览或本地打开</span>
            </div>
          ) : (
            <>
              <div className="shrink-0 border-b border-zinc-100 px-4 py-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-[16px] font-semibold text-zinc-900">{activeFile.originalName}</h3>
                    <div className="num mt-0.5 text-[11px] text-zinc-400">
                      {activeFile.ext.toUpperCase()} · {formatFileSize(activeFile.size)} · 上传于 {activeFile.uploadedAt.slice(0, 10)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeFile.ext === 'md' && (
                      <button
                        onClick={() => setShowRaw((v) => !v)}
                        className="iu-pressable inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[12px] font-medium text-zinc-700 hover:border-zinc-900"
                      >
                        {showRaw ? <Eye className="h-3.5 w-3.5" /> : <Code className="h-3.5 w-3.5" />}
                        {showRaw ? '排版预览' : '查看源码'}
                      </button>
                    )}
                    <button
                      onClick={() => handleOpenLocal(activeFile)}
                      className="iu-pressable inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-900 px-3 text-[12px] font-semibold text-white hover:bg-zinc-700"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      本地打开
                    </button>
                    <a
                      href={`/api/files/${encodeURIComponent(activeFile.id)}/download`}
                      className="iu-pressable inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-900"
                      title="下载副本"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    <button
                      onClick={() => handleDelete(activeFile)}
                      className="iu-pressable inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-400 hover:border-rose-300 hover:text-rose-600"
                      title="删除文档"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline editable Overview + Category + Tags */}
                <div className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 sm:flex-row sm:items-center">
                  <input
                    value={activeFile.overview}
                    onChange={(e) => onFileUpdated({ ...activeFile, overview: e.target.value })}
                    placeholder="写一段自定义概览…"
                    className="h-7 flex-1 rounded-md border border-zinc-200 bg-white px-2 text-[12px] outline-none focus:border-zinc-900"
                  />
                  <input
                    value={activeFile.category}
                    onChange={(e) => onFileUpdated({ ...activeFile, category: e.target.value })}
                    placeholder="分类"
                    className="h-7 w-full sm:w-[96px] rounded-md border border-zinc-200 bg-white px-2 text-[12px] outline-none focus:border-zinc-900"
                  />
                  <div className="flex flex-wrap items-center gap-1">
                    <Tag className="h-3 w-3 text-zinc-400" />
                    {activeFile.tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-0.5 rounded-full border border-zinc-200 bg-white px-1.5 py-0.5 text-[10.5px] text-zinc-700"
                      >
                        #{t}
                        <button
                          onClick={() =>
                            onFileUpdated({ ...activeFile, tags: activeFile.tags.filter((x) => x !== t) })
                          }
                          className="text-zinc-400 hover:text-zinc-900"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </span>
                    ))}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const v = newTag.trim();
                        if (!v || activeFile.tags.includes(v)) return;
                        onFileUpdated({ ...activeFile, tags: [...activeFile.tags, v] });
                        setNewTag('');
                      }}
                    >
                      <input
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        placeholder="+标签"
                        className="h-6 w-[60px] rounded-full border border-dashed border-zinc-300 bg-white px-2 text-[10.5px] outline-none focus:border-zinc-900"
                      />
                    </form>
                  </div>
                </div>
              </div>

              {/* Full-height Document Reader Area */}
              <div className="min-h-0 flex-1 overflow-y-auto bg-[#fafafa] p-4 md:p-5">
                {loadingContent ? (
                  <div className="py-16 text-center text-[13px] text-zinc-400">正在读取文档内容…</div>
                ) : (
                  <RichMarkdownCard
                    markdown={content}
                    plainRaw={activeFile.ext === 'txt' || showRaw}
                    badge={activeFile.category || '本地文档'}
                    meta={`${activeFile.ext.toUpperCase()} · ${formatFileSize(activeFile.size)}`}
                    footerLeft={activeFile.originalName}
                    footerRight="CardCraft 精排 · 本地档案"
                    terminalPath={`~/uploads/${activeFile.originalName}`}
                    defaultTheme="ink"
                  />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
