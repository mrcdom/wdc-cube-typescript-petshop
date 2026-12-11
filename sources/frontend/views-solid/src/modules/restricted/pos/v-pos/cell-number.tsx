/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';

/** Short numeric field of the grid: returns the number when the cashier leaves the field or presses Enter. */
export function CellNumber(props: { value: number; min: number; step: number; label: string; onCommit: (value: number) => void }): Element {
  const commit = (input: HTMLInputElement) => {
    const value = Number(input.value.replace(',', '.'));
    if (!Number.isFinite(value) || value < props.min) {
      input.value = String(props.value);
      return;
    }
    if (value !== props.value) props.onCommit(value);
  };
  return (
    <input
      class="input pos-cell-input"
      type="number"
      inputmode="decimal"
      min={props.min}
      step={props.step}
      aria-label={props.label}
      value={props.value}
      onChange={(event) => commit(event.currentTarget)}
      onKeyDown={(event) => event.key === 'Enter' && commit(event.currentTarget)}
    />
  );
}
