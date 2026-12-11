/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the "Pets" tab of the customer record: the strip of pet cards.
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import type { PetCardScope } from '../../pets/pet-card.scope';

/** "Pets" tab. */
@Observable
export class CustomerPetsTabScope extends Scope {
  @observe() pets: PetCardScope[] = [];
  @observe() loading = false;
  @observe() error?: string;
  /** The profile can register pets. */
  @observe() canCreate = false;

  /** Registers a pet for the customer. */
  onNew = Scope.ASYNC_ACTION;
  /** Tries again, after a failure. */
  onRetry = Scope.ASYNC_ACTION;

  /** "3 pets". */
  get countLabel(): string {
    if (this.loading && this.pets.length === 0) return t('customers.loading');
    return t('customers.petsTab.count', { count: this.pets.length });
  }
}
