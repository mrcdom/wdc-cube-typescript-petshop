/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the product picker (combo with on-demand items; stock, POS and purchase order).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../i18n/i18n';

/** Picker option. */
export interface ProductOption {
  /** Id. */
  id: number;
  /** Option text ("PC-00012 · Ração Adultos 3 kg · R$ 89,90"). */
  label: string;
}

/** Product picker. */
@Observable
export class ProductPickerScope extends Scope {
  /** Field label. */
  @observe() caption = t('components.productPicker.caption');
  /** Typed text (mirror of the typing). */
  @observe() text = '';
  /** Options of the last search. */
  @observe() options: ProductOption[] = [];
  /** Total of products matching the last search. */
  @observe() total = 0;
  /** The chosen one. */
  @observe() selectedId?: number;
  /** Text of the chosen one (the field shows it). */
  @observe() selectedLabel = '';
  @observe() loading = false;
  @observe() enabled = true;

  /** Mirror of the typing (no guard). */
  onSyncText = Scope.SYNC_ACTION_STRING;
  /** Searches the products for the text (fills `options`). */
  onSearch = Scope.ASYNC_ACTION_STRING;
  onPick = Scope.ASYNC_ACTION_NUMBER;
}
