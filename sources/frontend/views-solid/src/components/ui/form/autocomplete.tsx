/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Search field with suggestions (autocomplete).
 */
import { createSignal, createUniqueId, For, onCleanup, Show, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import { Icon } from '../icon/icon';

export type AutocompleteOption = { id: number; label: string };

export type AutocompleteProps = {
  label?: string;
  placeholder?: string;
  /** Typed text (mirrored in the scope). */
  text: string;
  onText: (text: string) => void;
  /** The current choice, if any. */
  selectedId: number | undefined;
  selectedLabel: string;
  /** Search (from the presentation); the view only waits and shows. */
  find: (text: string) => Promise<AutocompleteOption[]>;
  onPick: (id: number) => void;
  onClear: () => void;
  readOnly?: boolean;
  error?: string | undefined;
  class?: string;
};

/**
 * Search with suggestions. With a choice, shows its label and an "x" to clear it; without, a field that queries
 * `find` 250 ms after the last key. The open list and the highlighted item are view state.
 */
export function Autocomplete(props: AutocompleteProps): Element {
  const [options, setOptions] = createSignal<AutocompleteOption[]>([]);
  const [open, setOpen] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [active, setActive] = createSignal(0);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ticket = 0;
  onCleanup(() => clearTimeout(timer));

  const search = (text: string) => {
    clearTimeout(timer);
    const mine = ++ticket;
    if (text.trim().length < 2) {
      setOptions([]);
      setOpen(false);
      return;
    }
    timer = setTimeout(() => {
      setBusy(true);
      props
        .find(text)
        .then((found) => {
          if (mine !== ticket) return;
          setOptions(found);
          setActive(0);
          setOpen(true);
        })
        .catch(() => mine === ticket && setOptions([]))
        .finally(() => mine === ticket && setBusy(false));
    }, 250);
  };

  const pick = (option: AutocompleteOption) => {
    setOpen(false);
    props.onText('');
    props.onPick(option.id);
  };

  // the label names the field and its list; the list's options are the field's active descendant (WCAG 1.3.1, 4.1.2)
  const id = createUniqueId();
  const inputId = `${id}-input`;
  const listId = `${id}-list`;
  const optionId = (index: number) => `${id}-option-${index}`;

  return (
    <div class={['field', 'autocomplete', props.class]}>
      <Show when={props.label}>
        <label class="field-label" id={`${id}-label`} for={inputId}>
          {props.label}
        </label>
      </Show>
      <Show
        when={props.selectedId === undefined}
        fallback={
          <div class="input autocomplete-chosen">
            <span class="select-value">{props.selectedLabel}</span>
            <Show when={!props.readOnly}>
              <button type="button" class="icon-btn autocomplete-clear" aria-label={t('components.ui.clear')} onClick={() => props.onClear()}>
                <Icon name="close" size={14} />
              </button>
            </Show>
          </div>
        }
      >
        <div class="autocomplete-box">
          <input
            id={inputId}
            class="input"
            role="combobox"
            aria-expanded={open() ? 'true' : 'false'}
            aria-autocomplete="list"
            aria-controls={listId}
            aria-activedescendant={open() && options()[active()] ? optionId(active()) : undefined}
            aria-label={props.label ? undefined : props.placeholder}
            placeholder={props.placeholder}
            value={props.text}
            readonly={props.readOnly}
            onInput={(event) => {
              const text = event.currentTarget.value;
              props.onText(text);
              search(text);
            }}
            onFocus={() => options().length > 0 && setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(event) => {
              const list = options();
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setOpen(true);
                setActive((i) => Math.min(list.length - 1, i + 1));
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                setActive((i) => Math.max(0, i - 1));
              } else if (event.key === 'Enter' && open() && list[active()]) {
                event.preventDefault();
                pick(list[active()]!);
              } else if (event.key === 'Escape') {
                setOpen(false);
              }
            }}
          />
          <Show when={busy()}>
            <span class="autocomplete-spinner" aria-hidden="true" />
          </Show>
          <Show when={open()}>
            <ul
              id={listId}
              class="popover autocomplete-list"
              role="listbox"
              aria-labelledby={props.label ? `${id}-label` : undefined}
              aria-label={props.label ? undefined : props.placeholder}
            >
              <For
                each={options()}
                fallback={
                  <li class="autocomplete-none" role="option" aria-disabled="true" aria-selected="false">
                    {t('components.ui.notFound')}
                  </li>
                }
              >
                {(option, index) => (
                  <li
                    id={optionId(index())}
                    role="option"
                    aria-selected={index() === active() ? 'true' : 'false'}
                    class={['select-item', index() === active() && 'autocomplete-active']}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      pick(option);
                    }}
                    onMouseEnter={() => setActive(index())}
                  >
                    {option.label}
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </div>
      </Show>
      <Show when={props.error}>
        <span class="field-error">{props.error}</span>
      </Show>
    </div>
  );
}
