/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { PetPedigreeTabScope } from 'petshop-frontend-presentation/pet-record';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button } from '../../../../components/ui';
import { PedigreeNode } from './pedigree-node';

/** Pedigree: ancestors as a tree (the pet on the left, the parents on the right) and the offspring. */
export function PetPedigreeTabView(props: ViewProps<PetPedigreeTabScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <div class="row">
        <h2 class="card-title">{t('pets.pedigree.title')}</h2>
        <span class="muted">
          {s.loading ? t('pets.loading') : s.knownCount ? t('pets.pedigree.known', { count: s.knownCount }) : t('pets.pedigree.noneKnown')}
        </span>
      </div>
      <Show when={s.error}>
        <p class="form-error">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('pets.retry')}
          </Button>
        </p>
      </Show>
      <div class="card pedigree">
        <Show when={s.tree}>{(tree) => <PedigreeNode item={tree()} onOpen={(id) => void s.onOpenPet(id)} />}</Show>
      </div>
      <div class="row">
        <h2 class="card-title">{t('pets.pedigree.children')}</h2>
        <Show when={!s.offspring.length}>
          <span class="muted">{t('pets.pedigree.noChildren')}</span>
        </Show>
      </div>
      <div class="offspring">
        <For each={s.offspring}>
          {(child) => (
            <button type="button" class="ped-node" onClick={() => void s.onOpenPet(child.petId)}>
              <img src={child.photoUrl} alt="" />
              <span class="ped-text">
                <strong>{child.name}</strong>
                <span class="ped-detail">{child.detail}</span>
              </span>
            </button>
          )}
        </For>
      </div>
    </div>
  );
}
