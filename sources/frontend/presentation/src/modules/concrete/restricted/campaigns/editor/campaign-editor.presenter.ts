/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/campaigns/editor` (Campaign editor, dialog place). The campaign and the tab go in the
 * address; half-typed text does not (it is discarded on F5, like an unsaved email draft). Saving
 * notifies the list (`refresh`); cancelling does not.
 */
import { CubePresenter, NOOP_VOID, Scope, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import type { Campaign } from '../../../../../domain/index';
import { I18n, t } from '../../../../../i18n/i18n';
import {
  BannerImageGet,
  CampaignAudience,
  CampaignCreate,
  CampaignDelete,
  CampaignGet,
  CampaignUpdate,
  type CampaignDraft,
  type CampaignStatus,
} from 'petshop-shared-api';
import { apiSession } from '../../../../../infra/index';
import type { RootPresenter } from '../../../../root.presenter';
import { AUDIENCE_SITUATIONS, AUDIENCE_SPECIES, parseAudience, writeAudience } from '../audience';
import { CampaignsKeys } from '../campaigns.key';
import type { CampaignsPresenter } from '../campaigns.presenter';
import { CampaignEditorKeys, EDITOR_TABS, type EditorTab } from './campaign-editor.key';
import { CampaignEditorScope } from './campaign-editor.scope';

/** Body of a new campaign (in the current language). */
const newHtml = (): string => t('campaigns.editor.newHtml');

/** Campaign editor dialog. */
export class CampaignEditorPresenter extends CubePresenter<RootPresenter, CampaignEditorScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private listScreen: CampaignsPresenter | undefined;
  private pending = 0;
  /** Signature of what is at hand: the campaign (in the journal). */
  private readonly loaded = Scope.property<string>(this.scope, '\u0000');
  /** The session's units, in the picker's order (index 0: all). */
  private unitIds: number[] = [];
  /** Banner of the campaign at hand: saving returns it as is (the editor does not change it). */
  private readonly bannerId = Scope.property<number | null>(this.scope, null);

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new CampaignEditorScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    this.pending++;
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new CampaignEditorKeys(this.app, intent);
    // on every call: the slot and the list come from the level above (rule 1)
    this.dialogSlot = keys.dialogSlot;
    this.listScreen = keys.screen;
    if (initialization) this.bind();

    this.scope.tab = keys.tab;
    this.scope.campaignId = keys.campaign;
    this.dialogSlot(this.scope);

    const signature = String(keys.campaign ?? 'new');
    if (signature !== this.loaded()) {
      this.loaded(signature);
      this.scope.message = '';
      this.scope.confirmingDelete = false;
      if (keys.campaign === undefined) this.showNew();
      else {
        this.scope.loading = true;
        const id = keys.campaign;
        this.afterCommit(() => this.load(id));
      }
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new CampaignEditorKeys(this.app, intent);
    keys.campaign = this.scope.campaignId;
    keys.tab = (EDITOR_TABS as readonly string[]).includes(this.scope.tab) ? (this.scope.tab as EditorTab) : 'content';
  }

  private bind(): void {
    const scope = this.scope;
    const units = this.app.session?.units ?? [];
    this.unitIds = units.map((unit) => unit.id);
    scope.speciesOptions = [t('campaigns.editor.allSpecies'), ...AUDIENCE_SPECIES.map((s) => s.label)];
    scope.unitOptions = [t('campaigns.editor.allUnits'), ...units.map((unit) => unit.name)];
    scope.situationOptions = [t('campaigns.editor.anySituation'), ...AUDIENCE_SITUATIONS.map((s) => s.label)];
    scope.onSelectTab = this.action(this.onSelectTab);
    scope.onCalculate = this.action(this.onCalculate);
    scope.onSave = this.action(async () => this.save(this.scope.status as CampaignStatus));
    scope.onSchedule = this.action(async () => this.save('scheduled'));
    scope.onAskDelete = this.action(async () => {
      this.scope.confirmingDelete = true;
    });
    scope.onCancelDelete = this.action(async () => {
      this.scope.confirmingDelete = false;
    });
    scope.onDelete = this.action(this.onDelete);
    scope.onSendTest = this.action(this.onSendTest);
    scope.onClose = this.action(this.onClose);
    // mirrors of the typing: no guard and outside the journal (rule 18)
    scope.onSyncSubject = (value) => untracked(() => (scope.subject = value));
    scope.onSyncHtml = (value) => untracked(() => (scope.html = value));
    scope.onSyncSpecies = (index) => untracked(() => (scope.speciesIndex = index));
    scope.onSyncUnit = (index) => untracked(() => (scope.unitIndex = index));
    scope.onSyncSituation = (index) => untracked(() => (scope.situationIndex = index));
    scope.onSyncMarketing = (value) => untracked(() => (scope.marketing = value));
    scope.onSyncTestIds = (ids) => untracked(() => (scope.testIds = [...ids]));
  }

  // :: Loading

  private showNew(): void {
    this.scope.title = t('campaigns.editor.newTitle');
    this.scope.subject = '';
    this.scope.html = newHtml();
    this.scope.status = 'draft';
    this.bannerId(null);
    this.scope.bannerUrl = '';
    this.showAudience('marketing=1');
    this.scope.loading = false;
  }

  private async load(id: number): Promise<void> {
    const token = ++this.pending;
    await this.deliver(
      new CampaignGet({ id }).run(apiSession()).then(({ campaign }) => campaign),
      (campaign) => {
        if (token !== this.pending) return;
        this.show(campaign);
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.say(caught instanceof Error ? caught.message : String(caught), true);
        this.loaded('\u0000');
      },
    );
  }

  private show(campaign: Campaign): void {
    this.scope.loading = false;
    this.scope.title = t('campaigns.editor.titleOf', { title: campaign.title });
    this.scope.subject = campaign.title;
    this.scope.html = campaign.html;
    this.scope.status = campaign.status;
    this.bannerId(campaign.bannerId);
    this.scope.bannerUrl = campaign.bannerId ? new BannerImageGet({ id: campaign.bannerId, width: 640 }).url(apiSession()) : '';
    this.showAudience(campaign.audienceFilter);
  }

  private showAudience(filter: string): void {
    const audience = parseAudience(filter);
    this.scope.speciesIndex = 1 + AUDIENCE_SPECIES.findIndex((s) => s.id === audience.species);
    this.scope.unitIndex = audience.unitId === undefined ? 0 : 1 + this.unitIds.indexOf(audience.unitId);
    this.scope.situationIndex = 1 + AUDIENCE_SITUATIONS.findIndex((s) => s.id === audience.situation);
    this.scope.marketing = audience.marketing;
    this.scope.audienceTotal = undefined;
    this.scope.recipients = [];
    this.scope.testIds = [];
  }

  /** The filter chosen in the form, in the API's text. */
  private audienceFilter(): string {
    return writeAudience({
      species: AUDIENCE_SPECIES[this.scope.speciesIndex - 1]?.id,
      unitId: this.unitIds[this.scope.unitIndex - 1],
      situation: AUDIENCE_SITUATIONS[this.scope.situationIndex - 1]?.id,
      marketing: this.scope.marketing,
    });
  }

  private say(message: string, error = false): void {
    this.scope.message = message;
    this.scope.messageIsError = error;
  }

  // :: Actions

  protected async onSelectTab(tab: string): Promise<void> {
    const known = EDITOR_TABS.find((value) => value === tab);
    if (!known || known === this.scope.tab) return;
    this.scope.tab = known;
    // the tab is a parameter: same place, no flip (rule 7); no stop of its own for Back (written over the editor's entry)
    this.updateHistory({ replace: true });
  }

  protected async onCalculate(): Promise<void> {
    const id = this.scope.campaignId;
    if (id === undefined) return;
    this.scope.audienceLoading = true;
    try {
      // inside an action: the response writes directly (the action has the turn)
      const { preview } = await new CampaignAudience({ id, fields: { audienceFilter: this.audienceFilter() } }).run(apiSession());
      this.scope.audienceTotal = preview.total;
      this.scope.recipients = preview.sample.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        unitName: c.unitName,
        situation: c.situation,
        petCount: c.petCount,
      }));
      this.scope.testIds = [];
    } finally {
      this.scope.audienceLoading = false;
    }
  }

  private async save(status: CampaignStatus): Promise<void> {
    if (this.scope.readOnly) return;
    const subject = this.scope.subject.trim();
    if (subject.length < 3) {
      this.say(t('campaigns.editor.titleTooShort'), true);
      this.scope.tab = 'content';
      this.updateHistory({ replace: true });
      return;
    }
    this.scope.saving = true;
    try {
      const draft: CampaignDraft = {
        title: subject,
        html: this.scope.html,
        audienceFilter: this.audienceFilter(),
        status,
        // the editor does not change the banner: `null` would erase it on the server
        bannerId: this.bannerId(),
      };
      const campaignId = this.scope.campaignId;
      const { campaign: saved } =
        campaignId === undefined
          ? await new CampaignCreate({ fields: draft }).run(apiSession())
          : await new CampaignUpdate({ id: campaignId, fields: draft }).run(apiSession());
      const created = this.scope.campaignId === undefined;
      this.loaded(String(saved.id));
      this.scope.campaignId = saved.id;
      this.show(saved);
      this.say(
        status === 'scheduled' ? t('campaigns.editor.scheduled', { total: I18n.INSTANCE.number(saved.recipientIds.length) }) : t('campaigns.editor.draftSaved'),
      );
      if (created) this.updateHistory({ replace: true }); // the new campaign got an id: written over the entry (Back skips the empty form)
      this.listScreen?.refresh(); // whoever changes the data notifies the list's owner (rule 17)
    } catch (caught) {
      this.say(caught instanceof Error ? caught.message : String(caught), true);
    } finally {
      this.scope.saving = false;
    }
  }

  protected async onDelete(): Promise<void> {
    const id = this.scope.campaignId;
    this.scope.confirmingDelete = false;
    if (id === undefined) {
      await this.onClose();
      return;
    }
    try {
      await new CampaignDelete({ id }).run(apiSession());
    } catch (caught) {
      this.say(caught instanceof Error ? caught.message : String(caught), true);
      return;
    }
    this.listScreen?.refresh();
    await new CampaignsKeys(this.app).flip({ replace: true }); // in place of the campaign that is gone
  }

  protected async onSendTest(): Promise<void> {
    const count = this.scope.testIds.length;
    if (!count) {
      this.say(t('campaigns.editor.pickTest'), true);
      return;
    }
    // simulated: the demo does not send emails
    this.say(t('campaigns.editor.testSent', { count }));
  }

  /** Back to the list, as it is (keys from the state). */
  protected async onClose(): Promise<void> {
    await new CampaignsKeys(this.app).flip({ replace: true }); // in place of the editor, as Back would
  }
}
