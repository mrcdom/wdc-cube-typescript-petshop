/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/servicos/novo`: o formulário do serviço novo (nome, categoria, duração e preço por
 * porte), com a validação como getters.
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { SIZES, type AnimalSize } from '../../../../../domain/index';
import { fieldToCents, fieldToInt } from '../../products/catalog-format';
import { SIZE_LABELS } from '../services-table';

/** Uma categoria para a escolha. */
export interface CategoryChoice {
  id: string;
  label: string;
  color: string;
}

/** Diálogo de serviço novo. */
@Observable
export class ServiceNewScope extends Scope {
  @observe() title = t('services.newService');
  @observe() name = '';
  @observe() categoryId?: string;
  @observe() minutesText = '60';
  /** Preço de cada porte (valor do campo de dinheiro). */
  @observe() prices: Record<AnimalSize, string> = { P: '', M: '', G: '', GG: '' };
  @observe() categories: CategoryChoice[] = [];
  @observe() saving = false;
  @observe() submitted = false;
  /** Falha da gravação (fica, mesmo se um flip falhar: regra 18). */
  @observe({ kept: true }) failure?: string;

  readonly sizes = SIZES;
  readonly sizeLabels = SIZE_LABELS;

  onSyncName = Scope.SYNC_ACTION_STRING;
  onSyncMinutes = Scope.SYNC_ACTION_STRING;
  onSyncPrice = Scope.SYNC_ACTION_TWO<AnimalSize, string>();
  onPickCategory = Scope.SYNC_ACTION_NUMBER;
  onSave = Scope.ASYNC_ACTION;
  /** Fecha o diálogo (volta aos serviços). */
  onClose = Scope.ASYNC_ACTION;

  get categoryIndex(): number {
    return this.categories.findIndex((c) => c.id === this.categoryId);
  }

  get nameError(): string | null {
    return this.submitted && !this.name.trim() ? t('services.form.nameRequired') : null;
  }

  get categoryError(): string | null {
    return this.submitted && !this.categoryId ? t('services.form.categoryRequired') : null;
  }

  get minutesError(): string | null {
    const minutes = fieldToInt(this.minutesText);
    return minutes === undefined || minutes < 5 || minutes > 720 ? t('services.form.minutesError') : null;
  }

  priceError(size: AnimalSize): string | null {
    return this.submitted && fieldToCents(this.prices[size]) === undefined ? t('services.form.priceRequired') : null;
  }

  get valid(): boolean {
    return (
      !!this.name.trim() &&
      !!this.categoryId &&
      this.minutesError === null &&
      SIZES.every((size) => fieldToCents(this.prices[size]) !== undefined)
    );
  }
}
