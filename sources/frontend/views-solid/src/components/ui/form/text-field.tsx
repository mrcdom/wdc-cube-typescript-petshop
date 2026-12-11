/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Text field on top of Kobalte: label, description and error. Validation and formatting stay in the presentation.
 */
import { TextField as KTextField } from '@kobalte/core/text-field';
import { Show, type Element } from 'solid-js';

export type TextFieldProps = {
  label?: string;
  value: string;
  /** Mirror of the typing (`scope.onSyncX`). */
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
  /** Enter in the field (does not apply to the multiline one). */
  onEnter?: () => void;
  autofocus?: boolean;
};

/** Text field with label, description and error. */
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
