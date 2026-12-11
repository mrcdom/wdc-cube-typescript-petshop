/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { DashboardScope } from 'petshop-frontend-presentation/dashboard';
import { t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../../../components/slot';
import { Button, MenuButton, PageHeader } from '../../../../components/ui';

/** The dashboard. */
export function DashboardView(props: ViewProps<DashboardScope>): Element {
  const s = props.scope;
  return (
    <div class="dashboard">
      <PageHeader
        title={s.title}
        subtitle={s.subtitle}
        actions={
          <>
            <Show when={s.hidden.length}>
              <MenuButton label={t('dashboard.addCard')} actions={s.hidden.map((card) => ({ label: card.label, onSelect: () => void s.onAddCard(card.id) }))} />
            </Show>
            <Show when={!s.isDefault}>
              <Button size="sm" variant="ghost" onClick={() => void s.onResetCards()}>
                {t('dashboard.resetCards')}
              </Button>
            </Show>
          </>
        }
      >
        <div class="dashboard-period">
          <Slot scope={s.periodPicker} />
        </div>
      </PageHeader>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('dashboard.retry')}
          </Button>
        </p>
      </Show>
      <div class="dash-cards">
        <For each={s.cards}>{(card) => <Slot scope={card} />}</For>
      </div>
      <Show when={!s.cards.length}>
        <p class="muted">{t('dashboard.empty')}</p>
      </Show>
    </div>
  );
}
