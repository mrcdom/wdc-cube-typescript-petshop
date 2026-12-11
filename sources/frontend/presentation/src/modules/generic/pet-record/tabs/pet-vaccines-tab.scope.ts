/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope da aba "Vacinas" da ficha do pet: a carteira de vacinação, editada linha a linha e salva de
 * uma vez.
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { dateOfIso } from './pet-dates';

/** Situação da próxima dose. */
export type DoseStatus = 'up_to_date' | 'due_soon' | 'overdue' | 'no_booster';

/** Uma linha da carteira, como a grade a devolve ao confirmar. */
export interface VaccineInput {
  /** Identidade da linha (`v12` gravada, `n3` nova). */
  key: string;
  name: string;
  date: Date | null;
  batch: string;
  next: Date | null;
}

/** Uma vacina da carteira. */
@Observable
export class VaccineRowScope extends Scope {
  /** Id gravado (ou `undefined` numa linha nova). */
  @observe() id?: number;
  @observe() name = '';
  /** Aplicação, ISO. */
  @observe() date = '';
  @observe() batch = '';
  /** Próxima dose, ISO ou vazio. */
  @observe() next = '';
  @observe() status: DoseStatus = 'no_booster';
  @observe() statusLabel = '';

  /** Aplicação como data (para o campo de data da grade). */
  get dateValue(): Date | null {
    return dateOfIso(this.date);
  }

  /** Próxima dose como data. */
  get nextValue(): Date | null {
    return dateOfIso(this.next);
  }
}

/** Aba "Vacinas". */
@Observable
export class PetVaccinesTabScope extends Scope {
  @observe() rows: VaccineRowScope[] = [];
  @observe() loading = false;
  @observe() readOnly = false;
  @observe() dirty = false;
  @observe() saving = false;
  @observe() error?: string;
  /** Falha ao salvar (mantida, regra 18). */
  @observe({ kept: true }) saveError?: string;

  /** A grade confirmou uma linha (nova ou alterada). */
  onCommitRow = Scope.ASYNC_ACTION_ONE<VaccineInput>();
  /** A grade excluiu uma linha. */
  onDeleteRow = Scope.ASYNC_ACTION_STRING;
  /** Salva a carteira. */
  onSave = Scope.ASYNC_ACTION;
  /** Desfaz o que não foi salvo. */
  onDiscard = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** Nomes de vacinas comuns (sugestões do campo). */
  readonly suggestions = ['V8', 'V10', 'Antirrábica', 'Gripe canina', 'Giárdia', 'Leishmaniose', 'V4 felina', 'V5 felina', 'FeLV'];

  /** Confere uma linha antes de a grade aceitar; devolve a falha, ou `undefined`. Não muda nada. */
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
