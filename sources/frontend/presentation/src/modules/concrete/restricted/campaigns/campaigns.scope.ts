/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/store/campaigns` (Campanhas): o filtro por situação e a lista.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { I18n, t } from '../../../../i18n/i18n';

/** Nome de cada situação, para leitura. */
export const CAMPAIGN_STATUS_LABELS: Record<string, string> = {
  get draft() {
    return t('campaigns.status.draft');
  },
  get scheduled() {
    return t('campaigns.status.scheduled');
  },
  get sent() {
    return t('campaigns.status.sent');
  },
};

/** Uma campanha da lista. */
@Observable
export class CampaignRowScope extends Scope {
  @observe() title = '';
  /** `draft`, `scheduled` ou `sent` (a view escolhe a cor). */
  @observe() status = '';
  /** Público em palavras. */
  @observe() audience = '';
  /** Destinatários fixados (agendada/enviada). */
  @observe() recipientCount = 0;
  /** Endereço do banner, ou vazio. */
  @observe() bannerUrl = '';

  onOpen = Scope.ASYNC_ACTION;

  get statusLabel(): string {
    return CAMPAIGN_STATUS_LABELS[this.status] ?? this.status;
  }

  /** "1.234 destinatários" ou "público calculado ao agendar". */
  get recipientsLabel(): string {
    if (this.status === 'draft') return t('campaigns.list.pendingAudience');
    return t('campaigns.list.recipients', { count: this.recipientCount, total: I18n.INSTANCE.number(this.recipientCount) });
  }
}

/** Opção do filtro por situação. */
export interface StatusOption {
  /** Código (vazio: todas). */
  id: string;
  label: string;
}

/** Tela campanhas (`/store/campaigns`). */
@Observable
export class CampaignsScope extends Scope {
  @observe() title = t('campaigns.title');
  /** Opções do filtro. */
  @observe() statusOptions: readonly StatusOption[] = [];
  /** Situação filtrada (do endereço; vazio: todas). */
  @observe() status = '';
  @observe() rows: CampaignRowScope[] = [];
  @observe() loading = false;
  @observe() error = '';

  /** Filtra pela situação (código; vazio: todas). */
  onFilter = Scope.ASYNC_ACTION_STRING;
  onNew = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** Posição do filtro (o seletor trabalha por posição). */
  get statusIndex(): number {
    return this.statusOptions.findIndex((option) => option.id === this.status);
  }

  /** "12 campanhas". */
  get countLabel(): string {
    return t('campaigns.list.count', { count: this.rows.length });
  }
}
