/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Grupo de opções (rádio).
 */
import { RadioGroup as KRadioGroup } from '@kobalte/core/radio-group';
import { For, Show, type Element } from 'solid-js';

export type ChoiceOption = { value: string; label: string };

/** Grupo de rádios em linha. */
export function RadioGroup(props: {
  label?: string;
  options: readonly ChoiceOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  class?: string;
}): Element {
  return (
    <KRadioGroup class={['radio-group', props.class]} value={props.value} onChange={props.onChange} disabled={props.disabled}>
      <Show when={props.label}>
        <KRadioGroup.Label class="field-label">{props.label}</KRadioGroup.Label>
      </Show>
      <div class="radio-items">
        <For each={props.options}>
          {(option) => (
            <KRadioGroup.Item value={option.value} class="radio">
              <KRadioGroup.ItemInput class="radio-input" />
              <KRadioGroup.ItemControl class="radio-control">
                <KRadioGroup.ItemIndicator class="radio-dot" />
              </KRadioGroup.ItemControl>
              <KRadioGroup.ItemLabel class="radio-label">{option.label}</KRadioGroup.ItemLabel>
            </KRadioGroup.Item>
          )}
        </For>
      </div>
    </KRadioGroup>
  );
}
