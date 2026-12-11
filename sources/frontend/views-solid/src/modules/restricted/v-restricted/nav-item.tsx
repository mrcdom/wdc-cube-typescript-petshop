/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';
import { NavItemScope } from 'petshop-frontend-presentation/restricted';
import { Icon } from '../../../components/ui';

/** Item do menu. É um link com endereço próprio? Não: a seção é destino de um flip, pedido pela ação. */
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
