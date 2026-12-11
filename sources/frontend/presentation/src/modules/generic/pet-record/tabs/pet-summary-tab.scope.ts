/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the "Summary" tab of the pet record.
 */
import { Observable, observe, Scope } from 'wdc-cube';

/** A summary item (plain text; the view escapes it). */
export interface SummaryItem {
  label: string;
  value: string;
}

/** "Summary" tab. */
@Observable
export class PetSummaryTabScope extends Scope {
  @observe() items: SummaryItem[] = [];
  @observe() photoUrl = '';
  @observe() name = '';
  @observe() allergies = '';
  /** "V10 em 12/01/2027". */
  @observe() nextVaccineLabel = '';
  /** The next dose is already past. */
  @observe() vaccineOverdue = false;
  @observe() weightLabel = '';
}
