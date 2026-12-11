/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/campaigns` (Campaigns): the status filter and the list.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { I18n, t } from '../../../../i18n/i18n';

/** Name of each status, for display. */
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

/** A campaign of the list. */
@Observable
export class CampaignRowScope extends Scope {
  @observe() title = '';
  /** `draft`, `scheduled` or `sent` (the view picks the color). */
  @observe() status = '';
  /** Audience in words. */
  @observe() audience = '';
  /** Recipients fixed (scheduled/sent). */
  @observe() recipientCount = 0;
  /** Banner address, or empty. */
  @observe() bannerUrl = '';

  onOpen = Scope.ASYNC_ACTION;

  get statusLabel(): string {
    return CAMPAIGN_STATUS_LABELS[this.status] ?? this.status;
  }

  /** "1.234 destinatários" or "público calculado ao agendar". */
  get recipientsLabel(): string {
    if (this.status === 'draft') return t('campaigns.list.pendingAudience');
    return t('campaigns.list.recipients', { count: this.recipientCount, total: I18n.INSTANCE.number(this.recipientCount) });
  }
}

/** Status filter option. */
export interface StatusOption {
  /** Code (empty: all). */
  id: string;
  label: string;
}

/** Campaigns screen (`/store/campaigns`). */
@Observable
export class CampaignsScope extends Scope {
  @observe() title = t('campaigns.title');
  /** Filter options. */
  @observe() statusOptions: readonly StatusOption[] = [];
  /** Filtered status (from the address; empty: all). */
  @observe() status = '';
  @observe() rows: CampaignRowScope[] = [];
  @observe() loading = false;
  @observe() error = '';

  /** Filters by status (code; empty: all). */
  onFilter = Scope.ASYNC_ACTION_STRING;
  onNew = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** Position of the filter (the picker works by position). */
  get statusIndex(): number {
    return this.statusOptions.findIndex((option) => option.id === this.status);
  }

  /** "12 campanhas". */
  get countLabel(): string {
    return t('campaigns.list.count', { count: this.rows.length });
  }
}
