import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import Underline from '@tiptap/extension-underline';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Placeholder from '@tiptap/extension-placeholder';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Highlighter,
  Heading2,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Code2,
  Minus,
  Strikethrough,
} from 'lucide-react';

interface RichEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  tall?: boolean;
}

const ACCENT_COLORS = [
  { label: '默认墨黑', color: '#3f3f46' },
  { label: '蓝', color: '#1d4ed8' },
  { label: '绿', color: '#047857' },
  { label: '琥珀', color: '#b45309' },
  { label: '玫红', color: '#be123c' },
];

export function RichEditor({ value, onChange, placeholder = '开始记录…', tall = false }: RichEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      Highlight.configure({ multicolor: false }),
      TextStyle,
      Color,
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder }),
    ],
    content: value || '',
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  if (!editor) return null;

  const btnClass = (active: boolean) =>
    `inline-flex h-7 w-7 items-center justify-center rounded-md transition ${
      active ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
    }`;

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white focus-within:border-zinc-900 transition">
      {/* Compact Formatting Toolbar */}
      <div className="flex flex-wrap items-center gap-0.5 border-b border-zinc-100 bg-zinc-50/70 px-2 py-1.5">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={btnClass(editor.isActive('heading', { level: 2 }))}
          title="小标题 H2"
        >
          <Heading2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={btnClass(editor.isActive('bold'))}
          title="加粗"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={btnClass(editor.isActive('italic'))}
          title="斜体"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={btnClass(editor.isActive('underline'))}
          title="下划线"
        >
          <UnderlineIcon className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleStrike().run()}
          className={btnClass(editor.isActive('strike'))}
          title="删除线"
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHighlight().run()}
          className={btnClass(editor.isActive('highlight'))}
          title="荧光高亮"
        >
          <Highlighter className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-zinc-200" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btnClass(editor.isActive('bulletList'))}
          title="无序列表"
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={btnClass(editor.isActive('orderedList'))}
          title="有序列表"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleTaskList().run()}
          className={btnClass(editor.isActive('taskList'))}
          title="待办勾选列表"
        >
          <ListChecks className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-zinc-200" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={btnClass(editor.isActive('blockquote'))}
          title="引用块"
        >
          <Quote className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          className={btnClass(editor.isActive('codeBlock'))}
          title="代码块"
        >
          <Code2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          className={btnClass(false)}
          title="分割线"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-zinc-200" />

        {/* Subtle restrained text color dots */}
        <div className="flex items-center gap-1 px-1">
          {ACCENT_COLORS.map((c) => (
            <button
              key={c.color}
              type="button"
              onClick={() => editor.chain().focus().setColor(c.color).run()}
              className="h-3.5 w-3.5 rounded-full border border-black/15 transition hover:scale-110"
              style={{ backgroundColor: c.color }}
              title={`文字颜色：${c.label}`}
            />
          ))}
        </div>
      </div>

      <div className={`tiptap-editor px-3.5 py-2.5 ${tall ? 'tiptap-tall' : ''}`}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
