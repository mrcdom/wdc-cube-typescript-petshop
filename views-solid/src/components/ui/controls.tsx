/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Controles de formulário sobre o Kobalte: botão, campo de texto e seletor. Só o desenho e a ligação com o scope;
 * validação e formatação ficam na apresentação.
 */
import { Button as KButton } from '@kobalte/core/button';
import { Select as KSelect } from '@kobalte/core/select';
import { TextField as KTextField } from '@kobalte/core/text-field';
import { Show, type Element } from 'solid-js';
import { Icon } from './icon';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'on-brand';

export type ButtonProps = {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  icon?: string;
  disabled?: boolean;
  type?: 'button' | 'submit';
  title?: string;
  class?: string;
  onClick?: () => void;
  children?: Element;
};

/** Botão. A ação é do scope (`onClick={() => void scope.onX()}`). */
export function Button(props: ButtonProps): Element {
  return (
    <KButton
      type={props.type ?? 'button'}
      class={['btn', `btn-${props.variant ?? 'secondary'}`, props.size === 'sm' && 'btn-sm', props.class]}
      disabled={props.disabled}
      title={props.title}
      onClick={() => props.onClick?.()}
    >
      <Show when={props.icon}>{(name) => <Icon name={name()} size={16} />}</Show>
      {props.children}
    </KButton>
  );
}

export type TextFieldProps = {
  label?: string;
  value: string;
  /** Espelho da digitação (`scope.onSyncX`). */
  onInput?: (value: string) => void;
  placeholder?: string;
  type?: 'text' | 'password' | 'email' | 'search' | 'tel';
  autocomplete?: string;
  disabled?: boolean;
  readOnly?: boolean;
  error?: string | undefined;
  description?: string;
  multiline?: boolean;
  class?: string;
  /** Enter no campo (não vale para o multilinha). */
  onEnter?: () => void;
  autofocus?: boolean;
};

/** Campo de texto com rótulo, descrição e erro. */
export function TextField(props: TextFieldProps): Element {
  return (
    <KTextField
      class={['field', props.class]}
      value={props.value}
      onChange={(value) => props.onInput?.(value)}
      disabled={props.disabled}
      readOnly={props.readOnly}
      validationState={props.error ? 'invalid' : 'valid'}
    >
      <Show when={props.label}>
        <KTextField.Label class="field-label">{props.label}</KTextField.Label>
      </Show>
      <Show
        when={props.multiline}
        fallback={
          <KTextField.Input
            class="input"
            type={props.type ?? 'text'}
            placeholder={props.placeholder}
            autocomplete={props.autocomplete}
            autofocus={props.autofocus}
            onKeyDown={(event: KeyboardEvent) => {
              if (event.key === 'Enter' && props.onEnter) {
                event.preventDefault();
                props.onEnter();
              }
            }}
          />
        }
      >
        <KTextField.TextArea class="input textarea" placeholder={props.placeholder} autoResize />
      </Show>
      <Show when={props.description}>
        <KTextField.Description class="field-description">{props.description}</KTextField.Description>
      </Show>
      <KTextField.ErrorMessage class="field-error">{props.error}</KTextField.ErrorMessage>
    </KTextField>
  );
}

export type SelectOption = { value: string; label: string; disabled?: boolean };

export type SelectProps = {
  label?: string;
  options: readonly SelectOption[];
  value: string | undefined;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  class?: string;
  /** Rótulo acessível, quando não há `label` visível. */
  ariaLabel?: string;
  error?: string | undefined;
};

/** Seletor de uma opção, por valor (texto). */
export function Select(props: SelectProps): Element {
  const selected = () => props.options.find((option) => option.value === props.value) ?? null;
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
      <KSelect.Trigger class="input select-trigger" aria-label={props.ariaLabel}>
        <KSelect.Value<SelectOption> class="select-value">{(state) => state.selectedOption()?.label}</KSelect.Value>
        <KSelect.Icon class="select-icon">
          <Icon name="chevron-down" size={16} />
        </KSelect.Icon>
      </KSelect.Trigger>
      <KSelect.Portal>
        <KSelect.Content class="popover select-content">
          <KSelect.Listbox class="select-listbox" />
        </KSelect.Content>
      </KSelect.Portal>
      <KSelect.ErrorMessage class="field-error">{props.error}</KSelect.ErrorMessage>
    </KSelect>
  );
}
