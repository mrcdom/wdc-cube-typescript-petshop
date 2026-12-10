/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Menu de ações (botão que abre uma lista).
 */
import { DropdownMenu } from '@kobalte/core/dropdown-menu';
import { For, type Element } from 'solid-js';

export type MenuAction = { label: string; onSelect: () => void; danger?: boolean; disabled?: boolean };

/** Botão de menu ("Ações ▾") com as ações. */
export function MenuButton(props: { label: string; actions: readonly MenuAction[]; ariaLabel?: string; class?: string }): Element {
  return (
    <DropdownMenu gutter={4} placement="bottom-end">
      <DropdownMenu.Trigger class={['btn', 'btn-secondary', 'btn-sm', props.class]} aria-label={props.ariaLabel}>
        {props.label} <span aria-hidden="true">▾</span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="popover menu">
          <For each={props.actions}>
            {(action) => (
              <DropdownMenu.Item class={['menu-item', action.danger && 'menu-danger']} disabled={action.disabled} onSelect={action.onSelect}>
                {action.label}
              </DropdownMenu.Item>
            )}
          </For>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu>
  );
}
