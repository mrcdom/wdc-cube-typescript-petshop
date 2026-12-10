/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Alternância segmentada.
 */
import { For, type Element } from 'solid-js';
import { type ChoiceOption } from './radio-group';

/** Alternância segmentada (Cartões | Grade). */
export function Segmented(props: { options: readonly ChoiceOption[]; value: string; onChange: (value: string) => void; ariaLabel?: string }): Element {
  return (
    <div class="segmented" role="radiogroup" aria-label={props.ariaLabel}>
      <For each={props.options}>
        {(option) => (
          <button
            type="button"
            role="radio"
            aria-checked={option.value === props.value ? 'true' : 'false'}
            class={['segmented-item', option.value === props.value && 'segmented-on']}
            onClick={() => option.value !== props.value && props.onChange(option.value)}
          >
            {option.label}
          </button>
        )}
      </For>
    </div>
  );
}
