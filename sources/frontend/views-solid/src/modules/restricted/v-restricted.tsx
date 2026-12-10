/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A casca da loja: barra da marca (menu, unidade, tour, usuário, sair), menu de seções e o corpo da seção.
 */
import { For, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { NavItemScope, RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../components/slot';
import { Button, Icon, Select } from '../../components/ui';
import './restricted.css';

/** A casca. */
export function RestrictedView(props: ViewProps<RestrictedScope>): Element {
  const s = props.scope;
  const unitOptions = () => s.units.map((unit) => ({ value: String(unit.id), label: unit.label }));
  return (
    <div class={['shell', !s.menuExpanded && 'shell-collapsed']}>
      <header class="topbar">
        <button
          type="button"
          class="topbar-menu"
          aria-label={s.menuExpanded ? t('shell.collapseMenu') : t('shell.expandMenu')}
          aria-pressed={s.menuExpanded ? "true" : "false"}
          onClick={() => void s.onToggleMenu()}
        >
          <Icon name="menu" size={20} />
        </button>
        <div class="topbar-brand">
          <Icon name="paw" size={20} />
          <span>{t('common.brand')}</span>
        </div>
        <Select
          class="topbar-unit"
          ariaLabel={t('shell.unit')}
          options={unitOptions()}
          value={String(s.unitId)}
          onChange={(value) => void s.onSelectUnit(Number(value))}
          disabled={s.units.length < 2}
        />
        <div class="spacer" />
        <Button variant="on-brand" size="sm" onClick={() => void s.onOpenTour()}>
          {t('shell.tour')}
        </Button>
        <div class="topbar-user">
          <span class="avatar" style={{ background: `hsl(${s.userHue} 55% 42%)` }} aria-hidden="true">
            {s.userInitials}
          </span>
          <span class="topbar-user-label">{s.userLabel}</span>
        </div>
        <Button variant="on-brand" size="sm" icon="logout" onClick={() => void s.onSignOut()}>
          {t('shell.signOut')}
        </Button>
      </header>
      <nav class="sidebar" aria-label={t('shell.sections')}>
        <For each={s.menu}>{(item) => <NavItem scope={item} collapsed={!s.menuExpanded} />}</For>
      </nav>
      <main class="shell-body">
        <Slot scope={s.body} />
      </main>
    </div>
  );
}

/** Item do menu. É um link com endereço próprio? Não: a seção é destino de um flip, pedido pela ação. */
function NavItem(props: { scope: NavItemScope; collapsed: boolean }): Element {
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

/** Registra as views da casca. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(RestrictedScope, RestrictedView);
}
