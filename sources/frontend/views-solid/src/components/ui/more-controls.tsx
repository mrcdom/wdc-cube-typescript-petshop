/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Caixa de seleção, barra de abas e o campo de busca com sugestões (autocompletar).
 */
import { Checkbox as KCheckbox } from '@kobalte/core/checkbox';
import { Tabs as KTabs } from '@kobalte/core/tabs';
import { createSignal, For, onCleanup, Show, type Element } from 'solid-js';
import { Icon } from './icon';
import { t } from 'petshop-frontend-presentation/i18n';

export type CheckboxProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  class?: string;
};

/** Caixa de seleção com rótulo. */
export function Checkbox(props: CheckboxProps): Element {
  return (
    <KCheckbox class={['checkbox', props.class]} checked={props.checked} onChange={(value) => props.onChange(value)} disabled={props.disabled}>
      <KCheckbox.Input class="checkbox-input" />
      <KCheckbox.Control class="checkbox-control">
        <KCheckbox.Indicator>
          <Icon name="check" size={14} />
        </KCheckbox.Indicator>
      </KCheckbox.Control>
      <KCheckbox.Label class="checkbox-label">{props.label}</KCheckbox.Label>
    </KCheckbox>
  );
}

export type TabItem = { value: string; label: string };

/**
 * Barra de abas. Só a barra: o conteúdo da aba ativa é um scope (o presenter troca), desenhado pelo dono abaixo
 * da barra. A aba ativa é parâmetro do endereço, por isso `value` vem do scope e a troca é pedida (`onChange`).
 */
export function TabBar(props: { tabs: readonly TabItem[]; value: string; onChange: (value: string) => void; class?: string; ariaLabel?: string }): Element {
  return (
    <KTabs value={props.value} onChange={(value) => value !== props.value && props.onChange(value)} class={['tabs', props.class]}>
      <KTabs.List class="tabs-list" aria-label={props.ariaLabel}>
        <For each={props.tabs}>
          {(tab) => (
            <KTabs.Trigger class="tabs-trigger" value={tab.value}>
              {tab.label}
            </KTabs.Trigger>
          )}
        </For>
        <KTabs.Indicator class="tabs-indicator" />
      </KTabs.List>
    </KTabs>
  );
}

export type AutocompleteOption = { id: number; label: string };

export type AutocompleteProps = {
  label?: string;
  placeholder?: string;
  /** Texto digitado (espelho no scope). */
  text: string;
  onText: (text: string) => void;
  /** A escolha atual, se houver. */
  selectedId: number | undefined;
  selectedLabel: string;
  /** Busca (da apresentação); a view só espera e mostra. */
  find: (text: string) => Promise<AutocompleteOption[]>;
  onPick: (id: number) => void;
  onClear: () => void;
  readOnly?: boolean;
  error?: string | undefined;
  class?: string;
};

/**
 * Busca com sugestões. Com uma escolha, mostra o rótulo dela e um "x" para limpar; sem, um campo que consulta
 * `find` 250 ms depois da última tecla. A lista aberta e o item destacado são estado da view.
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

  return (
    <div class={['field', 'autocomplete', props.class]}>
      <Show when={props.label}>
        <span class="field-label">{props.label}</span>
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
            class="input"
            role="combobox"
            aria-expanded={open() ? 'true' : 'false'}
            aria-autocomplete="list"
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
            <ul class="popover autocomplete-list" role="listbox">
              <For each={options()} fallback={<li class="autocomplete-none">{t('components.ui.notFound')}</li>}>
                {(option, index) => (
                  <li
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
