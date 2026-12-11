/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/reports` (Reports): the tabs, the active one (its scope in the body) and the period picker.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';
import type { PeriodPickerScope } from '../../../../components/period-picker/period-picker.scope';
import type { ReportTabScope } from './report-tab.scope';

/** A tab of the bar. */
export interface ReportTabOption {
  id: string;
  label: string;
}

/** Reports screen (`/store/reports`). */
@Observable
export class ReportsScope extends Scope {
  @observe() title = t('reports.title');
  /** The tabs, in order. */
  @observe() tabs: readonly ReportTabOption[] = [];
  /** The active tab (from the address). */
  @observe() activeTab = '';
  /** The scope of the active tab (the view draws it with the Slot). */
  @observe() body?: ReportTabScope;
  /** The period picker (component; handed over once). */
  @observe() periodPicker?: PeriodPickerScope;
  /** Unit of the numbers, for display. */
  @observe() unitLabel = '';

  /** Switches tabs (by id). */
  onSelectTab = Scope.ASYNC_ACTION_STRING;

  /** Position of the active tab (the bar works by position). */
  get activeIndex(): number {
    return this.tabs.findIndex((tab) => tab.id === this.activeTab);
  }
}
