/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Cell editable by double click (number read by @internationalized/number).
 */
import { useLocale } from '@kobalte/core/i18n';
import { NumberFormatter, NumberParser } from '@internationalized/number';
import { t } from 'petshop-frontend-presentation/i18n';
import { createMemo, createSignal, Show, type Element } from 'solid-js';

export type EditCellProps = {
  /** Raw value (number). */
  value: number;
  /** Read-mode text. */
  display: string;
  /** Field format while editing (decimal places, minimum); the language is the document's (pt-BR). */
  formatOptions?: Intl.NumberFormatOptions;
  minValue?: number;
  onCommit: (value: number) => void;
  label: string;
  changed?: boolean;
};

/**
 * Cell that shows the value and, on double click (or Enter/F2 with focus), becomes a field whose number is read and formatted
 * by `@internationalized/number` (the same engine as Kobalte), in the components' language. Esc gives up; Enter or leaving saves (if the value changed).
 */
export function EditCell(props: EditCellProps): Element {
  const [editing, setEditing] = createSignal(false);
  const [draft, setDraft] = createSignal(Number.NaN);
  const locale = useLocale().locale;
  const options = () => props.formatOptions ?? { maximumFractionDigits: 2 };
  const formatter = createMemo(() => new NumberFormatter(locale(), { ...options(), useGrouping: false }));
  const parser = createMemo(() => new NumberParser(locale(), options()));
  let done = false;
  const start = () => {
    done = false;
    setDraft(props.value);
    setEditing(true);
  };
  const finish = (keep: boolean) => {
    if (done) return;
    done = true;
    setEditing(false);
    const value = Math.max(props.minValue ?? 0, draft());
    if (keep && Number.isFinite(value) && value !== props.value) props.onCommit(value);
  };
  return (
    <Show
      when={editing()}
      fallback={
        <span
          class={['edit-cell', props.changed && 'edit-cell-changed']}
          tabindex={0}
          role="button"
          aria-label={t('components.ui.editCell', { label: props.label, display: props.display })}
          onDblClick={start}
          onKeyDown={(event: KeyboardEvent) => {
            if (event.key === 'Enter' || event.key === 'F2') {
              event.preventDefault();
              start();
            }
          }}
        >
          {props.display}
        </span>
      }
    >
      <input
        ref={(el: HTMLInputElement) => void requestAnimationFrame(() => (el.focus(), el.select()))}
        class="input edit-cell-input"
        inputmode="decimal"
        aria-label={props.label}
        value={formatter().format(props.value)}
        // uncontrolled while typing; the number is read by the NumberParser (decimal comma, the language's thousands separator)
        onInput={(event) => {
          const text = event.currentTarget.value;
          setDraft(text.trim() === '' ? Number.NaN : parser().parse(text));
        }}
        onBlur={() => finish(true)}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key === 'Enter') finish(true);
          if (event.key === 'Escape') {
            event.stopPropagation();
            finish(false);
          }
        }}
      />
    </Show>
  );
}
