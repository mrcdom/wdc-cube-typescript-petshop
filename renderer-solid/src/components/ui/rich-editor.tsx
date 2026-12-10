/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Editor de texto rico (Tiptap), carregado sob demanda: o Tiptap e o ProseMirror só são baixados na primeira vez
 * que uma tela abre o editor (prontuário, campanha).
 */
import { lazy, Loading, type Element } from 'solid-js';

export type RichEditorProps = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  ariaLabel?: string;
};

const RichEditorImpl = lazy(() => import('./rich-editor-impl'));

/** O editor; enquanto o Tiptap chega (só na primeira vez), um espaço reservado. */
export function RichEditor(props: RichEditorProps): Element {
  return (
    <Loading fallback={<div class="rich lazy-loading" aria-busy="true" />}>
      <RichEditorImpl {...props} />
    </Loading>
  );
}
