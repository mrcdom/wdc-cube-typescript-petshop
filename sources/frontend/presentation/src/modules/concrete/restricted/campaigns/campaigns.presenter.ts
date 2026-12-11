/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/campaigns` (Campaigns): the list filtered by status (in the address) and the door to the
 * editor (child dialog). Whoever saves in the editor notifies the list (`refresh`); opening and closing the editor does not reload.
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';
import { CAMPAIGN_STATUSES, CampaignQuery, type CampaignStatus, type CampaignSummary } from 'petshop-shared-api';
import { apiSession, apiUrl } from '../../../../infra/index';
import type { RootPresenter } from '../../../root.presenter';
import { reuseRows } from '../../../../domain/index';
import { describeAudience, parseAudience } from './audience';
import { CampaignsKeys } from './campaigns.key';
import { CampaignRowScope, CampaignsScope } from './campaigns.scope';
import { CampaignEditorKeys } from './editor/campaign-editor.key';

/** Options of the status filter (in the current language). */
const statusOptions = () => [
  { id: '', label: t('campaigns.statusFilter.all') },
  ...CAMPAIGN_STATUSES.map((id) => ({ id, label: t(`campaigns.statusFilter.${id}`) })),
];

/** Campaigns screen. */
export class CampaignsPresenter extends CubePresenter<RootPresenter, CampaignsScope> {
  private pending = 0;
  /** Signature of what is at hand (in the journal: a failed flip gives it back). */
  private readonly loaded = Scope.property(this.scope, '\u0000');

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new CampaignsScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new CampaignsKeys(this.app, intent);
    // on every call: the shell comes from the level above (rule 1); the slot is used straight from the keys
    if (!(await keys.owner?.allowEntry('campaigns', intent))) return false;
    keys.screen = this; // the editor (below) notifies the list after saving

    if (initialization) {
      this.scope.statusOptions = statusOptions();
      this.scope.onFilter = this.action(this.onFilter);
      this.scope.onNew = this.action(this.onNew);
      this.scope.onRetry = this.action(async () => this.reload());
    }
    this.scope.status = keys.status ?? '';
    keys.parentSlot(this.scope);

    // passing through the path (opening/closing the editor) is not reloading (rule 17)
    if (this.scope.status !== this.loaded()) {
      this.markLoading();
      this.afterCommit(() => this.load());
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new CampaignsKeys(this.app, intent);
    keys.status = (CAMPAIGN_STATUSES as readonly string[]).includes(this.scope.status) ? (this.scope.status as CampaignStatus) : undefined;
  }

  /** Called by whoever changed the data (the editor, after saving or deleting). */
  refresh(): void {
    this.reload();
  }

  protected async onFilter(status: string): Promise<void> {
    if (status !== '' && !(CAMPAIGN_STATUSES as readonly string[]).includes(status)) return;
    if (status === this.scope.status) return;
    this.scope.status = status;
    this.updateHistory(); // same place: no flip (rule 7)
    this.reload();
  }

  protected async onNew(): Promise<void> {
    await new CampaignEditorKeys(this.app).flip();
  }

  private markLoading(): void {
    this.loaded(this.scope.status);
    this.scope.loading = true;
    this.scope.error = '';
  }

  private reload(): void {
    this.markLoading();
    void this.load();
  }

  private async load(): Promise<void> {
    const token = ++this.pending;
    const status = this.scope.status as CampaignStatus | '';
    await this.deliver(
      new CampaignQuery()
        .status(status || undefined)
        .run(apiSession())
        .then(({ campaigns }) => campaigns),
      (list) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.rows = reuseRows(
          this.scope.rows,
          list,
          (c) => c.id,
          (c, reuse) => this.rowOf(c, reuse),
        );
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.error = caught instanceof Error ? caught.message : String(caught);
        this.loaded('\u0000'); // the next pass tries again
      },
    );
  }

  private rowOf(campaign: CampaignSummary, reuse?: CampaignRowScope): CampaignRowScope {
    const row = reuse ?? new CampaignRowScope();
    row.identity = campaign.id;
    row.title = campaign.title;
    row.status = campaign.status;
    row.audience = describeAudience(parseAudience(campaign.audienceFilter), (id) => this.app.session?.units.find((u) => u.id === id)?.name);
    row.recipientCount = campaign.recipientCount;
    row.bannerUrl = campaign.bannerUrl ? `${apiUrl(campaign.bannerUrl)}?w=240` : '';
    if (!reuse) {
      row.onOpen = this.action(async () => {
        const keys = new CampaignEditorKeys(this.app);
        keys.campaign = campaign.id;
        await keys.flip();
      });
      row.update = this.update;
    }
    return row;
  }
}
