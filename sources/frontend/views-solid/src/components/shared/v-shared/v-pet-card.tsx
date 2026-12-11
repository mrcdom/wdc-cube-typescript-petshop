/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { PetCardScope } from 'petshop-frontend-presentation/pets';

/** Pet card: portrait, name, species and breed, details and customer. */
export function PetCardView(props: ViewProps<PetCardScope>): Element {
  const s = props.scope;
  return (
    <button type="button" class="pet-card" onClick={() => void s.onOpen()}>
      <img class="pet-card-photo" src={s.photoUrl} alt="" loading="lazy" />
      <span class="pet-card-name">{s.name}</span>
      <span class="pet-card-kind">{s.kindLabel}</span>
      <span class="pet-card-detail">{s.detailLabel}</span>
      <Show when={s.customerName}>
        <span class="pet-card-owner">{t('components.petCard.owner', { name: s.customerName })}</span>
      </Show>
    </button>
  );
}
