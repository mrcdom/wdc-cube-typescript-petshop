/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/customers/detail` (Ficha do tutor): o cabeçalho do tutor e as abas (filhos
 * dedicados, padrão 9.2: a aba ativa é parâmetro, `cfb`). Oferece um slot de dentro à ficha do pet
 * (`ficha/pet`, montagem do genérico), que se desenha no lugar das abas.
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, Scope, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError } from '../../../../../domain/index';
import { CustomerImageGet } from 'petshop-shared-api';
import type { RootPresenter } from '../../../../root.presenter';
import { customerRowFields } from '../customers-table';
import { CustomerListKeys } from '../list/customer-list.key';
import { CustomerDataTabPresenter } from './customer-data-tab.presenter';
import { CustomerDetailKeys, type CustomerTab } from './customer-detail.key';
import { CustomerDetailScope } from './customer-detail.scope';
import { CustomerHistoryTabPresenter } from './customer-history-tab.presenter';
import { CustomerPetsTabPresenter } from './customer-pets-tab.presenter';
import type { CustomerTabPresenter } from './customer-tab';
import { CustomerDeleteKeys } from './delete/customer-delete.key';
import { CustomerPetKeys } from './pet/customer-pet.key';
import { apiSession } from '../../../../../infra/index';
import { CustomerGet, type CustomerRow } from 'petshop-shared-api';

/** Perfis que excluem tutores. */
const DELETERS = ['manager', 'receptionist'];

/** Tela ficha do tutor. */
export class CustomerDetailPresenter extends CubePresenter<RootPresenter, CustomerDetailScope> {
  private readonly childSlot: ScopeSlot = (scope) => {
    this.scope.child = scope ?? undefined;
  };
  // As abas vivas: todas ficam (voltar a uma aba é instantâneo). Num Scope.property, trocado e nunca
  // mudado no lugar: um flip que falha devolve o mapa (regra 18). As abas são ChildPresenter: saem
  // com a ficha sem laço no release.
  private readonly tabs = Scope.property(this.scope, new Map<CustomerTab, CustomerTabPresenter>());
  /** Ficha de pedido: só conta para cima (regra 6). */
  private pending = 0;
  /** De qual tutor é o cabeçalho em mãos (ou em curso). */
  private loadedFor: number | undefined;
  /** O tutor em mãos (num Scope.property: o flip que falha o devolve, regra 18). */
  private readonly row = Scope.property<CustomerRow | undefined>(this.scope, undefined);

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(
      app,
      untracked(() => new CustomerDetailScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, last: boolean): Promise<boolean> {
    const keys = new CustomerDetailKeys(this.app, intent);
    // em toda chamada: quem decide o slot é o nível de cima (regra 1); numa local, porque o mesmo nome passa
    // adiante, ao nível de baixo (keys.parentSlot = this.childSlot)
    const parentSlot = keys.parentSlot;
    if (initialization) {
      this.scope.onSelectTab = this.action(this.onSelectTab);
      this.scope.onBack = this.action(this.onBack);
      this.scope.onDelete = this.action(this.onDelete);
      this.scope.onRetry = this.action(this.onRetry);
      this.scope.canDelete = DELETERS.includes(this.app.session?.user.profile ?? '');
    }

    const customerId = keys.customer;
    this.scope.customer = customerId;
    if (customerId === undefined) {
      this.scope.error = t('customers.detail.missing');
    } else if (customerId !== this.loadedFor) {
      // outro tutor: o cabeçalho vem da linha clicada, se houver; o resto chega depois. As abas do
      // tutor anterior saem (liberadas quando o flip confirmar) e as do novo nascem vazias.
      const row = keys.row?.id === customerId ? keys.row : undefined;
      this.row(row);
      this.showHeader(row);
      this.scope.error = undefined; // a falha era do tutor anterior
      if (this.loadedFor !== undefined) {
        const old = [...this.tabs().values()];
        this.tabs(new Map());
        this.afterCommit(() => old.forEach((tab) => tab.release()));
      }
      this.afterCommit(() => {
        const token = this.begin(customerId);
        return this.deliver(
          new CustomerGet()
            .id(customerId)
            .run(apiSession())
            .then((o) => o.customer),
          (loaded) => this.apply(token, loaded),
          (caught) => this.fail(token, caught),
        );
      });
    }

    parentSlot(this.scope);
    await this.activate(keys.tab, keys);

    // o slot de dentro é só da ficha do pet; um diálogo da ficha não o usa, e a ficha do pet sai dele
    if (!intent.place.contains(CustomerPetKeys.place)) this.childSlot(undefined);
    if (!last) {
      keys.parentSlot = this.childSlot;
      keys.detail = this;
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new CustomerDetailKeys(this.app, intent);
    keys.customer = this.scope.customer;
    keys.tab = this.scope.tab;
    this.tabs().get(this.scope.tab)?.publishParameters(keys);
  }

  /** O tutor da ficha. */
  get customerId(): number | undefined {
    return this.scope.customer;
  }

  /** O tutor mudou (salvo na aba Dados): o cabeçalho e as abas seguem. Escreve direto (vez de quem chama). */
  showCustomer(row: CustomerRow): void {
    this.row(row);
    this.showHeader(row);
    for (const tab of this.tabs().values()) tab.showCustomer(row);
  }

  /**
   * Um pet do tutor foi salvo (pela ficha do pet, de dentro de uma ação dela): recarrega os pets e a
   * contagem do cabeçalho. Voltar sem salvar não chama (regra 17).
   */
  async petSaved(): Promise<void> {
    const pets = this.tabs().get('pets') as CustomerPetsTabPresenter | undefined;
    await pets?.refresh();
    const id = this.scope.customer;
    if (id !== undefined) this.showCustomer((await new CustomerGet().id(id).run(apiSession())).customer);
  }

  // :: Ações

  protected async onSelectTab(tab: CustomerTab): Promise<void> {
    if (tab === this.scope.tab && !this.scope.child) return;
    // com a ficha do pet aberta, a aba leva de volta à ficha do tutor (outro place)
    if (this.scope.child) {
      const keys = new CustomerDetailKeys(this.app);
      keys.tab = tab;
      await keys.flip();
      return;
    }
    await this.activate(tab, new CustomerDetailKeys(this.app)); // mesmo place: sem flip
    this.updateHistory(); // a identidade mudou (regra 7)
  }

  protected async onBack(): Promise<void> {
    await new CustomerListKeys(this.app).flip();
  }

  protected async onDelete(): Promise<void> {
    await new CustomerDeleteKeys(this.app).flip();
  }

  protected async onRetry(): Promise<void> {
    const id = this.scope.customer;
    if (id === undefined) return;
    const token = this.begin(id);
    try {
      this.apply(token, (await new CustomerGet().id(id).run(apiSession())).customer);
    } catch (caught) {
      this.fail(token, caught);
    }
  }

  // :: Abas

  private async activate(tab: CustomerTab, keys: CustomerDetailKeys): Promise<void> {
    let presenter = this.tabs().get(tab);
    const created = !presenter;
    if (!presenter) {
      presenter = this.createTab(tab);
      const tabs = new Map(this.tabs()); // trocado, nunca mudado no lugar
      tabs.set(tab, presenter);
      this.tabs(tabs);
      const row = this.row();
      if (row) presenter.showCustomer(row);
    }
    this.scope.tab = tab;
    await presenter.applyParameters(keys, created);
    this.scope.tabBody = presenter.scope;
  }

  private createTab(tab: CustomerTab): CustomerTabPresenter {
    switch (tab) {
      case 'pets':
        return new CustomerPetsTabPresenter(this);
      case 'history':
        return new CustomerHistoryTabPresenter(this);
      default:
        return new CustomerDataTabPresenter(this);
    }
  }

  // :: Carga do tutor

  private begin(customerId: number): number {
    this.loadedFor = customerId;
    this.scope.loading = true;
    return ++this.pending;
  }

  private apply(token: number, row: CustomerRow): void {
    if (token !== this.pending) return;
    this.scope.loading = false;
    this.scope.error = undefined;
    this.showCustomer(row);
  }

  private fail(token: number, caught: unknown): void {
    if (token !== this.pending) return;
    this.loadedFor = undefined;
    this.scope.loading = false;
    this.scope.error =
      caught instanceof ApiError && caught.status === 404
        ? t('customers.detail.notFound')
        : t('customers.detail.loadFailed', { reason: caught instanceof Error ? caught.message : '' }).trim();
  }

  private showHeader(row: CustomerRow | undefined): void {
    const s = this.scope;
    const fields = row ? customerRowFields(row) : undefined;
    s.name = fields?.name ?? '';
    s.cpfLabel = fields?.cpfLabel ?? '';
    s.phoneLabel = fields?.phoneLabel ?? '';
    s.email = fields?.email ?? '';
    s.unitName = fields?.unitName ?? '';
    s.sinceLabel = fields?.sinceLabel ?? '';
    s.situation = fields?.situation;
    s.situationLabel = fields?.situationLabel ?? '';
    s.balance = fields?.balance ?? 0;
    s.balanceLabel = fields && fields.balance !== 0 ? fields.balanceLabel : '';
    s.petCount = fields?.petCount ?? 0;
    s.marketing = row?.marketing ?? false;
    s.avatarUrl = row ? new CustomerImageGet().id(row.id).url(apiSession()) : '';
  }
}
