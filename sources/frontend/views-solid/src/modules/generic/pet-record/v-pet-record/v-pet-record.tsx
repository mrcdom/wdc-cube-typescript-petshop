/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { PetRecordScope } from 'petshop-frontend-presentation/pet-record';
import { t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../../../components/slot';
import { Button, TabBar } from '../../../../components/ui';

/** The record. */
export function PetRecordView(props: ViewProps<PetRecordScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <header class="card pet-head">
        <Show when={s.photoUrl}>
          <img class="pet-head-photo" src={s.photoUrl} alt="" />
        </Show>
        <div class="pet-head-text">
          <button type="button" class="link-btn pet-back" onClick={() => void s.onBack()}>
            ‹ {s.origin || t('pets.record.back')}
          </button>
          <h1 class="page-title">{s.loading && !s.name ? t('pets.loading') : s.title}</h1>
          <p class="page-subtitle">{[s.kindLabel, s.detailLabel].filter(Boolean).join(' · ')}</p>
        </div>
        <Show when={s.customerName}>
          <div class="pet-head-owner">
            <span class="field-label">{t('pets.record.owner')}</span>
            <Show when={s.canOpenCustomer} fallback={<strong>{s.customerName}</strong>}>
              <button type="button" class="link-btn" onClick={() => void s.onOpenCustomer()}>
                <strong>{s.customerName}</strong>
              </button>
            </Show>
          </div>
        </Show>
      </header>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('pets.retry')}
          </Button>
        </p>
      </Show>
      <TabBar
        ariaLabel={t('pets.record.tabsAria')}
        tabs={s.tabs.map((tab) => ({ value: tab.code, label: tab.label }))}
        value={s.recordTab}
        onChange={(value) => void s.onSelectTab(value as PetRecordScope['recordTab'])}
      />
      <Slot scope={s.tabBody} />
    </div>
  );
}
