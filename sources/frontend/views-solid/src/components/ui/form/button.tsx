/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Button on top of Kobalte. The action belongs to the scope.
 */
import { Button as KButton } from '@kobalte/core/button';
import { Show, type Element } from 'solid-js';
import { Icon } from '../icon/icon';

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

/** Button. The action belongs to the scope (`onClick={() => void scope.onX()}`). */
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
