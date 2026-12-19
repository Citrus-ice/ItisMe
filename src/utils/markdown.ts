import { marked, Renderer } from 'marked';
import DOMPurify from 'dompurify';

const LANG_DISPLAY: Record<string, string> = {
  js: 'JS',
  javascript: 'JS',
  ts: 'TS',
  typescript: 'TS',
  sql: 'SQL',
  bash: 'BASH',
  sh: 'SHELL',
  shell: 'SHELL',
  json: 'JSON',
  py: 'PYTHON',
  python: 'PYTHON',
  yml: 'YAML',
  yaml: 'YAML',
  java: 'JAVA',
  css: 'CSS',
  html: 'HTML',
  plaintext: 'TEXT',
  text: 'TEXT',
};

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Ported from CardCraft (D:\Study\card-craft/src/utils/markdown.ts)
 * Fix CommonMark edge case where `**加粗：**紧跟中文` fails to render bold.
 */
function fixCjkBoldBoundaries(text: string): string {
  return text.replace(
    /\*\*([^*\n]+?[：:，,。！？；、）】》”’])\*\*(?=[^\s\p{P}])/gu,
    '**$1** ',
  );
}

function preprocessOutsideFences(source: string): string {
  const lines = source.split('\n');
  const out: string[] = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;

  for (const line of lines) {
    const match = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (match) {
      const marker = match[1];
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
        out.push(line);
        continue;
      }
      if (marker[0] === fenceChar && marker.length >= fenceLen) {
        inFence = false;
        out.push(line);
        continue;
      }
    }
    if (inFence) {
      out.push(line);
    } else {
      const parts = line.split(/(`+[^`]*`+)/g);
      out.push(parts.map((part, idx) => (idx % 2 === 1 ? part : fixCjkBoldBoundaries(part))).join(''));
    }
  }
  return out.join('\n');
}

const renderer = new Renderer();
renderer.code = ({ text, lang }) => {
  const rawLang = (lang || '').trim().split(/\s+/)[0].toLowerCase();
  const displayLang = LANG_DISPLAY[rawLang] || (rawLang ? rawLang.toUpperCase() : 'CODE');
  return `<div class="cc-code-wrap"><div class="cc-code-head"><span class="cc-code-lang">${escapeHtml(
    displayLang,
  )}</span></div><pre><code>${escapeHtml(text)}</code></pre></div>`;
};

export function renderEnhancedMarkdown(source: string): string {
  const preprocessed = preprocessOutsideFences(source || '');
  const raw = marked.parse(preprocessed, {
    async: false,
    gfm: true,
    breaks: true,
    renderer,
  }) as string;
  return DOMPurify.sanitize(raw);
}
