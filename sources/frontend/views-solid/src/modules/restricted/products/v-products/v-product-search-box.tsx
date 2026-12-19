/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { createSignal, createUniqueId, For, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import type { ViewProps } from 'wdc-cube-solid';
import type { ProductSearchBoxScope, SuggestionOption } from 'petshop-frontend-presentation/products';
import { Button } from '../../../../components/ui';

/**
 * The product list's search box: a combobox whose popover lists the suggestions the presentation offers. The
 * highlighted suggestion is view state (arrows move it; Enter applies it, or the text when none is highlighted;
 * Escape and leaving the box close the list); what is typed, applied or suggested belongs to the scope.
 */
export function ProductSearchBoxView(props: ViewProps<ProductSearchBoxScope>): Element {
  const s = props.scope;
  const id = createUniqueId();
  const listId = `${id}-list`;
  const optionId = (option: SuggestionOption) => `${id}-${option.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  // the highlighted row, valid only for the list it was chosen in (a new list starts with none)
  const [highlight, setHighlight] = createSignal<{ list: readonly SuggestionOption[]; index: number }>({ list: [], index: -1 });
  const active = () => (highlight().list === s.suggestions ? highlight().index : -1);
  const move = (step: number) => {
    const count = s.suggestions.length;
    if (count === 0) return;
    const next = active() < 0 ? (step > 0 ? 0 : count - 1) : (active() + step + count) % count;
    setHighlight({ list: s.suggestions, index: next });
  };
  const open = () => s.suggestions.length > 0;
  const activeOption = () => s.suggestions[active()];

  return (
    <>
      <div class="field toolbar-search">
        <label class="field-label" for={id}>
          {t('products.list.search')}
        </label>
        <div class="product-search-box">
          <input
            id={id}
            class="input"
            type="search"
            role="combobox"
            autocomplete="off"
            aria-autocomplete="list"
            aria-expanded={open() ? 'true' : 'false'}
            aria-controls={listId}
            aria-activedescendant={activeOption() ? optionId(activeOption()!) : undefined}
            placeholder={t('products.list.searchPlaceholder')}
            value={s.text}
            onInput={(event) => s.onSyncText(event.currentTarget.value)}
            onBlur={() => open() && s.onDismiss()}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                if (!open()) return;
                event.preventDefault();
                move(event.key === 'ArrowDown' ? 1 : -1);
              } else if (event.key === 'Enter') {
                event.preventDefault();
                const option = activeOption();
                if (option) void s.onPick(option.id);
                else void s.onSearch();
              } else if (event.key === 'Escape' && open()) {
                event.preventDefault();
                s.onDismiss();
              }
            }}
          />
          <ul id={listId} class="popover product-search-list" role="listbox" aria-label={t('products.list.suggestions')} hidden={!open()}>
            <For each={s.suggestions} keyed={(option: SuggestionOption) => option.id}>
              {(option, index) => (
                <li
                  id={optionId(option())}
                  role="option"
                  aria-selected={index() === active() ? 'true' : 'false'}
                  class={['select-item', 'product-search-option', index() === active() && 'product-search-active']}
                  // mousedown, not click: the input keeps the focus (its blur would close the list first)
                  onMouseDown={(event) => {
                    event.preventDefault();
                    void s.onPick(option().id);
                  }}
                  onMouseEnter={() => setHighlight({ list: s.suggestions, index: index() })}
                >
                  {/* the name is what the option shows, “value, kind, count” (the label in the name: WCAG 2.5.3); the
                      commas only for the ear */}
                  <span class="product-search-value">{option().value}</span>
                  <span class="visually-hidden">, </span>
                  <span class="product-search-meta">
                    <span class="product-search-kind">{option().kindLabel}</span>
                    <span class="visually-hidden">, </span>
                    <span class="product-search-count">{option().countLabel}</span>
                  </span>
                </li>
              )}
            </For>
          </ul>
        </div>
      </div>
      <Button onClick={() => void s.onSearch()}>{t('products.list.search')}</Button>
    </>
  );
}
