/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the customer picker (combo with on-demand items; pet record, referral, schedule/new, POS).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../i18n/i18n';

/** Picker option. */
export interface CustomerOption {
  /** Id. */
  id: number;
  /** Option text ("Name · CPF"). */
  label: string;
}

/** Customer picker. */
@Observable
export class CustomerPickerScope extends Scope {
  /** Field label. */
  @observe() caption = t('components.customerPicker.caption');
  /** Text of the empty field. */
  @observe() emptyText = t('components.customerPicker.empty');
  /** Typed text (mirror of the typing). */
  @observe() text = '';
  /** Options of the last search made by the owner (the default view searches through {@link find}). */
  @observe() options: CustomerOption[] = [];
  /** The chosen one. */
  @observe() selectedId?: number;
  /** Text of the chosen one (the field shows it before any search). */
  @observe() selectedLabel = '';
  @observe() loading = false;
  /** Read-only (profile without write access). */
  @observe() readOnly = false;
  /** Failure to show in the field (e.g. required). */
  @observe() errorMessage?: string;

  /** Mirror of the typing (no guard). */
  onSyncText = Scope.SYNC_ACTION_STRING;
  /** Picking a customer from the list. */
  onPick = Scope.ASYNC_ACTION_NUMBER;
  /** Clears the choice. */
  onClear = Scope.ASYNC_ACTION;

  /**
   * Query (changes no state at all): the options for the typed text. The view uses it as the provider
   * of the combo's on-demand items; with fewer than 2 letters, it does not query.
   */
  find: (text: string) => Promise<CustomerOption[]> = async () => [];
}
