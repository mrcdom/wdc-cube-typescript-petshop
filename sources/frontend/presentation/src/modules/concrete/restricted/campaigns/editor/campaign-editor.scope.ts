/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/campaigns/editor` (Campaign editor): content (title and email), audience (filter, total
 * and sample) and preview.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { I18n, t } from '../../../../../i18n/i18n';
import { CAMPAIGN_STATUS_LABELS } from '../campaigns.scope';

/** Customer from the audience sample (grid row). */
export interface RecipientRow {
  id: number;
  name: string;
  email: string;
  unitName: string;
  situation: string;
  petCount: number;
}

/** Campaign editor dialog (`/store/campaigns/editor`). */
@Observable
export class CampaignEditorScope extends Scope {
  /** Window title. */
  @observe() title = t('campaigns.editor.newTitle');
  /** Campaign being edited (empty: new). */
  @observe() campaignId?: number;
  /** Tab (from the address): `content`, `audience` or `preview`. */
  @observe() tab = 'content';
  @observe() loading = false;

  // Content
  /** Campaign title (mirror of the typing). */
  @observe() subject = '';
  /** Email body, in HTML (mirror of the editor). */
  @observe() html = '';
  /** Saved status. */
  @observe() status = 'draft';
  /** Campaign banner (address), or empty. */
  @observe() bannerUrl = '';

  // Audience
  @observe() speciesOptions: readonly string[] = [];
  @observe() speciesIndex = 0;
  @observe() unitOptions: readonly string[] = [];
  @observe() unitIndex = 0;
  @observe() situationOptions: readonly string[] = [];
  @observe() situationIndex = 0;
  /** Only those who accept email. */
  @observe() marketing = true;
  /** Calculated audience (total). */
  @observe() audienceTotal?: number;
  /** Audience sample (up to 50). */
  @observe() recipients: RecipientRow[] = [];
  @observe() audienceLoading = false;
  /** Customers chosen for the test send. */
  @observe() testIds: number[] = [];

  /** Saving (the buttons wait). */
  @observe() saving = false;
  /** Request to delete, awaiting confirmation. */
  @observe() confirmingDelete = false;
  /** Dialog notice (saved, failed); kept on a navigation failure (rule 18). */
  @observe({ kept: true }) message = '';
  /** Is the notice an error? */
  @observe({ kept: true }) messageIsError = false;

  onSelectTab = Scope.ASYNC_ACTION_STRING;
  onCalculate = Scope.ASYNC_ACTION;
  onSave = Scope.ASYNC_ACTION;
  onSchedule = Scope.ASYNC_ACTION;
  onAskDelete = Scope.ASYNC_ACTION;
  onCancelDelete = Scope.ASYNC_ACTION;
  onDelete = Scope.ASYNC_ACTION;
  onSendTest = Scope.ASYNC_ACTION;
  /** Closes the dialog (back to the list). */
  onClose = Scope.ASYNC_ACTION;

  // Mirrors of what the user types/chooses (no guard, outside the journal).
  onSyncSubject: (value: string) => void = () => {};
  onSyncHtml: (value: string) => void = () => {};
  onSyncSpecies: (index: number) => void = () => {};
  onSyncUnit: (index: number) => void = () => {};
  onSyncSituation: (index: number) => void = () => {};
  onSyncMarketing: (value: boolean) => void = () => {};
  onSyncTestIds: (ids: readonly number[]) => void = () => {};

  /** A sent one no longer changes. */
  get readOnly(): boolean {
    return this.status === 'sent';
  }

  get statusLabel(): string {
    return CAMPAIGN_STATUS_LABELS[this.status] ?? this.status;
  }

  /** Position of the tab (the bar works by position). */
  get tabIndex(): number {
    return ['content', 'audience', 'preview'].indexOf(this.tab);
  }

  /** "1.234 tutores recebem esta campanha". */
  get audienceLabel(): string {
    if (this.campaignId === undefined) return t('campaigns.editor.saveFirst');
    if (this.audienceTotal === undefined) return t('campaigns.editor.chooseAudience');
    return t('campaigns.editor.audienceTotal', { count: this.audienceTotal, total: I18n.INSTANCE.number(this.audienceTotal) });
  }

  /** Email preview: the banner and the body (HTML sanitized by the viewer). */
  get previewHtml(): string {
    const banner = this.bannerUrl ? `<p><img src="${this.bannerUrl}" alt="" style="max-width:100%"></p>` : '';
    return `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto">${banner}${this.html}</div>`;
  }
}
