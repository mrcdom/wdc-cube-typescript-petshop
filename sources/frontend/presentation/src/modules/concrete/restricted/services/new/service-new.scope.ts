/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/services/new`: the new service form (name, category, duration and price per
 * size), with validation as getters.
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { SIZES, type AnimalSize } from '../../../../../domain/index';
import { fieldToCents, fieldToInt } from '../../products/catalog-format';
import { SIZE_LABELS } from '../services-table';

/** A category to choose. */
export interface CategoryChoice {
  id: string;
  label: string;
  color: string;
}

/** New service dialog. */
@Observable
export class ServiceNewScope extends Scope {
  @observe() title = t('services.newService');
  @observe() name = '';
  @observe() categoryId?: string;
  @observe() minutesText = '60';
  /** Price of each size (value of the money field). */
  @observe() prices: Record<AnimalSize, string> = { S: '', M: '', L: '', XL: '' };
  @observe() categories: CategoryChoice[] = [];
  @observe() saving = false;
  @observe() submitted = false;
  /** Save failure (stays, even if a flip fails: rule 18). */
  @observe({ kept: true }) failure?: string;

  readonly sizes = SIZES;
  readonly sizeLabels = SIZE_LABELS;

  onSyncName = Scope.SYNC_ACTION_STRING;
  onSyncMinutes = Scope.SYNC_ACTION_STRING;
  onSyncPrice = Scope.SYNC_ACTION_TWO<AnimalSize, string>();
  onPickCategory = Scope.SYNC_ACTION_NUMBER;
  onSave = Scope.ASYNC_ACTION;
  /** Closes the dialog (back to the services). */
  onClose = Scope.ASYNC_ACTION;

  get categoryIndex(): number {
    return this.categories.findIndex((c) => c.id === this.categoryId);
  }

  get nameError(): string | null {
    return this.submitted && !this.name.trim() ? t('services.form.nameRequired') : null;
  }

  get categoryError(): string | null {
    return this.submitted && !this.categoryId ? t('services.form.categoryRequired') : null;
  }

  get minutesError(): string | null {
    const minutes = fieldToInt(this.minutesText);
    return minutes === undefined || minutes < 5 || minutes > 720 ? t('services.form.minutesError') : null;
  }

  priceError(size: AnimalSize): string | null {
    return this.submitted && fieldToCents(this.prices[size]) === undefined ? t('services.form.priceRequired') : null;
  }

  get valid(): boolean {
    return !!this.name.trim() && !!this.categoryId && this.minutesError === null && SIZES.every((size) => fieldToCents(this.prices[size]) !== undefined);
  }
}
