/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Rich text editor (Tiptap), loaded on demand: Tiptap and ProseMirror are only downloaded the first time
 * a screen opens the editor (medical note, campaign).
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

/** The editor; while Tiptap arrives (only the first time), a placeholder. */
export function RichEditor(props: RichEditorProps): Element {
  return (
    <Loading fallback={<div class="rich lazy-loading" aria-busy="true" />}>
      <RichEditorImpl {...props} />
    </Loading>
  );
}
