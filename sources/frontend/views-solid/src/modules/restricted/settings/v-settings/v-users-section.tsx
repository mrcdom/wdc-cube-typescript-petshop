/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { UsersSectionScope, type UserRow } from 'petshop-frontend-presentation/settings';
import { Button, DataGrid, type GridColumn } from '../../../../components/ui';
import { Section } from './section';

const userColumns = (): GridColumn<UserRow>[] => [
  { id: 'name', header: t('settings.users.name'), width: 'minmax(180px, 2fr)', cell: (u) => <span>{u.name}</span> },
  { id: 'login', header: t('settings.users.login'), width: '120px', cell: (u) => u.login },
  { id: 'profile', header: t('settings.users.profile'), width: '140px', cell: (u) => u.profile },
  { id: 'units', header: t('settings.users.units'), width: 'minmax(160px, 2fr)', cell: (u) => <span>{u.units}</span> },
];

/** Users and profiles. */
export function UsersSectionView(props: ViewProps<UsersSectionScope>): Element {
  const s = props.scope;
  return (
    <Section section={s}>
      <div class="row">
        <span class="muted">{s.countLabel}</span>
        <div class="spacer" />
        <Button variant="primary" onClick={() => void s.onNewUser()}>
          {t('settings.users.add')}
        </Button>
      </div>
      <DataGrid
        ariaLabel={t('settings.users.aria')}
        rowKey={(u) => u.id}
        columns={userColumns()}
        rows={s.rows}
        onRowClick={(u) => void s.onOpenUser(u.id)}
        loading={s.loading}
      />
    </Section>
  );
}
