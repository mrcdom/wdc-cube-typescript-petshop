/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/services`: the price table per size, edited cell by cell; the changes
 * stay pending until saved.
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import type { ServiceCategoryId, ServiceField, ServiceGridRow } from './services-table';

/** A category in the tabs (with the service count). */
export interface CategoryTab {
  /** `undefined` = all. */
  id: ServiceCategoryId | undefined;
  label: string;
  color: string;
}

/** Services screen. */
@Observable
export class ServicesScope extends Scope {
  @observe() loading = false;
  @observe() saving = false;
  @observe() error?: string;
  /** Notice of the last save (stays, even if a flip fails: rule 18). */
  @observe({ kept: true }) notice?: string;
  /** The category tabs (the first is "All"). */
  @observe() tabs: CategoryTab[] = [{ id: undefined, label: t('services.all'), color: '#0f766e' }];
  /** Chosen category (from the address). */
  @observe() category?: ServiceCategoryId;
  /** The rows of the chosen category, with the pending changes. */
  @observe() rows: ServiceGridRow[] = [];
  /** Pending changes (cells). */
  @observe() pendingCount = 0;
  /** Services with a pending change. */
  @observe() pendingServices = 0;
  /** Adjustment percentage (mirror of the field). */
  @observe() adjustText = '5';

  /** Opens another category. */
  onSelectCategory = Scope.ASYNC_ACTION_ONE<ServiceCategoryId | undefined>();
  /** An edited cell: service, field and value (reais for prices, minutes for the duration). */
  onEditCell = Scope.ASYNC_ACTION_THREE<number, ServiceField, number>();
  onSyncAdjust = Scope.SYNC_ACTION_STRING;
  /** Applies the percentage adjustment to the prices of the category on show (stays pending). */
  onAdjust = Scope.ASYNC_ACTION;
  onSave = Scope.ASYNC_ACTION;
  onDiscard = Scope.ASYNC_ACTION;
  onNew = Scope.ASYNC_ACTION;

  get tabIndex(): number {
    return Math.max(
      0,
      this.tabs.findIndex((tab) => tab.id === this.category),
    );
  }

  get hasPending(): boolean {
    return this.pendingCount > 0;
  }

  /** "12 serviços" or "12 serviços · 3 alterações em 2 serviços, não gravadas". */
  get summary(): string {
    const total = t('services.count', { count: this.rows.length });
    if (!this.pendingCount) return total;
    const changes = t('services.changes', { count: this.pendingCount });
    const services = t('services.count', { count: this.pendingServices });
    return t('services.summaryPending', { total, changes, services });
  }

  /** The typed adjustment, if valid (from -50% to +100%). */
  get adjustPercent(): number | undefined {
    const value = Number(this.adjustText.replace(',', '.'));
    return Number.isFinite(value) && value !== 0 && value >= -50 && value <= 100 ? value : undefined;
  }
}
