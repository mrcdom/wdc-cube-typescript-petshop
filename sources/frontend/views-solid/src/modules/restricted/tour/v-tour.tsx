/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Welcome: the dialog content (the frame and the title belong to the root). Pages with icon, title and paragraphs,
 * and the navigation between them.
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { TourScope } from 'petshop-frontend-presentation/tour';
import { Button } from '../../../components/ui';
import './tour.css';

/** The tour. */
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
          {t('tour.previous')}
        </Button>
        <div class="tour-dots" role="tablist" aria-label={t('tour.pages')}>
          <For each={s.pages}>
            {(_, index) => (
              <button
                type="button"
                role="tab"
                class={['tour-dot', index() + 1 === s.page && 'tour-dot-current']}
                aria-selected={index() + 1 === s.page ? 'true' : 'false'}
                aria-label={t('tour.page', { page: index() + 1 })}
                onClick={() => void s.onPage(index() + 1)}
              />
            )}
          </For>
        </div>
        <Show
          when={!s.isLast}
          fallback={
            <Button variant="primary" onClick={() => void s.onClose()}>
              {t('tour.start')}
            </Button>
          }
        >
          <Button variant="primary" onClick={() => void s.onPage(s.page + 1)}>
            {t('tour.next')}
          </Button>
        </Show>
      </footer>
    </div>
  );
}

/** Registers the tour view. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(TourScope, TourView);
}
