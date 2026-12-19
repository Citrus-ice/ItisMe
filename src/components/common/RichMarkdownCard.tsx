import { useState, useMemo, useEffect } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import type { ReaderFontSize, ReaderThemeId } from '../../types';
import { renderEnhancedMarkdown } from '../../utils/markdown';

const THEME_OPTIONS: { id: ReaderThemeId; label: string; dot: string }[] = [
  { id: 'ink', label: '墨白', dot: '#18181b' },
  { id: 'apple', label: '极简白', dot: '#2563eb' },
  { id: 'retro', label: '复古纸', dot: '#9a3412' },
  { id: 'terminal', label: '终端黑', dot: '#34d399' },
];

const SIZE_OPTIONS: { id: ReaderFontSize; label: string }[] = [
  { id: 'sm', label: '小' },
  { id: 'md', label: '中' },
  { id: 'lg', label: '大' },
];

interface RichMarkdownCardProps {
  markdown?: string;
  htmlContent?: string;
  badge?: string;
  meta?: string;
  footerLeft?: string;
  footerRight?: string;
  terminalPath?: string;
  defaultTheme?: ReaderThemeId;
  defaultSize?: ReaderFontSize;
  allowFullscreen?: boolean;
  showControls?: boolean;
  plainRaw?: boolean;
  className?: string;
  onFullscreenChange?: (open: boolean) => void;
}

export function RichMarkdownCard({
  markdown,
  htmlContent,
  badge = '阅读卡片',
  meta,
  footerLeft = '墨迹 · ItisMe',
  footerRight = 'CardCraft 排版',
  terminalPath = '~/itisme/doc.md',
  defaultTheme = 'ink',
  defaultSize = 'md',
  allowFullscreen = true,
  showControls = true,
  plainRaw = false,
  className = '',
  onFullscreenChange,
}: RichMarkdownCardProps) {
  const [theme, setTheme] = useState<ReaderThemeId>(defaultTheme);
  const [fontSize, setFontSize] = useState<ReaderFontSize>(defaultSize);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFullscreen(false);
        onFullscreenChange?.(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen, onFullscreenChange]);

  const renderedHtml = useMemo(() => {
    if (plainRaw) return '';
    if (htmlContent !== undefined) return htmlContent;
    return renderEnhancedMarkdown(markdown || '');
  }, [markdown, htmlContent, plainRaw]);

  const toggleFullscreen = () => {
    setFullscreen((prev) => {
      const next = !prev;
      onFullscreenChange?.(next);
      return next;
    });
  };

  const controlsBar = showControls && (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="inline-flex items-center gap-0.5 rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5">
          {THEME_OPTIONS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTheme(t.id)}
              className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-0.5 text-[11px] font-medium transition ${
                theme === t.id
                  ? 'bg-white font-semibold text-zinc-900 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full border border-black/10"
                style={{ backgroundColor: t.dot }}
              />
              {t.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-0.5 rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5">
          {SIZE_OPTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setFontSize(s.id)}
              className={`rounded-[5px] px-2 py-0.5 text-[11px] font-medium transition ${
                fontSize === s.id
                  ? 'bg-white font-semibold text-zinc-900 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {allowFullscreen && (
        <button
          type="button"
          onClick={toggleFullscreen}
          className="iu-pressable inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11.5px] font-medium text-zinc-700 hover:border-zinc-900 hover:text-zinc-900"
          title={fullscreen ? '退出全屏 (Esc)' : '全屏放大阅读'}
        >
          {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          {fullscreen ? '退出全屏' : '放大阅读'}
        </button>
      )}
    </div>
  );

  const cardNode = (
    <div className={`cc-card cc-theme-${theme} cc-size-${fontSize} ${className}`}>
      {theme === 'terminal' && (
        <div className="cc-terminal-chrome">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
          </div>
          <span className="truncate px-2">{terminalPath}</span>
          <span style={{ color: '#34d399' }}>● READ</span>
        </div>
      )}

      <div className="cc-card-inner">
        {(badge || meta) && (
          <div className="cc-header-bar">
            <span className="cc-badge">{badge}</span>
            {meta && <span className="cc-meta num">{meta}</span>}
          </div>
        )}

        {plainRaw ? (
          <pre
            className="whitespace-pre-wrap break-words font-mono text-[13px] leading-relaxed"
            style={{ color: 'var(--cc-text-secondary)' }}
          >
            {markdown || ''}
          </pre>
        ) : (
          <div
            className="cc-prose"
            dangerouslySetInnerHTML={{ __html: renderedHtml }}
          />
        )}

        <div className="cc-footer-bar">
          <span>{footerLeft}</span>
          <span>{footerRight}</span>
        </div>
      </div>
    </div>
  );

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-[85] flex flex-col bg-[#f3f4f6]/98 backdrop-blur-xs">
        <div className="shrink-0 border-b border-zinc-200 bg-white px-5 py-3">
          <div className="mx-auto max-w-[960px]">{controlsBar}</div>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8">
          <div className="mx-auto max-w-[900px]">{cardNode}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {controlsBar}
      {cardNode}
    </div>
  );
}
