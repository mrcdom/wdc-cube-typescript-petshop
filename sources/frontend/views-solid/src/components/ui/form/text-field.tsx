/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Campo de texto sobre o Kobalte: rótulo, descrição e erro. Validação e formatação ficam na apresentação.
 */
import { TextField as KTextField } from '@kobalte/core/text-field';
import { Show, type Element } from 'solid-js';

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
