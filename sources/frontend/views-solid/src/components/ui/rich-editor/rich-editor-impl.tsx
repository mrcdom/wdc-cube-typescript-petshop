/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Rich editor implementation (loaded on demand by the `RichEditor` in `rich-editor.tsx`), on top of Tiptap (MIT): bold, italic, underline, headings, lists, link, table and image,
 * with the option to view and edit the HTML. The content belongs to the scope (`value`); the view reports each change (`onChange`) and,
 * when the scope changes from outside (saved, discarded), the editor receives the new value.
 */
import { Editor } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import StarterKit from '@tiptap/starter-kit';
import { createEffect, createSignal, For, onCleanup, onSettled, Show, type Element } from 'solid-js';
import { Checkbox } from '../form/checkbox';
import { Icon } from '../icon/icon';
import { t } from 'petshop-frontend-presentation/i18n';

import type { RichEditorProps } from './rich-editor';

/** A tool: its drawing (the catalog's `Icon`; no text on the button, so its name is the title alone: WCAG 2.5.3). */
type Tool = { icon: string; title: string; run: (e: Editor) => void; active?: (e: Editor) => boolean };

/** The tools, with the titles in the current language. */
const tools = (): Tool[][] => [
  [
    { icon: 'bold', title: t('components.rich.bold'), run: (e) => e.chain().focus().toggleBold().run(), active: (e) => e.isActive('bold') },
    { icon: 'italic', title: t('components.rich.italic'), run: (e) => e.chain().focus().toggleItalic().run(), active: (e) => e.isActive('italic') },
    { icon: 'underline', title: t('components.rich.underline'), run: (e) => e.chain().focus().toggleUnderline().run(), active: (e) => e.isActive('underline') },
    { icon: 'strike', title: t('components.rich.strike'), run: (e) => e.chain().focus().toggleStrike().run(), active: (e) => e.isActive('strike') },
  ],
  [
    {
      icon: 'heading',
      title: t('components.rich.heading'),
      run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
      active: (e) => e.isActive('heading'),
    },
    { icon: 'list', title: t('components.rich.list'), run: (e) => e.chain().focus().toggleBulletList().run(), active: (e) => e.isActive('bulletList') },
    {
      icon: 'ordered-list',
      title: t('components.rich.orderedList'),
      run: (e) => e.chain().focus().toggleOrderedList().run(),
      active: (e) => e.isActive('orderedList'),
    },
    { icon: 'quote', title: t('components.rich.quote'), run: (e) => e.chain().focus().toggleBlockquote().run(), active: (e) => e.isActive('blockquote') },
  ],
  [
    {
      icon: 'link',
      title: t('components.rich.link'),
      run: (e) => {
        const previous = e.getAttributes('link')['href'] as string | undefined;
        const url = window.prompt(t('components.rich.linkPrompt'), previous ?? 'https://');
        if (url === null) return;
        if (!url) e.chain().focus().unsetLink().run();
        else e.chain().focus().setLink({ href: url }).run();
      },
      active: (e) => e.isActive('link'),
    },
    {
      icon: 'image',
      title: t('components.rich.image'),
      run: (e) => {
        const url = window.prompt(t('components.rich.imagePrompt'), 'https://');
        if (url) e.chain().focus().setImage({ src: url }).run();
      },
    },
    { icon: 'table', title: t('components.rich.table'), run: (e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
    { icon: 'clear-format', title: t('components.rich.clearFormat'), run: (e) => e.chain().focus().unsetAllMarks().clearNodes().run() },
  ],
];

/** The editor. */
export default function RichEditor(props: RichEditorProps): Element {
  let host!: HTMLDivElement;
  let editor: Editor | undefined;
  const [source, setSource] = createSignal(false);
  // changes on each transaction: the toolbar's "active" marks re-read the editor
  const [tick, setTick] = createSignal(0);

  onSettled(() => {
    editor = new Editor({
      element: host,
      extensions: [StarterKit.configure({ link: { openOnClick: false } }), Image, Table.configure({ resizable: false }), TableRow, TableHeader, TableCell],
      content: props.value,
      editable: !props.readOnly,
      editorProps: {
        attributes: { class: 'rich-content', 'aria-label': props.ariaLabel ?? t('components.rich.text'), 'data-placeholder': props.placeholder ?? '' },
      },
      onUpdate: ({ editor: e }) => props.onChange(e.isEmpty ? '' : e.getHTML()),
      onTransaction: () => setTick((n) => n + 1),
    });
    return () => editor?.destroy();
  });
  onCleanup(() => editor?.destroy());

  // new value coming from the scope (saved, discarded): the editor follows, without echoing what it sent itself
  createEffect(
    () => props.value,
    (value) => {
      if (!editor) return;
      const current = editor.isEmpty ? '' : editor.getHTML();
      if (value !== current) editor.commands.setContent(value || '', { emitUpdate: false });
    },
  );

  const isActive = (tool: Tool) => {
    tick();
    return !!editor && !!tool.active?.(editor);
  };

  return (
    <div class={['rich', props.readOnly && 'rich-readonly']}>
      <Show when={!props.readOnly}>
        <div class="rich-toolbar" role="toolbar" aria-label={t('components.rich.toolbar')}>
          <For each={tools()}>
            {(group) => (
              <div class="rich-group">
                <For each={group}>
                  {(tool) => (
                    <button
                      type="button"
                      class={['rich-tool', isActive(tool) && 'rich-tool-on']}
                      title={tool.title}
                      aria-label={tool.title}
                      aria-pressed={tool.active ? (isActive(tool) ? 'true' : 'false') : undefined}
                      disabled={source()}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => editor && tool.run(editor)}
                    >
                      <Icon name={tool.icon} size={16} />
                    </button>
                  )}
                </For>
              </div>
            )}
          </For>
        </div>
      </Show>
      <div ref={(el) => (host = el)} class="rich-host" hidden={source()} />
      <Show when={source()}>
        <textarea class="input textarea rich-source" aria-label="HTML" value={props.value} onInput={(event) => props.onChange(event.currentTarget.value)} />
      </Show>
      <Show when={!props.readOnly}>
        <Checkbox label={t('components.rich.source')} checked={source()} onChange={setSource} />
      </Show>
    </div>
  );
}
