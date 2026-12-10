/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { ApiSectionScope } from 'petshop-frontend-presentation/settings';
import { Button, Card, RangeSlider, Select } from '../../../../components/ui';
import { indexed } from './helpers';
import { Section } from './section';

/** API da demonstração. */
export function ApiSectionView(props: ViewProps<ApiSectionScope>): Element {
  const s = props.scope;
  return (
    <Section section={s}>
      <Card title={t('settings.api.behavior')}>
        <div class="form-grid">
          <RangeSlider
            class="span-6"
            label={t('settings.api.latency')}
            min={0}
            max={3000}
            step={50}
            value={{ min: s.latencyMin, max: s.latencyMax }}
            valueLabel={s.latencyLabel}
            onCommit={(range) => s.onSyncLatency(range.min, range.max)}
          />
          <Select
            class="span-6"
            label={t('settings.api.failRate')}
            options={indexed(s.failOptions)}
            value={String(s.failIndex)}
            onChange={(v) => s.onSyncFail(Number(v))}
          />
        </div>
        <div class="form-actions">
          <Button variant="primary" disabled={s.saving} onClick={() => void s.onSaveConfig()}>
            {t('settings.save')}
          </Button>
        </div>
      </Card>
      <Card title={t('settings.api.data')}>
        <dl class="value-list api-counts">
          <dt>{t('settings.api.anchor')}</dt>
          <dd>{s.anchorLabel}</dd>
          <For each={s.counts}>
            {([label, value]) => (
              <>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </>
            )}
          </For>
          <dt>{t('settings.api.journal')}</dt>
          <dd>{s.journalLabel}</dd>
        </dl>
        <Show
          when={!s.restoring}
          fallback={
            <div class="stack" role="status">
              <strong>{t('settings.api.restoring')}</strong>
              <progress class="progress" />
            </div>
          }
        >
          <Show
            when={s.confirmingRestore}
            fallback={
              <div class="form-actions">
                <Button variant="danger" onClick={() => void s.onAskRestore()}>
                  {t('settings.api.restoreAsk')}
                </Button>
              </div>
            }
          >
            <div class="confirm-box" role="alertdialog" aria-label={t('settings.api.confirmAria')}>
              <span>{t('settings.api.confirm')}</span>
              <div class="spacer" />
              <Button onClick={() => void s.onCancelRestore()}>{t('common.cancel')}</Button>
              <Button variant="danger" onClick={() => void s.onRestore()}>
                {t('settings.api.restore')}
              </Button>
            </div>
          </Show>
        </Show>
      </Card>
    </Section>
  );
}
