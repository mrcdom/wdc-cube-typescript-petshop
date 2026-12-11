/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the "Weight" tab of the pet record: the weight curve and the new weighing.
 */
import { I18n, t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { dateOfIso } from './pet-dates';

/** A weighing: the raw number (for the chart) and the text (for the table). */
export interface WeightPoint {
  /** ISO. */
  date: string;
  grams: number;
  /** Kilos, for the chart axis. */
  kg: number;
  dateLabel: string;
  weightLabel: string;
  /** "+0,4 kg" desde a pesagem anterior. */
  deltaLabel: string;
}

/** "Weight" tab. */
@Observable
export class PetWeightTabScope extends Scope {
  /** Weighings in date order. */
  @observe() points: WeightPoint[] = [];
  @observe() readOnly = false;
  /** New weighing: date (ISO) and typed kilos ("12,5"). */
  @observe() newDate = '';
  @observe() newKg = '';
  @observe() submitted = false;
  @observe() saving = false;
  /** Failure when saving (kept, rule 18). */
  @observe({ kept: true }) error?: string;

  onSyncDate = Scope.SYNC_ACTION_ONE<Date | null>();
  onSyncKg = Scope.SYNC_ACTION_STRING;
  /** Records the new weighing. */
  onAdd = Scope.ASYNC_ACTION;
  /** Removes a weighing (by the ISO date). */
  onRemove = Scope.ASYNC_ACTION_STRING;

  /** The date of the new weighing as a `Date` (date field). */
  get newDateValue(): Date | null {
    return dateOfIso(this.newDate);
  }

  /** Grams of the new weighing, or `undefined` if the text is not a weight. */
  get newGrams(): number | undefined {
    // the language's separators: "12,5" in pt-BR/it-IT, "12.5" in en-US
    const decimal = I18n.INSTANCE.number(1.5).charAt(1);
    const text = decimal === ',' ? this.newKg.replace(/\./g, '').replace(',', '.') : this.newKg.replace(/,/g, '');
    const kg = Number(text);
    return Number.isFinite(kg) && kg > 0 && kg <= 200 ? Math.round(kg * 1000) : undefined;
  }

  get kgError(): string | undefined {
    if (!this.newKg.trim()) return this.submitted ? t('pets.weight.kgRequired') : undefined;
    return this.newGrams === undefined ? t('pets.weight.kgInvalid') : undefined;
  }

  get dateError(): string | undefined {
    return this.submitted && !this.newDate ? t('pets.weight.dateRequired') : undefined;
  }

  /** "12,4 kg (+0,3 kg)". */
  get currentLabel(): string {
    const last = this.points.at(-1);
    return last ? `${last.weightLabel}${last.deltaLabel ? ` (${last.deltaLabel})` : ''}` : t('pets.weight.currentNone');
  }
}
