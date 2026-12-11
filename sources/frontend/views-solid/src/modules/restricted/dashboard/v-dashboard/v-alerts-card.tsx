/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { AlertsCardScope } from 'petshop-frontend-presentation/dashboard';
import { t } from 'petshop-frontend-presentation/i18n';
import { Frame } from './frame';
import { linkAction } from './helpers';

/** Alertas de estoque. */
export function AlertsCardView(props: ViewProps<AlertsCardScope>): Element {
  const s = props.scope;
  return (
    <Frame card={s} action={linkAction(t('dashboard.alerts.open'), () => void s.onOpenStock())}>
      <Show when={!s.clear} fallback={<p class="dash-ok">{t('dashboard.alerts.ok')}</p>}>
        <ul class="alerts">
          <li class={s.lowStock ? 'alert-warn' : undefined}>{s.lowStockLabel}</li>
          <li class={s.expiring ? 'alert-danger' : undefined}>{s.expiringLabel}</li>
        </ul>
      </Show>
    </Frame>
  );
}
