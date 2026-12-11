/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';
import { NavItemScope } from 'petshop-frontend-presentation/restricted';
import { Icon } from '../../../components/ui';

/** Menu item. Is it a link with its own address? No: the section is the target of a flip, requested by the action. */
export function NavItem(props: { scope: NavItemScope; collapsed: boolean }): Element {
  return (
    <a
      href="#"
      class={['nav-item', props.scope.current && 'nav-item-current']}
      aria-current={props.scope.current ? 'page' : undefined}
      title={props.collapsed ? props.scope.label : undefined}
      onClick={(event) => {
        event.preventDefault();
        void props.scope.onSelect();
      }}
    >
      <Icon name={props.scope.icon} size={19} />
      <span class="nav-label">{props.scope.label}</span>
    </a>
  );
}
