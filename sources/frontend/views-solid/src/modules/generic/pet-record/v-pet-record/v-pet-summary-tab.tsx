/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { PetSummaryTabScope } from 'petshop-frontend-presentation/pet-record';
import { t } from 'petshop-frontend-presentation/i18n';

/** Summary. */
export function PetSummaryTabView(props: ViewProps<PetSummaryTabScope>): Element {
  const s = props.scope;
  return (
    <div class="pet-summary">
      <figure class="card pet-portrait">
        <img src={s.photoUrl} alt={t('pets.summary.photoOf', { name: s.name })} />
        <figcaption>{s.name}</figcaption>
      </figure>
      <div class="stack">
        <dl class="props">
          <For each={s.items}>
            {(item) => (
              <>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </>
            )}
          </For>
        </dl>
        <Show when={s.nextVaccineLabel}>
          <p class={s.vaccineOverdue ? 'tone-danger' : 'muted'}>
            <strong>{s.vaccineOverdue ? t('pets.summary.overdue') : t('pets.summary.next')}</strong>
            {s.nextVaccineLabel}
          </p>
        </Show>
      </div>
    </div>
  );
}
