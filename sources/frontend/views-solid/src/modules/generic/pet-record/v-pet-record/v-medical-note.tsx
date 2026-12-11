/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { MedicalNoteScope } from 'petshop-frontend-presentation/pet-record';

/** A medical note entry (stored HTML, read-only). */
export function MedicalNoteView(props: ViewProps<MedicalNoteScope>): Element {
  const s = props.scope;
  return (
    <article class="card note">
      <header class="note-head">
        <strong>{s.whenLabel}</strong> · {s.vetName}
      </header>
      {/* HTML coming from the medical notes API (the editor only produces simple markup) */}
      <div class="rich-html" innerHTML={s.html} />
      <Show when={s.attachments.length}>
        <ul class="attachments">
          <For each={s.attachments}>
            {(item) => (
              <li>
                <a href={item.url} target="_blank" rel="noopener">
                  📎 {item.name}
                </a>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </article>
  );
}
