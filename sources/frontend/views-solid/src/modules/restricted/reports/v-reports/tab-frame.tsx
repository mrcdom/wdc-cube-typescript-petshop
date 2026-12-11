/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import { type ReportTabScope } from 'petshop-frontend-presentation/reports';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button } from '../../../../components/ui';

/** Waiting and failure shared by the tabs; the content only appears after the first load. */
export function TabFrame(props: { tab: ReportTabScope; children?: Element }): Element {
  const tab = props.tab;
  return (
    <div class={['stack', tab.loading && tab.ready && 'report-reloading']} aria-busy={tab.loading ? 'true' : 'false'}>
      <Show when={tab.error}>
        <p class="form-error" role="alert">
          {tab.error}{' '}
          <Button size="sm" onClick={() => void tab.onRetry()}>
            {t('reports.retry')}
          </Button>
        </p>
      </Show>
      <Show when={tab.ready} fallback={<p class="muted">{tab.loading ? t('reports.loading') : ''}</p>}>
        {props.children}
      </Show>
    </div>
  );
}
