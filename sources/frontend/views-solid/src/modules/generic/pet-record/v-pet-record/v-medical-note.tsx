/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { MedicalNoteScope } from 'petshop-frontend-presentation/pet-record';

/** Uma anotação do prontuário (HTML gravado, só leitura). */
export function MedicalNoteView(props: ViewProps<MedicalNoteScope>): Element {
  const s = props.scope;
  return (
    <article class="card note">
      <header class="note-head">
        <strong>{s.whenLabel}</strong> · {s.vetName}
      </header>
      {/* HTML vindo da API do prontuário (o editor só produz marcação simples) */}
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
