/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Boas-vindas: o conteúdo do diálogo (o quadro e o título são da raiz). Páginas com ícone, título e parágrafos,
 * e a navegação entre elas.
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { TourScope } from 'petshop-presentation/tour';
import { Button } from '../../../components/ui';
import './tour.css';

/** O tour. */
export function TourView(props: ViewProps<TourScope>): Element {
  const s = props.scope;
  const current = () => s.pages[s.page - 1];
  return (
    <div class="tour">
      <Show when={current()}>
        {(page) => (
          <article class="tour-page">
            <span class="tour-icon" style={{ background: page().color }} aria-hidden="true">
              {page().icon}
            </span>
            <h2 class="tour-title">{page().title}</h2>
            <For each={page().paragraphs}>{(text) => <p>{text}</p>}</For>
          </article>
        )}
      </Show>
      <footer class="tour-nav">
        <Button disabled={s.page <= 1} onClick={() => void s.onPage(s.page - 1)}>
          ‹ Anterior
        </Button>
        <div class="tour-dots" role="tablist" aria-label="Páginas">
          <For each={s.pages}>
            {(_, index) => (
              <button
                type="button"
                role="tab"
                class={['tour-dot', index() + 1 === s.page && 'tour-dot-current']}
                aria-selected={index() + 1 === s.page ? "true" : "false"}
                aria-label={`Página ${index() + 1}`}
                onClick={() => void s.onPage(index() + 1)}
              />
            )}
          </For>
        </div>
        <Show
          when={!s.isLast}
          fallback={
            <Button variant="primary" onClick={() => void s.onClose()}>
              Começar
            </Button>
          }
        >
          <Button variant="primary" onClick={() => void s.onPage(s.page + 1)}>
            Próximo ›
          </Button>
        </Show>
      </footer>
    </div>
  );
}

/** Registra a view do tour. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(TourScope, TourView);
}
