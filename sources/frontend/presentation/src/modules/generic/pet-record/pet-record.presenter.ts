/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter genérico da ficha do pet. Não importa montagem nenhuma: cada montagem estende esta
 * classe e devolve o descritor no getter `mount`. As abas são filhos dedicados (padrão 9.2): a aba
 * ativa é parâmetro da montagem, e todas as abas abertas ficam vivas enquanto o pet é o mesmo.
 */
import { I18n, t } from '../../../i18n/i18n';
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { ApiError, type Vaccine } from '../../../domain/index';
import { ageLabel, SEX_LABELS, SIZE_LABELS, speciesLabel, srdLabel } from '../../concrete/restricted/pets/pet-vocabulary';
import type { RootPresenter } from '../../root.presenter';
import type { PetRecordHost, PetRecordKeys, PetRecordMount, PetRecordTab } from './pet-record.contract';
import { PetRecordScope } from './pet-record.scope';
import type { PetRecordTabPresenter } from './pet-record-tab';
import { PetDataTabPresenter } from './tabs/pet-data-tab.presenter';
import { PetNotesTabPresenter } from './tabs/pet-notes-tab.presenter';
import { PetPedigreeTabPresenter } from './tabs/pet-pedigree-tab.presenter';
import { PetPhotosTabPresenter } from './tabs/pet-photos-tab.presenter';
import { PetSummaryTabPresenter } from './tabs/pet-summary-tab.presenter';
import { PetVaccinesTabPresenter } from './tabs/pet-vaccines-tab.presenter';
import { PetWeightTabPresenter } from './tabs/pet-weight-tab.presenter';
import { apiSession, apiUrl } from '../../../infra/index';
import { PetGet, type PetRow } from 'petshop-shared-api';

/** O que a montagem diz a cada viagem (lido em toda chamada, regra 1). */
interface MountContext {
  /** Tutor fixo do cadastro novo. */
  customerId: number | undefined;
  /** Quem quer saber dos pets salvos. */
  host: PetRecordHost | undefined;
}

/** Ficha do pet, montada em mais de um place. */
export abstract class PetRecordPresenter extends CubePresenter<RootPresenter, PetRecordScope> {
  // Estado que um flip muda fica no diário (regra 18): Scope.property, trocado e nunca mudado no lugar.
  // As abas são ChildPresenter: saem com a ficha sem laço no release.
  private readonly tabs = Scope.property(this.scope, new Map<PetRecordTab, PetRecordTabPresenter>());
  private readonly pet = Scope.property<PetRow | undefined>(this.scope, undefined);
  /** De qual pet é a ficha (`new` no cadastro); `null` antes da primeira viagem. */
  private readonly shownFor = Scope.property<number | 'new' | null>(this.scope, null);
  private readonly context = Scope.property<MountContext>(this.scope, { customerId: undefined, host: undefined });
  /** Request ticket: only counts up (rule 6). */
  private pending = 0;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new PetRecordScope()),
    );
  }

  /** A montagem: um GETTER, nunca campo (um campo da subclasse não existe no construtor da base). */
  protected abstract get mount(): PetRecordMount;

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const mount = this.mount;
    const keys = mount.keys(this.app, intent);
    // em toda chamada: o slot e o contexto vêm do nível de cima (regra 1); o slot numa local, porque a aba ativa
    // recebe as mesmas keys
    const parentSlot = keys.parentSlot;
    this.context({ customerId: mount.customerOf(this.app, intent), host: mount.hostOf(this.app, intent) });
    if (initialization) {
      this.scope.origin = mount.origin;
      this.scope.canOpenCustomer = !!mount.openCustomer;
      this.scope.onSelectTab = this.action(this.onSelectTab);
      this.scope.onBack = this.action(this.onBack);
      this.scope.onOpenCustomer = this.action(this.onOpenCustomer);
      this.scope.onRetry = this.action(this.onRetry);
    }

    const petId = keys.petId;
    if ((petId ?? 'new') !== this.shownFor()) {
      this.resetTabs();
      this.shownFor(petId ?? 'new');
      this.scope.petId = petId;
      const row = petId !== undefined && keys.pet?.id === petId ? keys.pet : undefined;
      this.pet(row);
      this.showHeader(row);
      this.scope.error = undefined;
      if (petId !== undefined) {
        this.afterCommit(() => {
          const token = this.begin();
          return this.deliver(
            new PetGet()
              .id(petId)
              .run(apiSession())
              .then((o) => o.pet),
            (loaded) => this.apply(token, loaded),
            (caught) => this.fail(token, caught),
          );
        });
      } else {
        this.scope.customerId = this.context().customerId;
      }
    }

    parentSlot(this.scope);
    await this.activate(petId === undefined ? 'data' : keys.recordTab, keys);
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = this.mount.keys(this.app, intent);
    keys.petId = this.scope.petId;
    keys.recordTab = this.scope.isNew ? 'summary' : this.scope.recordTab;
    this.tabs().get(this.scope.recordTab)?.publishParameters(keys);
  }

  // :: O que as abas pedem à ficha (de dentro das ações delas: escrevem direto, regra 19)

  /** O tutor fixo do cadastro novo (a ficha do tutor), se houver. */
  get fixedCustomerId(): number | undefined {
    return this.context().customerId;
  }

  /** O pet em mãos. */
  get currentPet(): PetRow | undefined {
    return this.pet();
  }

  /** Um pet novo foi cadastrado: a ficha passa a ser dele, na aba de fotos (o passo seguinte). */
  async petCreated(row: PetRow): Promise<void> {
    this.shownFor(row.id);
    this.scope.petId = row.id;
    this.showPet(row);
    await this.context().host?.petSaved(row);
    await this.activate('photos', this.stateKeys());
    this.updateHistory(); // a identidade mudou: o pet entrou no endereço (regra 7)
  }

  /** O pet foi alterado (dados, peso, fotos): o cabeçalho e as abas seguem, e o dono é avisado. */
  async petChanged(row: PetRow): Promise<void> {
    this.showPet(row);
    await this.context().host?.petSaved(row);
  }

  /** A carteira de vacinas foi salva: o resumo (próxima dose, aviso de vencida) segue. */
  vaccinesSaved(petId: number, list: Vaccine[]): void {
    const summary = this.tabs().get('summary');
    if (summary instanceof PetSummaryTabPresenter) summary.vaccinesChanged(petId, list);
  }

  /** Abre outro pet na mesma ficha (genealogia): mesmo place, outro estado (sem flip, regra 7). */
  async openPet(petId: number): Promise<void> {
    if (petId === this.scope.petId) return;
    this.resetTabs();
    this.shownFor(petId);
    this.scope.petId = petId;
    this.pet(undefined);
    this.showHeader(undefined);
    await this.activate('summary', this.stateKeys());
    this.updateHistory();
    await this.reload();
  }

  // :: Actions

  protected async onSelectTab(tab: PetRecordTab): Promise<void> {
    if (this.scope.isNew || tab === this.scope.recordTab) return;
    await this.activate(tab, this.stateKeys()); // mesmo place: sem flip
    this.updateHistory(); // a identidade mudou (regra 7)
  }

  protected async onBack(): Promise<void> {
    await this.mount.back(this.app);
  }

  protected async onOpenCustomer(): Promise<void> {
    const customerId = this.scope.customerId;
    if (customerId !== undefined && this.mount.openCustomer) await this.mount.openCustomer(this.app, customerId);
  }

  protected async onRetry(): Promise<void> {
    await this.reload();
  }

  // :: Abas

  /** As keys da montagem, a partir do estado (para delegar às abas fora de um flip). */
  private stateKeys(): PetRecordKeys {
    return this.mount.keys(this.app, this.app.newFlipIntent(this.app.lastPlace));
  }

  private resetTabs(): void {
    const old = [...this.tabs().values()];
    if (!old.length) return;
    this.tabs(new Map());
    this.afterCommit(() => old.forEach((tab) => tab.release()));
  }

  private async activate(tab: PetRecordTab, keys: PetRecordKeys): Promise<void> {
    let presenter = this.tabs().get(tab);
    const created = !presenter;
    if (!presenter) {
      presenter = this.createTab(tab);
      const tabs = new Map(this.tabs());
      tabs.set(tab, presenter);
      this.tabs(tabs);
      const row = this.pet();
      if (row) presenter.showPet(row);
    }
    this.scope.recordTab = tab;
    await presenter.applyParameters(keys, created);
    this.scope.tabBody = presenter.scope;
  }

  private createTab(tab: PetRecordTab): PetRecordTabPresenter {
    switch (tab) {
      case 'data':
        return new PetDataTabPresenter(this);
      case 'vaccines':
        return new PetVaccinesTabPresenter(this);
      case 'medical_notes':
        return new PetNotesTabPresenter(this);
      case 'weight':
        return new PetWeightTabPresenter(this);
      case 'pedigree':
        return new PetPedigreeTabPresenter(this);
      case 'photos':
        return new PetPhotosTabPresenter(this);
      default:
        return new PetSummaryTabPresenter(this);
    }
  }

  // :: Carga do pet

  private begin(): number {
    this.scope.loading = true;
    return ++this.pending;
  }

  private async reload(): Promise<void> {
    const petId = this.scope.petId;
    if (petId === undefined) return;
    const token = this.begin();
    try {
      this.apply(token, (await new PetGet().id(petId).run(apiSession())).pet);
    } catch (caught) {
      this.fail(token, caught);
    }
  }

  private apply(token: number, row: PetRow): void {
    if (token !== this.pending || row.id !== this.scope.petId) return;
    this.scope.loading = false;
    this.scope.error = undefined;
    this.showPet(row);
  }

  private fail(token: number, caught: unknown): void {
    if (token !== this.pending) return;
    this.scope.loading = false;
    this.scope.error =
      caught instanceof ApiError && caught.status === 404
        ? t('pets.record.notFound')
        : t('pets.record.loadFailed', { reason: caught instanceof Error ? caught.message : '' }).trim();
  }

  private showPet(row: PetRow): void {
    this.pet(row);
    this.showHeader(row);
    for (const tab of this.tabs().values()) tab.showPet(row);
  }

  private showHeader(row: PetRow | undefined): void {
    const s = this.scope;
    s.name = row?.name ?? '';
    s.kindLabel = row ? [row.speciesName || speciesLabel(row.speciesId), row.breedName || srdLabel()].join(' · ') : '';
    s.detailLabel = row
      ? [
          SEX_LABELS[row.sex],
          ageLabel(row.birth),
          t('pets.record.size', { size: SIZE_LABELS[row.size].toLocaleLowerCase(I18n.INSTANCE.locale) }),
          row.neutered ? t('pets.record.neutered') : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : '';
    s.photoUrl = row ? apiUrl(row.photoUrl) : '';
    s.customerId = row?.customerId ?? (s.isNew ? this.context().customerId : undefined);
    s.customerName = row?.customerName ?? '';
  }
}
