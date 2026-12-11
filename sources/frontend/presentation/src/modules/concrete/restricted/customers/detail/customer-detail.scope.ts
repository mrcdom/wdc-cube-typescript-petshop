/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/store/customers/detail` (Ficha do tutor): o cabeçalho do tutor, as abas e o place de dentro
 * (a ficha do pet).
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { CUSTOMER_TABS, type CustomerTab } from './customer-detail.key';
import type { CustomerSituation } from 'petshop-shared-api';

/** Rótulo de cada aba. */
export const CUSTOMER_TAB_LABELS: Record<CustomerTab, string> = {
  get data() {
    return t('customers.detail.tabs.data');
  },
  get pets() {
    return t('customers.detail.tabs.pets');
  },
  get history() {
    return t('customers.detail.tabs.history');
  },
};

/** Tela ficha do tutor (`/store/customers/detail`). */
@Observable
export class CustomerDetailScope extends Scope {
  /** Tutor (do endereço). */
  @observe() customer?: number;
  @observe() name = '';
  @observe() cpfLabel = '';
  @observe() phoneLabel = '';
  @observe() email = '';
  @observe() unitName = '';
  @observe() sinceLabel = '';
  @observe() situation?: CustomerSituation;
  @observe() situationLabel = '';
  /** Centavos (negativo: fiado). */
  @observe() balance = 0;
  @observe() balanceLabel = '';
  @observe() petCount = 0;
  @observe() marketing = false;
  /** Retrato gerado do tutor (iniciais). */
  @observe() avatarUrl = '';
  @observe() loading = false;
  /** Falha ao carregar (ou tutor inexistente). */
  @observe() error?: string;
  /** Aba ativa (do endereço). */
  @observe() tab: CustomerTab = 'data';
  /** O scope da aba ativa. */
  @observe() tabBody?: Scope;
  /** O place de dentro (a ficha do pet), quando aberto. */
  @observe() child?: Scope;
  /** O perfil pode excluir tutores. */
  @observe() canDelete = false;

  /** Troca de aba (mesmo place: só o endereço muda). */
  onSelectTab = Scope.ASYNC_ACTION_ONE<CustomerTab>();
  /** Volta à lista, como estava. */
  onBack = Scope.ASYNC_ACTION;
  /** Pede a exclusão (diálogo de confirmação). */
  onDelete = Scope.ASYNC_ACTION;
  /** Tenta de novo, depois de uma falha. */
  onRetry = Scope.ASYNC_ACTION;

  /** As abas, na ordem da barra. */
  get tabs(): { code: CustomerTab; label: string }[] {
    return CUSTOMER_TABS.map((code) => ({ code, label: CUSTOMER_TAB_LABELS[code] }));
  }

  /** Posição da aba ativa. */
  get tabIndex(): number {
    return CUSTOMER_TABS.indexOf(this.tab);
  }

  /** "Desde 03/02/2024 · São Paulo". */
  get subtitle(): string {
    return [
      this.cpfLabel,
      this.phoneLabel,
      this.unitName && t('customers.detail.unit', { name: this.unitName }),
      this.sinceLabel && t('customers.detail.since', { date: this.sinceLabel }),
    ]
      .filter(Boolean)
      .join(' · ');
  }
}
