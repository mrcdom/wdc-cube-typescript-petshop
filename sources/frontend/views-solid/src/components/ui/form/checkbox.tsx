/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Caixa de seleção.
 */
import { Checkbox as KCheckbox } from '@kobalte/core/checkbox';
import { type Element } from 'solid-js';
import { Icon } from '../icon/icon';

export type CheckboxProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  class?: string;
};

/** Caixa de seleção com rótulo. */
export function Checkbox(props: CheckboxProps): Element {
  return (
    <KCheckbox class={['checkbox', props.class]} checked={props.checked} onChange={(value) => props.onChange(value)} disabled={props.disabled}>
      <KCheckbox.Input class="checkbox-input" />
      <KCheckbox.Control class="checkbox-control">
        <KCheckbox.Indicator>
          <Icon name="check" size={14} />
        </KCheckbox.Indicator>
      </KCheckbox.Control>
      <KCheckbox.Label class="checkbox-label">{props.label}</KCheckbox.Label>
    </KCheckbox>
  );
}
