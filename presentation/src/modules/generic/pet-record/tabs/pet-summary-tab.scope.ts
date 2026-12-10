/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope da aba "Resumo" da ficha do pet.
 */
import { Observable, observe, Scope } from 'wdc-cube';

/** Um item do resumo (texto puro; a view escapa). */
export interface SummaryItem {
  label: string;
  value: string;
}

/** Aba "Resumo". */
@Observable
export class PetSummaryTabScope extends Scope {
  @observe() items: SummaryItem[] = [];
  @observe() photoUrl = '';
  @observe() name = '';
  @observe() allergies = '';
  /** "V10 em 12/01/2027". */
  @observe() nextVaccineLabel = '';
  /** A próxima dose já passou. */
  @observe() vaccineOverdue = false;
  @observe() weightLabel = '';
}
