/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Single-option select on top of Kobalte.
 */
import { Select as KSelect } from '@kobalte/core/select';
import { Show, type Element } from 'solid-js';
import { Icon } from '../icon/icon';

export type SelectOption = { value: string; label: string; disabled?: boolean };

export type SelectProps = {
  label?: string;
  options: readonly SelectOption[];
  value: string | undefined;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  class?: string;
  /** Accessible label, when there is no visible `label`. */
  ariaLabel?: string;
  error?: string | undefined;
};

/** Single-option select, by value (text). */
export function Select(props: SelectProps): Element {
  const selected = () => props.options.find((option) => option.value === props.value) ?? null;
  let trigger: HTMLButtonElement | undefined;
  // inside a dialog, the list opens in it: a modal dialog hides from assistive technologies whatever is outside it
  // (`aria-hidden`), a list portalled to the body included (its options would be read as nothing)
  const mount = () => trigger?.closest<HTMLElement>('[role="dialog"], [role="alertdialog"]') ?? undefined;
  return (
    <KSelect<SelectOption>
      class={['field', props.class]}
      options={props.options as SelectOption[]}
      optionValue="value"
      optionTextValue="label"
      optionDisabled="disabled"
      value={selected()}
      onChange={(option) => option && props.onChange(option.value)}
      placeholder={props.placeholder}
      disabled={props.disabled}
      validationState={props.error ? 'invalid' : 'valid'}
      itemComponent={(itemProps) => (
        <KSelect.Item item={itemProps.item} class="select-item">
          <KSelect.ItemLabel>{itemProps.item.rawValue.label}</KSelect.ItemLabel>
          <KSelect.ItemIndicator class="select-item-indicator">
            <Icon name="check" size={14} />
          </KSelect.ItemIndicator>
        </KSelect.Item>
      )}
    >
      <Show when={props.label}>
        <KSelect.Label class="field-label">{props.label}</KSelect.Label>
      </Show>
      <KSelect.Trigger ref={(el) => (trigger = el as HTMLButtonElement)} class="input select-trigger" aria-label={props.ariaLabel}>
        <KSelect.Value<SelectOption> class="select-value">{(state) => state.selectedOption()?.label}</KSelect.Value>
        <KSelect.Icon class="select-icon">
          <Icon name="chevron-down" size={16} />
        </KSelect.Icon>
      </KSelect.Trigger>
      <KSelect.Portal mount={mount()}>
        <KSelect.Content class="popover select-content">
          <KSelect.Listbox class="select-listbox" />
        </KSelect.Content>
      </KSelect.Portal>
      <KSelect.ErrorMessage class="field-error">{props.error}</KSelect.ErrorMessage>
    </KSelect>
  );
}
