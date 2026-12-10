/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter de `/loja/campanhas/editor` (Editor de campanha, diálogo-place). A campanha e a aba vão no
 * endereço; o texto meio digitado não (é descartado num F5, como num rascunho de e-mail não salvo). Gravar
 * avisa a lista (`refresh`); cancelar não.
 */
import { CubePresenter, NOOP_VOID, Scope, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import type { Campaign } from '../../../../../domain/index';
import { I18n, t } from '../../../../../i18n/i18n';
import { BannerImageGet, CampaignAudience, CampaignCreate, CampaignDelete, CampaignGet, CampaignUpdate, type CampaignDraft, type CampaignStatus } from 'petshop-api';
import type { AudiencePreview } from 'petshop-contract';
import { apiSession } from '../../../../../infra/index';
import type { RootPresenter } from '../../../../root.presenter';
import { AUDIENCE_SITUATIONS, AUDIENCE_SPECIES, parseAudience, writeAudience } from '../audience';
import { CampaignsKeys } from '../campaigns.key';
import type { CampaignsPresenter } from '../campaigns.presenter';
import { CampaignEditorKeys, EDITOR_TABS, type EditorTab } from './campaign-editor.key';
import { CampaignEditorScope } from './campaign-editor.scope';

/** Corpo de uma campanha nova (no idioma atual). */
const newHtml = (): string => t('campaigns.editor.newHtml');

/** Diálogo editor de campanha. */
export class CampaignEditorPresenter extends CubePresenter<RootPresenter, CampaignEditorScope> {
  /** Campo, e não só das keys: lido das keys em applyParameters, mas o release() precisa dele para tirar o diálogo. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private listScreen: CampaignsPresenter | undefined;
  private pending = 0;
  /** Assinatura do que está em mãos: a campanha (no diário). */
  private readonly loaded = Scope.property<string>(this.scope, '\u0000');
  /** Unidades da sessão, na ordem do seletor (índice 0: todas). */
  private unitIds: number[] = [];
  /** Banner da campanha em mãos: a gravação o devolve como está (o editor não o troca). */
  private readonly bannerId = Scope.property<number | null>(this.scope, null);

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(app, untracked(() => new CampaignEditorScope()));
  }

  override release(): void {
    // sem isso, o diálogo continua desenhado depois de sair do caminho (regra 12); mas só se o slot
    // ainda é dele: de um diálogo a outro, o novo já o ocupa quando este sai (ver modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    this.pending++;
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new CampaignEditorKeys(this.app, intent);
    // em toda chamada: o slot e a lista vêm do nível de cima (regra 1)
    this.dialogSlot = keys.dialogSlot;
    this.listScreen = keys.screen;
    if (initialization) this.bind();

    this.scope.tab = keys.tab;
    this.scope.campaignId = keys.campaign;
    this.dialogSlot(this.scope);

    const signature = String(keys.campaign ?? 'nova');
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
    keys.tab = (EDITOR_TABS as readonly string[]).includes(this.scope.tab) ? (this.scope.tab as EditorTab) : 'conteudo';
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
    scope.onSchedule = this.action(async () => this.save('agendada'));
    scope.onAskDelete = this.action(async () => {
      this.scope.confirmingDelete = true;
    });
    scope.onCancelDelete = this.action(async () => {
      this.scope.confirmingDelete = false;
    });
    scope.onDelete = this.action(this.onDelete);
    scope.onSendTest = this.action(this.onSendTest);
    scope.onClose = this.action(this.onClose);
    // espelhos da digitação: sem guarda e fora do diário (regra 18)
    scope.onSyncSubject = (value) => untracked(() => (scope.subject = value));
    scope.onSyncHtml = (value) => untracked(() => (scope.html = value));
    scope.onSyncSpecies = (index) => untracked(() => (scope.speciesIndex = index));
    scope.onSyncUnit = (index) => untracked(() => (scope.unitIndex = index));
    scope.onSyncSituation = (index) => untracked(() => (scope.situationIndex = index));
    scope.onSyncMarketing = (value) => untracked(() => (scope.marketing = value));
    scope.onSyncTestIds = (ids) => untracked(() => (scope.testIds = [...ids]));
  }

  // :: Carga

  private showNew(): void {
    this.scope.title = t('campaigns.editor.newTitle');
    this.scope.subject = '';
    this.scope.html = newHtml();
    this.scope.status = 'rascunho';
    this.bannerId(null);
    this.scope.bannerUrl = '';
    this.showAudience('marketing=1');
    this.scope.loading = false;
  }

  private async load(id: number): Promise<void> {
    const token = ++this.pending;
    await this.deliver(
      new CampaignGet()
        .id(id)
        .run(apiSession())
        .then(({ campaign }) => campaign),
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
    this.scope.bannerUrl = campaign.bannerId ? new BannerImageGet().id(campaign.bannerId).width(640).url(apiSession()) : '';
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

  /** O filtro escolhido no formulário, no texto da API. */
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

  // :: Ações

  protected async onSelectTab(tab: string): Promise<void> {
    const known = EDITOR_TABS.find((value) => value === tab);
    if (!known || known === this.scope.tab) return;
    this.scope.tab = known;
    this.updateHistory(); // aba é parâmetro: mesmo place, sem flip (regra 7)
  }

  protected async onCalculate(): Promise<void> {
    const id = this.scope.campaignId;
    if (id === undefined) return;
    this.scope.audienceLoading = true;
    try {
      // dentro de uma ação: a resposta escreve direto (a ação tem o turno)
      const { preview } = (await new CampaignAudience().id(id).audienceFilter(this.audienceFilter()).run(apiSession())) as { preview: AudiencePreview };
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
      this.scope.tab = 'conteudo';
      this.updateHistory();
      return;
    }
    this.scope.saving = true;
    try {
      const draft: CampaignDraft = {
        title: subject,
        html: this.scope.html,
        audienceFilter: this.audienceFilter(),
        status,
        // o editor não troca o banner: `null` o apagaria no servidor
        bannerId: this.bannerId(),
      };
      const campaignId = this.scope.campaignId;
      const { campaign: saved } =
        campaignId === undefined
          ? await new CampaignCreate().fields(draft).run(apiSession())
          : await new CampaignUpdate().id(campaignId).fields(draft).run(apiSession());
      const created = this.scope.campaignId === undefined;
      this.loaded(String(saved.id));
      this.scope.campaignId = saved.id;
      this.show(saved);
      this.say(
        status === 'agendada'
          ? t('campaigns.editor.scheduled', { total: I18n.INSTANCE.number(saved.recipientIds.length) })
          : t('campaigns.editor.draftSaved'),
      );
      if (created) this.updateHistory(); // a campanha nova ganhou id: a identidade mudou
      this.listScreen?.refresh(); // quem muda os dados avisa o dono da lista (regra 17)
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
      await new CampaignDelete().id(id).run(apiSession());
    } catch (caught) {
      this.say(caught instanceof Error ? caught.message : String(caught), true);
      return;
    }
    this.listScreen?.refresh();
    await this.onClose();
  }

  protected async onSendTest(): Promise<void> {
    const count = this.scope.testIds.length;
    if (!count) {
      this.say(t('campaigns.editor.pickTest'), true);
      return;
    }
    // simulado: a demonstração não envia e-mails
    this.say(t('campaigns.editor.testSent', { count }));
  }

  /** Volta à lista, como ela está (keys a partir do estado). */
  protected async onClose(): Promise<void> {
    await new CampaignsKeys(this.app).flip();
  }
}
