/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/store/services`: a tabela de preços por porte, editada célula a célula; as alterações
 * ficam pendentes até gravar.
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import type { ServiceCategoryId, ServiceField, ServiceGridRow } from './services-table';

/** Uma categoria nas abas (com a contagem de serviços). */
export interface CategoryTab {
  /** `undefined` = todas. */
  id: ServiceCategoryId | undefined;
  label: string;
  color: string;
}

/** Tela de serviços. */
@Observable
export class ServicesScope extends Scope {
  @observe() loading = false;
  @observe() saving = false;
  @observe() error?: string;
  /** Aviso da última gravação (fica, mesmo se um flip falhar: regra 18). */
  @observe({ kept: true }) notice?: string;
  /** As abas de categoria (a primeira é "Todos"). */
  @observe() tabs: CategoryTab[] = [{ id: undefined, label: t('services.all'), color: '#0f766e' }];
  /** Categoria escolhida (do endereço). */
  @observe() category?: ServiceCategoryId;
  /** As linhas da categoria escolhida, com as alterações pendentes. */
  @observe() rows: ServiceGridRow[] = [];
  /** Alterações pendentes (células). */
  @observe() pendingCount = 0;
  /** Serviços com alteração pendente. */
  @observe() pendingServices = 0;
  /** Percentual do reajuste (espelho do campo). */
  @observe() adjustText = '5';

  /** Abre outra categoria. */
  onSelectCategory = Scope.ASYNC_ACTION_ONE<ServiceCategoryId | undefined>();
  /** Uma célula editada: serviço, campo e valor (reais nos preços, minutos na duração). */
  onEditCell = Scope.ASYNC_ACTION_THREE<number, ServiceField, number>();
  onSyncAdjust = Scope.SYNC_ACTION_STRING;
  /** Aplica o reajuste percentual aos preços da categoria à mostra (fica pendente). */
  onAdjust = Scope.ASYNC_ACTION;
  onSave = Scope.ASYNC_ACTION;
  onDiscard = Scope.ASYNC_ACTION;
  onNew = Scope.ASYNC_ACTION;

  get tabIndex(): number {
    return Math.max(
      0,
      this.tabs.findIndex((tab) => tab.id === this.category),
    );
  }

  get hasPending(): boolean {
    return this.pendingCount > 0;
  }

  /** "12 serviços" ou "12 serviços · 3 alterações em 2 serviços, não gravadas". */
  get summary(): string {
    const total = t('services.count', { count: this.rows.length });
    if (!this.pendingCount) return total;
    const changes = t('services.changes', { count: this.pendingCount });
    const services = t('services.count', { count: this.pendingServices });
    return t('services.summaryPending', { total, changes, services });
  }

  /** O reajuste digitado, se vale (de -50% a +100%). */
  get adjustPercent(): number | undefined {
    const value = Number(this.adjustText.replace(',', '.'));
    return Number.isFinite(value) && value !== 0 && value >= -50 && value <= 100 ? value : undefined;
  }
}
