/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope da aba "Peso" da ficha do pet: a curva de peso e a pesagem nova.
 */
import { I18n, t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { dateOfIso } from './pet-dates';

/** Uma pesagem: o número cru (para o gráfico) e o texto (para a tabela). */
export interface WeightPoint {
  /** ISO. */
  date: string;
  grams: number;
  /** Quilos, para o eixo do gráfico. */
  kg: number;
  dateLabel: string;
  weightLabel: string;
  /** "+0,4 kg" desde a pesagem anterior. */
  deltaLabel: string;
}

/** Aba "Peso". */
@Observable
export class PetWeightTabScope extends Scope {
  /** Pesagens em ordem de data. */
  @observe() points: WeightPoint[] = [];
  @observe() readOnly = false;
  /** Pesagem nova: data (ISO) e quilos digitados ("12,5"). */
  @observe() newDate = '';
  @observe() newKg = '';
  @observe() submitted = false;
  @observe() saving = false;
  /** Falha ao salvar (mantida, regra 18). */
  @observe({ kept: true }) error?: string;

  onSyncDate = Scope.SYNC_ACTION_ONE<Date | null>();
  onSyncKg = Scope.SYNC_ACTION_STRING;
  /** Registra a pesagem nova. */
  onAdd = Scope.ASYNC_ACTION;
  /** Tira uma pesagem (pela data ISO). */
  onRemove = Scope.ASYNC_ACTION_STRING;

  /** A data da pesagem nova como `Date` (campo de data). */
  get newDateValue(): Date | null {
    return dateOfIso(this.newDate);
  }

  /** Gramas da pesagem nova, ou `undefined` se o texto não é um peso. */
  get newGrams(): number | undefined {
    // separadores do idioma: "12,5" em pt-BR/it-IT, "12.5" em en-US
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
