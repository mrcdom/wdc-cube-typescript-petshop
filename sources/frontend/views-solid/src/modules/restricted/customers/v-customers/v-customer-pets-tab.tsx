/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CustomerPetsTabScope } from 'petshop-frontend-presentation/customers';
import { t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../../../components/slot';
import { Button } from '../../../../components/ui';

/** The customer's Pets tab. */
export function CustomerPetsTabView(props: ViewProps<CustomerPetsTabScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <div class="row">
        <strong>{s.countLabel}</strong>
        <div class="spacer" />
        <Show when={s.canCreate}>
          <Button variant="primary" size="sm" onClick={() => void s.onNew()}>
            {t('customers.petsTab.newPet')}
          </Button>
        </Show>
      </div>
      <Show when={s.error}>
        <p class="form-error">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('customers.retry')}
          </Button>
        </p>
      </Show>
      <div class="pet-cards">
        <For each={s.pets}>{(pet) => <Slot scope={pet} />}</For>
      </div>
    </div>
  );
}
