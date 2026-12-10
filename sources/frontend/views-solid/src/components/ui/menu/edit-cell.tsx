/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Célula editável por duplo clique (número lido pelo @internationalized/number).
 */
import { useLocale } from '@kobalte/core/i18n';
import { NumberFormatter, NumberParser } from '@internationalized/number';
import { t } from 'petshop-frontend-presentation/i18n';
import { createMemo, createSignal, Show, type Element } from 'solid-js';

export type EditCellProps = {
  /** Valor cru (número). */
  value: number;
  /** Texto de leitura. */
  display: string;
  /** Formato do campo ao editar (casas decimais, mínimo); o idioma é o do documento (pt-BR). */
  formatOptions?: Intl.NumberFormatOptions;
  minValue?: number;
  onCommit: (value: number) => void;
  label: string;
  changed?: boolean;
};

/**
 * Célula que mostra o valor e, com duplo clique (ou Enter/F2 com foco), vira um campo cujo número é lido e formatado
 * pelo `@internationalized/number` (o mesmo motor do Kobalte), no idioma dos componentes. Esc desiste; Enter ou sair grava (se o valor mudou).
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
        // não controlado enquanto se digita; o número é lido pelo NumberParser (vírgula decimal, milhar do idioma)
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
