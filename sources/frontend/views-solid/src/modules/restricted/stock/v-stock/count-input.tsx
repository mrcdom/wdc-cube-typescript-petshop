/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import { type CountRow } from 'petshop-frontend-presentation/stock';

/** Count of one product: empty clears; Enter or leaving saves. */
export function CountInput(props: { row: CountRow; onCount: (value: number | null) => void }): Element {
  const commit = (input: HTMLInputElement) => {
    const text = input.value.trim();
    if (!text) return props.row.counted !== null && props.onCount(null);
    const value = Number(text);
    if (!Number.isInteger(value) || value < 0) {
      input.value = props.row.counted === null ? '' : String(props.row.counted);
      return;
    }
    if (value !== props.row.counted) props.onCount(value);
  };
  return (
    <input
      class="input stock-count-input"
      type="number"
      min={0}
      step={1}
      inputmode="numeric"
      aria-label={t('stock.counting.countedOf', { name: props.row.productName })}
      value={props.row.counted ?? ''}
      onChange={(event) => commit(event.currentTarget)}
      onKeyDown={(event) => event.key === 'Enter' && commit(event.currentTarget)}
    />
  );
}
