/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CampaignsScope } from 'petshop-frontend-presentation/campaigns';
import { t } from 'petshop-frontend-presentation/i18n';
import { Badge, Button, PageHeader, RadioGroup } from '../../../../components/ui';
import { STATUS_TONES } from './helpers';

/** A lista de campanhas. */
export function CampaignsView(props: ViewProps<CampaignsScope>): Element {
  const s = props.scope;
  return (
    <div class="campaigns">
      <PageHeader
        title={s.title}
        subtitle={s.loading ? t('campaigns.list.loading') : s.countLabel}
        actions={
          <Button variant="primary" onClick={() => void s.onNew()}>
            {t('campaigns.list.newCampaign')}
          </Button>
        }
      />
      <div class="toolbar">
        <RadioGroup
          label={t('campaigns.list.statusLabel')}
          options={s.statusOptions.map((option) => ({ value: option.id || '*', label: option.label }))}
          value={s.status || '*'}
          onChange={(value) => void s.onFilter(value === '*' ? '' : value)}
        />
      </div>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('campaigns.list.retry')}
          </Button>
        </p>
      </Show>
      <div class="campaign-grid">
        <For each={s.rows}>
          {(row) => (
            <button type="button" class="campaign-card" onClick={() => void row.onOpen()}>
              <div class="campaign-banner">
                <Show when={row.bannerUrl} fallback={<span class="campaign-banner-empty">{row.title}</span>}>
                  <img src={row.bannerUrl} alt="" loading="lazy" />
                </Show>
              </div>
              <div class="campaign-body">
                <div class="row">
                  <strong class="campaign-title">{row.title}</strong>
                  <div class="spacer" />
                  <Badge tone={STATUS_TONES[row.status] ?? 'neutral'}>{row.statusLabel}</Badge>
                </div>
                <span class="muted">{row.audience}</span>
                <span class="campaign-recipients">{row.recipientsLabel}</span>
              </div>
            </button>
          )}
        </For>
      </div>
      <Show when={!s.loading && !s.rows.length && !s.error}>
        <p class="muted">{t('campaigns.list.empty')}</p>
      </Show>
    </div>
  );
}
