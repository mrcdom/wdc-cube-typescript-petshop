/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the "Vaccines" tab of the pet record: the vaccination card, edited row by row and saved
 * at once.
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { dateOfIso } from './pet-dates';

/** Status of the next dose. */
export type DoseStatus = 'up_to_date' | 'due_soon' | 'overdue' | 'no_booster';

/** A row of the card, as the grid returns it on confirming. */
export interface VaccineInput {
  /** Row identity (`v12` saved, `n3` new). */
  key: string;
  name: string;
  date: Date | null;
  batch: string;
  next: Date | null;
}

/** A vaccine of the card. */
@Observable
export class VaccineRowScope extends Scope {
  /** Saved id (or `undefined` on a new row). */
  @observe() id?: number;
  @observe() name = '';
  /** Application, ISO. */
  @observe() date = '';
  @observe() batch = '';
  /** Next dose, ISO or empty. */
  @observe() next = '';
  @observe() status: DoseStatus = 'no_booster';
  @observe() statusLabel = '';

  /** Application as a date (for the grid's date field). */
  get dateValue(): Date | null {
    return dateOfIso(this.date);
  }

  /** Next dose as a date. */
  get nextValue(): Date | null {
    return dateOfIso(this.next);
  }
}

/** "Vaccines" tab. */
@Observable
export class PetVaccinesTabScope extends Scope {
  @observe() rows: VaccineRowScope[] = [];
  @observe() loading = false;
  @observe() readOnly = false;
  @observe() dirty = false;
  @observe() saving = false;
  @observe() error?: string;
  /** Failure when saving (kept, rule 18). */
  @observe({ kept: true }) saveError?: string;

  /** The grid confirmed a row (new or changed). */
  onCommitRow = Scope.ASYNC_ACTION_ONE<VaccineInput>();
  /** The grid deleted a row. */
  onDeleteRow = Scope.ASYNC_ACTION_STRING;
  /** Salva a carteira. */
  onSave = Scope.ASYNC_ACTION;
  /** Undoes what was not saved. */
  onDiscard = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** Common vaccine names (suggestions for the field). */
  readonly suggestions = ['V8', 'V10', 'Antirrábica', 'Gripe canina', 'Giárdia', 'Leishmaniose', 'V4 felina', 'V5 felina', 'FeLV'];

  /** Checks a row before the grid accepts it; returns the failure, or `undefined`. Changes nothing. */
  check(input: Pick<VaccineInput, 'name' | 'date' | 'next'>): string | undefined {
    if (!input.name.trim()) return t('pets.vaccines.nameRequired');
    if (!input.date) return t('pets.vaccines.dateRequired');
    if (input.next && input.next.getTime() < input.date.getTime()) return t('pets.vaccines.nextBefore');
    return undefined;
  }

  /** "4 vacinas · 1 vencida". */
  get countLabel(): string {
    const overdue = this.rows.filter((row) => row.status === 'overdue').length;
    const count = t('pets.vaccines.count', { count: this.rows.length });
    return overdue ? `${count} · ${t('pets.vaccines.overdue', { count: overdue })}` : count;
  }
}
