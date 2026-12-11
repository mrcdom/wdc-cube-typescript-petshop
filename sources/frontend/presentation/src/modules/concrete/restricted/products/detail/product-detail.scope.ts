/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/products/detail`: header, tabs (data and stock per unit) and the form,
 * with validation as getters (what another view would write the same way lives here, rule 13).
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { fieldToCents, formatMargin, isValidEan } from '../catalog-format';
import type { StockStatus } from '../products.types';
import { PRODUCT_TABS, type ProductTab } from './product-detail.key';

/** A choice option (category, supplier). */
export interface ChoiceOption {
  id: number;
  label: string;
}

/** Stock of a unit, ready for display. */
export interface LevelRow {
  unitId: number;
  unitName: string;
  quantity: number;
  minimum: number;
  status: StockStatus;
  statusLabel: string;
  batch: string;
  expires: string;
}

/** Name of each tab. */
export const PRODUCT_TAB_LABELS: Record<ProductTab, string> = {
  get data() {
    return t('products.detail.tabs.data');
  },
  get stock() {
    return t('products.detail.tabs.stock');
  },
};

/** Product record screen. */
@Observable
export class ProductDetailScope extends Scope {
  /** Product id; `undefined` on creation. */
  @observe() product?: number;
  @observe() tab: ProductTab = 'data';
  @observe() loading = false;
  @observe() saving = false;
  /** Notice about the last save (stays, even if a flip fails: rule 18). */
  @observe({ kept: true }) notice?: string;
  /** Failure opening the product. */
  @observe() error?: string;

  // header
  @observe() sku = '';
  @observe() title = '';
  @observe() categoryPath = '';
  @observe() imageUrl = '';
  @observe() stockSummary = '';

  // form (mirrors of the typing)
  @observe() name = '';
  @observe() ean = '';
  @observe() priceText = '';
  @observe() costText = '';
  @observe() tagsText = '';
  @observe() active = true;
  @observe() categoryId?: number;
  @observe() supplierId?: number;
  /** There was a change since the load. */
  @observe() dirty = false;
  /** Saving was already attempted (the error messages show from then on). */
  @observe() submitted = false;

  @observe() categoryOptions: ChoiceOption[] = [];
  @observe() supplierOptions: ChoiceOption[] = [];
  @observe() levels: LevelRow[] = [];

  /** The tabs, in order. */
  readonly tabs = PRODUCT_TABS;
  readonly tabLabels = PRODUCT_TABS.map((tab) => PRODUCT_TAB_LABELS[tab]);

  onSyncName = Scope.SYNC_ACTION_STRING;
  onSyncEan = Scope.SYNC_ACTION_STRING;
  onSyncPrice = Scope.SYNC_ACTION_STRING;
  onSyncCost = Scope.SYNC_ACTION_STRING;
  onSyncTags = Scope.SYNC_ACTION_STRING;
  onSyncActive = Scope.SYNC_ACTION_BOOLEAN;
  onPickCategory = Scope.SYNC_ACTION_NUMBER;
  onPickSupplier = Scope.SYNC_ACTION_NUMBER;
  onSelectTab = Scope.ASYNC_ACTION_ONE<ProductTab>();
  onSave = Scope.ASYNC_ACTION;
  onDiscard = Scope.ASYNC_ACTION;
  onDelete = Scope.ASYNC_ACTION;
  onBack = Scope.ASYNC_ACTION;
  /** Move this product's stock (goes to the stock). */
  onMoveStock = Scope.ASYNC_ACTION;

  get isNew(): boolean {
    return this.product === undefined;
  }

  get heading(): string {
    return this.isNew ? t('products.detail.newProduct') : this.title || t('products.detail.product');
  }

  get tabIndex(): number {
    return PRODUCT_TABS.indexOf(this.tab);
  }

  get nameError(): string | null {
    return this.submitted && !this.name.trim() ? t('products.detail.nameRequired') : null;
  }

  get eanError(): string | null {
    return isValidEan(this.ean.trim()) ? null : t('products.detail.eanInvalid');
  }

  get priceError(): string | null {
    if (!this.submitted && !this.priceText) return null;
    return fieldToCents(this.priceText) === undefined ? t('products.detail.priceRequired') : null;
  }

  get costError(): string | null {
    if (!this.submitted && !this.costText) return null;
    return fieldToCents(this.costText) === undefined ? t('products.detail.costRequired') : null;
  }

  get categoryError(): string | null {
    return this.submitted && this.categoryId === undefined ? t('products.detail.categoryRequired') : null;
  }

  get supplierError(): string | null {
    return this.submitted && this.supplierId === undefined ? t('products.detail.supplierRequired') : null;
  }

  /** Margin over the price, with what is typed. */
  get marginLabel(): string {
    const price = fieldToCents(this.priceText);
    const cost = fieldToCents(this.costText);
    return price !== undefined && cost !== undefined ? formatMargin(price, cost) : '—';
  }

  get categoryIndex(): number {
    return this.categoryOptions.findIndex((option) => option.id === this.categoryId);
  }

  get supplierIndex(): number {
    return this.supplierOptions.findIndex((option) => option.id === this.supplierId);
  }

  get canSave(): boolean {
    return !this.saving && !this.loading && (this.dirty || this.isNew);
  }
}
