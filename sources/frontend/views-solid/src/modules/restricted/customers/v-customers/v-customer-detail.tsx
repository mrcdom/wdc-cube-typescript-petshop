/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CustomerDetailScope } from 'petshop-frontend-presentation/customers';
import { t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../../../components/slot';
import { Badge, Button, TabBar, type Tone } from '../../../../components/ui';

const SITUATION_TONES: Record<string, Tone> = { active: 'ok', inactive: 'neutral', debtor: 'danger' };

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .filter((_, index, all) => index === 0 || index === all.length - 1)
    .join('')
    .toUpperCase();
}

/** Customer record. */
export function CustomerDetailView(props: ViewProps<CustomerDetailScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Show when={!s.child}>
        <header class="card customer-head">
          <span class="customer-avatar" aria-hidden="true">
            {initials(s.name)}
          </span>
          <div class="customer-head-text">
            <div class="row">
              <h1 class="page-title">{s.loading && !s.name ? t('customers.loading') : s.name}</h1>
              <Show when={s.situation}>
                <Badge tone={SITUATION_TONES[s.situation!] ?? 'neutral'}>{s.situationLabel}</Badge>
              </Show>
              <Show when={s.marketing}>
                <Badge tone="info">{t('customers.detail.acceptsOffers')}</Badge>
              </Show>
              <Show when={s.balance < 0}>
                <Badge tone="danger">{t('customers.detail.balance', { amount: s.balanceLabel })}</Badge>
              </Show>
            </div>
            <p class="page-subtitle">{[s.subtitle, s.email].filter(Boolean).join(' · ')}</p>
          </div>
          <div class="page-actions">
            <Button onClick={() => void s.onBack()}>{t('customers.detail.back')}</Button>
            <Show when={s.canDelete}>
              <Button variant="danger" onClick={() => void s.onDelete()}>
                {t('customers.detail.delete')}
              </Button>
            </Show>
          </div>
        </header>
      </Show>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('customers.retry')}
          </Button>
        </p>
      </Show>
      <Show
        when={s.child}
        fallback={
          <>
            <TabBar
              ariaLabel={t('customers.detail.tabsAria')}
              tabs={s.tabs.map((tab) => ({ value: tab.code, label: tab.label }))}
              value={s.tab}
              onChange={(value) => void s.onSelectTab(value as CustomerDetailScope['tab'])}
            />
            <Slot scope={s.tabBody} />
          </>
        }
      >
        {(child) => <Slot scope={child()} />}
      </Show>
    </div>
  );
}
