/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Implementação do editor rico (carregada sob demanda pelo `RichEditor` de `rich-editor.tsx`), sobre o Tiptap (MIT): negrito, itálico, sublinhado, títulos, listas, link, tabela e imagem,
 * com a opção de ver e editar o HTML. O conteúdo é do scope (`value`); a view avisa cada mudança (`onChange`) e,
 * quando o scope muda por fora (gravou, descartou), o editor recebe o valor novo.
 */
import { Editor } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import StarterKit from '@tiptap/starter-kit';
import { createEffect, createSignal, For, onCleanup, onSettled, Show, type Element } from 'solid-js';
import { Checkbox } from '../form/checkbox';
import { t } from 'petshop-frontend-presentation/i18n';

import type { RichEditorProps } from './rich-editor';

type Tool = { label: string; title: string; run: (e: Editor) => void; active?: (e: Editor) => boolean };

/** As ferramentas, com os títulos no idioma atual. */
const tools = (): Tool[][] => [
  [
    { label: 'B', title: t('components.rich.bold'), run: (e) => e.chain().focus().toggleBold().run(), active: (e) => e.isActive('bold') },
    { label: 'I', title: t('components.rich.italic'), run: (e) => e.chain().focus().toggleItalic().run(), active: (e) => e.isActive('italic') },
    { label: 'U', title: t('components.rich.underline'), run: (e) => e.chain().focus().toggleUnderline().run(), active: (e) => e.isActive('underline') },
    { label: 'S', title: t('components.rich.strike'), run: (e) => e.chain().focus().toggleStrike().run(), active: (e) => e.isActive('strike') },
  ],
  [
    { label: 'T1', title: t('components.rich.heading'), run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(), active: (e) => e.isActive('heading') },
    { label: '•', title: t('components.rich.list'), run: (e) => e.chain().focus().toggleBulletList().run(), active: (e) => e.isActive('bulletList') },
    { label: '1.', title: t('components.rich.orderedList'), run: (e) => e.chain().focus().toggleOrderedList().run(), active: (e) => e.isActive('orderedList') },
    { label: '❝', title: t('components.rich.quote'), run: (e) => e.chain().focus().toggleBlockquote().run(), active: (e) => e.isActive('blockquote') },
  ],
  [
    {
      label: '🔗',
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
      label: '🖼',
      title: t('components.rich.image'),
      run: (e) => {
        const url = window.prompt(t('components.rich.imagePrompt'), 'https://');
        if (url) e.chain().focus().setImage({ src: url }).run();
      },
    },
    { label: '▦', title: t('components.rich.table'), run: (e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
    { label: '⌫', title: t('components.rich.clearFormat'), run: (e) => e.chain().focus().unsetAllMarks().clearNodes().run() },
  ],
];

/** O editor. */
export default function RichEditor(props: RichEditorProps): Element {
  let host!: HTMLDivElement;
  let editor: Editor | undefined;
  const [source, setSource] = createSignal(false);
  // muda a cada transação: as marcas de "ativo" da barra releem o editor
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

  // valor novo vindo do scope (gravou, descartou): o editor acompanha, sem eco do que ele mesmo mandou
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
                      disabled={source()}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => editor && tool.run(editor)}
                    >
                      {tool.label}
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
