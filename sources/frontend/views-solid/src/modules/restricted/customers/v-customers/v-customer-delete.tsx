/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { Match, Show, Switch, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CustomerDeleteScope } from 'petshop-frontend-presentation/customers';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button } from '../../../../components/ui';

/** Confirmação de exclusão (diálogo). */
export function CustomerDeleteView(props: ViewProps<CustomerDeleteScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Switch>
        <Match when={s.allowed}>
          <p>{s.question}</p>
        </Match>
        <Match when={!s.allowed}>
          <p class="muted">{t('customers.delete.notAllowed')}</p>
        </Match>
      </Switch>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}
        </p>
      </Show>
      <div class="form-actions">
        <Button disabled={s.deleting} onClick={() => void s.onClose()}>
          {t('common.cancel')}
        </Button>
        <Button variant="danger" disabled={!s.allowed || s.deleting} onClick={() => void s.onConfirm()}>
          {s.deleting ? t('customers.delete.deleting') : t('customers.delete.confirm')}
        </Button>
      </div>
    </div>
  );
}
