/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/campaigns` (Campanhas): a lista filtrada por situação (no endereço) e a porta para o
 * editor (diálogo filho). Quem grava no editor avisa a lista (`refresh`); abrir e fechar o editor não recarrega.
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

/** Opções do filtro por situação (no idioma atual). */
const statusOptions = () => [
  { id: '', label: t('campaigns.statusFilter.all') },
  ...CAMPAIGN_STATUSES.map((id) => ({ id, label: t(`campaigns.statusFilter.${id}`) })),
];

/** Tela campanhas. */
export class CampaignsPresenter extends CubePresenter<RootPresenter, CampaignsScope> {
  private pending = 0;
  /** Assinatura do que está em mãos (no diário: um flip que falha a devolve). */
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
    keys.screen = this; // o editor (abaixo) avisa a lista depois de gravar

    if (initialization) {
      this.scope.statusOptions = statusOptions();
      this.scope.onFilter = this.action(this.onFilter);
      this.scope.onNew = this.action(this.onNew);
      this.scope.onRetry = this.action(async () => this.reload());
    }
    this.scope.status = keys.status ?? '';
    keys.parentSlot(this.scope);

    // passar pelo caminho (abrir/fechar o editor) não é recarregar (regra 17)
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

  /** Chamado por quem mudou os dados (o editor, depois de gravar ou excluir). */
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
        this.loaded('\u0000'); // a próxima passada tenta de novo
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
