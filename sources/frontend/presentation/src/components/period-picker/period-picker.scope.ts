/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the period picker (component without a place; dashboard, sales, reports, cash register).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { PERIOD_LABELS, PERIODS, type Period } from './period';

/** A picker option. */
export interface PeriodOption {
  /** Code. */
  code: Period;
  /** Name. */
  label: string;
}

/** The options, in order (the same for every owner), in the current language. */
const options = (): readonly PeriodOption[] => PERIODS.map((code) => ({ code, label: PERIOD_LABELS[code] }));

/** Period picker. */
@Observable
export class PeriodPickerScope extends Scope {
  /** Code of the period shown. */
  @observe() period = '';
  /** Text of the period, for display. */
  @observe() label = '';
  /** Title above the box (the owner decides; empty = no title). */
  @observe() caption = '';
  /** The periods the owner accepts (by default, all of them). */
  @observe() options: readonly PeriodOption[] = options();

  /** The user's choice (the code). */
  onPick = Scope.ASYNC_ACTION_STRING;

  /** Position of the period shown in `options` (the picker works by position). */
  get index(): number {
    return this.options.findIndex((option) => option.code === this.period);
  }
}
