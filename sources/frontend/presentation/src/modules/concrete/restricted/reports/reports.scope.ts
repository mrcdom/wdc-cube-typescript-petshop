/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/relatorios` (Relatórios): as abas, a ativa (o seu scope no corpo) e o seletor de período.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';
import type { PeriodPickerScope } from '../../../../components/period-picker/period-picker.scope';
import type { ReportTabScope } from './report-tab.scope';

/** Uma aba da barra. */
export interface ReportTabOption {
  id: string;
  label: string;
}

/** Tela relatórios (`/loja/relatorios`). */
@Observable
export class ReportsScope extends Scope {
  @observe() title = t('reports.title');
  /** As abas, na ordem. */
  @observe() tabs: readonly ReportTabOption[] = [];
  /** A aba ativa (do endereço). */
  @observe() activeTab = '';
  /** O scope da aba ativa (a view o desenha com o Slot). */
  @observe() body?: ReportTabScope;
  /** O seletor de período (componente; entregue uma vez). */
  @observe() periodPicker?: PeriodPickerScope;
  /** Unidade dos números, para leitura. */
  @observe() unitLabel = '';

  /** Troca de aba (pelo id). */
  onSelectTab = Scope.ASYNC_ACTION_STRING;

  /** Posição da aba ativa (a barra trabalha por posição). */
  get activeIndex(): number {
    return this.tabs.findIndex((tab) => tab.id === this.activeTab);
  }
}
