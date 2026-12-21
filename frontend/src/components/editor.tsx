import { Placeholder } from '@tiptap/extensions';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  ChevronDown,
  Code,
  Heading,
  Italic,
  List,
  ListOrdered,
  Redo2,
  SquareCode,
  Strikethrough,
  TextQuote,
  Undo2,
  type LucideIcon,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Menu, MenuItem } from '@/components/ui/menu';

import type { Editor as TiptapEditor } from '@tiptap/react';

const chain = (editor: TiptapEditor) => editor.chain().focus();

const LEVELS = [1, 2, 3] as const;

interface Tool {
  label: string;
  icon: LucideIcon;
  /** Node or mark name, used to show the pressed state */
  name: string;
  run: (editor: TiptapEditor) => void;
}

const BLOCKS: Tool[] = [
  {
    label: 'Bullet list',
    icon: List,
    name: 'bulletList',
    run: (e) => chain(e).toggleBulletList().run(),
  },
  {
    label: 'Ordered list',
    icon: ListOrdered,
    name: 'orderedList',
    run: (e) => chain(e).toggleOrderedList().run(),
  },
  {
    label: 'Blockquote',
    icon: TextQuote,
    name: 'blockquote',
    run: (e) => chain(e).toggleBlockquote().run(),
  },
  {
    label: 'Code block',
    icon: SquareCode,
    name: 'codeBlock',
    run: (e) => chain(e).toggleCodeBlock().run(),
  },
];
const MARKS: Tool[] = [
  {
    label: 'Bold',
    icon: Bold,
    name: 'bold',
    run: (e) => chain(e).toggleBold().run(),
  },
  {
    label: 'Italic',
    icon: Italic,
    name: 'italic',
    run: (e) => chain(e).toggleItalic().run(),
  },
  {
    label: 'Strikethrough',
    icon: Strikethrough,
    name: 'strike',
    run: (e) => chain(e).toggleStrike().run(),
  },
  {
    label: 'Inline code',
    icon: Code,
    name: 'code',
    run: (e) => chain(e).toggleCode().run(),
  },
];

const Divider = () => <span className='bg-border mx-1 h-5 w-px' />;

const Toolbar = ({ editor }: { editor: TiptapEditor }) => {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      active: [...BLOCKS, ...MARKS]
        .filter(({ name }) => editor.isActive(name))
        .map(({ name }) => name),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  });

  const tools = (list: Tool[]) =>
    list.map(({ label, icon: Icon, name, run }) => (
      <Button
        key={name}
        variant='ghost'
        size='icon'
        aria-label={label}
        aria-pressed={state.active.includes(name)}
        className='aria-pressed:bg-accent size-8'
        onClick={() => run(editor)}
      >
        <Icon />
      </Button>
    ));

  return (
    <div
      role='toolbar'
      aria-label='Formatting'
      className='bg-background sticky top-16 z-10 flex flex-wrap items-center gap-0.5 rounded-t-lg p-2'
    >
      <Button
        variant='ghost'
        size='icon'
        className='size-8'
        aria-label='Undo'
        disabled={!state.canUndo}
        onClick={() => chain(editor).undo().run()}
      >
        <Undo2 />
      </Button>
      <Button
        variant='ghost'
        size='icon'
        className='size-8'
        aria-label='Redo'
        disabled={!state.canRedo}
        onClick={() => chain(editor).redo().run()}
      >
        <Redo2 />
      </Button>
      <Divider />
      <Menu
        align='start'
        trigger={
          <Button
            variant='ghost'
            size='sm'
            className='gap-0.5 px-1.5'
            aria-label='Heading'
          >
            <Heading />
            <ChevronDown className='size-3!' />
          </Button>
        }
      >
        {LEVELS.map((level) => (
          <MenuItem
            key={level}
            onSelect={() => chain(editor).toggleHeading({ level }).run()}
          >
            Heading {level}
          </MenuItem>
        ))}
        <MenuItem onSelect={() => chain(editor).setParagraph().run()}>
          Paragraph
        </MenuItem>
      </Menu>
      {tools(BLOCKS)}
      <Divider />
      {tools(MARKS)}
    </div>
  );
};

interface Props {
  content: string;
  onChange: (html: string) => void;
}

/** Rich text editor. `content` is only the initial value. */
export const Editor = ({ content, onChange }: Props) => {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [...LEVELS] } }),
      Placeholder.configure({ placeholder: 'Write your story…' }),
    ],
    content,
    editorProps: {
      attributes: { 'aria-label': 'Content', role: 'textbox' },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  return (
    <div className='rounded-lg border'>
      <Toolbar editor={editor} />
      <EditorContent
        editor={editor}
        className='flex min-h-80 flex-col px-4 pb-4 [&>div]:grow'
      />
    </div>
  );
};
