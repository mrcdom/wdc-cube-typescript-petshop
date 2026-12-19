/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { For, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../../components/slot';
import { Button, Icon, Select } from '../../../components/ui';
import { NavItem } from './nav-item';

/** The shell. */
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
          aria-pressed={s.menuExpanded ? 'true' : 'false'}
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
          {/* 30% lightness: the white initials keep 4.5:1 at any hue (the yellows are the lightest) */}
          <span class="avatar" style={{ background: `hsl(${s.userHue} 55% 30%)` }} aria-hidden="true">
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
