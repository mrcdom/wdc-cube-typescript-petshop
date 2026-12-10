/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope da aba "Pets" da ficha do tutor: a faixa de cartões dos pets.
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import type { PetCardScope } from '../../pets/pet-card.scope';

/** Aba "Pets". */
@Observable
export class CustomerPetsTabScope extends Scope {
  @observe() pets: PetCardScope[] = [];
  @observe() loading = false;
  @observe() error?: string;
  /** O perfil pode cadastrar pets. */
  @observe() canCreate = false;

  /** Cadastra um pet para o tutor. */
  onNew = Scope.ASYNC_ACTION;
  /** Tenta de novo, depois de uma falha. */
  onRetry = Scope.ASYNC_ACTION;

  /** "3 pets". */
  get countLabel(): string {
    if (this.loading && this.pets.length === 0) return t('customers.loading');
    return t('customers.petsTab.count', { count: this.pets.length });
  }
}
