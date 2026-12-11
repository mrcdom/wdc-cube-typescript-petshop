/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter de `/loja/tutores/lista`: a grade de tutores no servidor. Os filtros, a página e a ordem
 * são do conceito (dono dos parâmetros): a lista muda o estado, devolve-o ao conceito com `moveTo` e
 * chama `updateHistory` — não tem `publishParameters` próprio (padrão do conceito).
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { reuseRows, type Page, type SortTerm } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import type { CustomersPresenter, CustomersWhere } from '../customers.presenter';
import {
  CUSTOMER_PAGE_SIZE,
  CUSTOMER_SORT_CODES,
  CUSTOMER_STATUSES,
  customerRowFields,
  customerSortToApi,
  type CustomerSortCode,
  type CustomerStatus,
} from '../customers-table';
import { CustomerDetailKeys } from '../detail/customer-detail.key';
import { CustomerListKeys } from './customer-list.key';
import { CustomerListScope, CustomerRowScope, type CustomerGridQuery } from './customer-list.scope';
import { CustomerNewKeys } from './new/customer-new.key';
import { CustomerQuery, type CustomerRow } from 'petshop-shared-api';
import { apiSession } from '../../../../../infra/index';

/** Espera da digitação antes de buscar. */
const TYPING_DELAY = 400;

/** Perfis que cadastram tutores. */
const WRITERS = ['manager', 'receptionist'];

/** Assinatura de uma consulta: a mesma assinatura, a mesma lista (regra 17). */
const signatureOf = (where: CustomersWhere) => JSON.stringify([where.search, where.status, where.page, where.sort]);

/** Lista de tutores. */
export class CustomerListPresenter extends CubePresenter<RootPresenter, CustomerListScope> {
  private concept: CustomersPresenter | undefined;
  /** Ficha de pedido: só conta para cima (regra 6). */
  private pending = 0;
  /** A consulta da lista em mãos (ou em curso); `undefined` até a primeira resposta, ou depois de uma falha. */
  private loadedFor: string | undefined;
  /** As linhas cruas da última página (vão como atributo à ficha). */
  private rawRows = new Map<number, CustomerRow>();
  private typingTimer: ReturnType<typeof setTimeout> | undefined;
  private searchNow: () => Promise<void> = async () => {};

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(
      app,
      untracked(() => new CustomerListScope()),
    );
  }

  override release(): void {
    if (this.typingTimer) clearTimeout(this.typingTimer);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new CustomerListKeys(this.app, intent);
    // em toda chamada: quem decide o conceito (e o slot, usado direto das keys) é o nível de cima (regra 1)
    this.concept = keys.concept;

    if (initialization) {
      this.searchNow = this.action(this.onSearch);
      this.scope.onSearch = this.searchNow;
      this.scope.onSyncSearch = (text) => this.onSyncSearch(text);
      this.scope.onStatus = this.action(this.onStatus);
      this.scope.onQuery = this.action(this.onQuery);
      this.scope.onClearFilters = this.action(this.onClearFilters);
      this.scope.onRetry = this.action(this.onRetry);
      this.scope.onNew = this.action(this.onNew);
      this.scope.canCreate = WRITERS.includes(this.app.session?.user.profile ?? '');
    }

    const where: CustomersWhere = { search: keys.search, status: keys.status, page: keys.page, sort: keys.sort };
    this.show(where);
    keys.parentSlot(this.scope);

    // A mesma consulta da lista em mãos: abrir e fechar o diálogo de cadastro passa por aqui, e
    // recarregar faria a lista piscar (regra 17).
    if (signatureOf(where) !== this.loadedFor) {
      this.afterCommit(() => {
        const token = this.begin(where);
        return this.deliver(
          this.query(where),
          (page) => this.apply(token, page),
          (caught) => this.fail(token, caught),
        );
      });
    }
    return true;
  }

  /** Recarrega a página atual (quem mudou os dados avisa; cancelar não avisa). */
  async refresh(): Promise<void> {
    await this.reload(this.where());
  }

  // :: Ações

  protected onSyncSearch(text: string): void {
    // espelho da digitação: imediato, fora do diário (regra 18), sem histórico
    untracked(() => (this.scope.searchText = text));
    if (this.typingTimer) clearTimeout(this.typingTimer);
    // o timer chama uma ação (regra 19): a busca entra na fila como qualquer pedido de fora
    this.typingTimer = setTimeout(() => {
      this.typingTimer = undefined;
      void this.searchNow();
    }, TYPING_DELAY);
  }

  protected async onSearch(): Promise<void> {
    if (this.typingTimer) clearTimeout(this.typingTimer);
    this.typingTimer = undefined;
    const search = this.scope.searchText.trim().slice(0, 80) || undefined;
    if (search === this.scope.search) return;
    await this.moveTo({ ...this.where(), search, page: 1 });
  }

  protected async onStatus(status: CustomerStatus | undefined): Promise<void> {
    if (status === this.scope.status) return;
    await this.moveTo({ ...this.where(), status, page: 1 });
  }

  protected async onQuery(query: CustomerGridQuery): Promise<void> {
    const sort = query.sort.filter((term) => CUSTOMER_SORT_CODES.includes(term.field as CustomerSortCode)).slice(0, 4);
    const sameSort = JSON.stringify(sort) === JSON.stringify(this.scope.sort);
    // ordem nova volta à primeira página
    const page = sameSort ? Math.max(1, Math.trunc(query.page) || 1) : 1;
    await this.moveTo({ ...this.where(), sort, page });
  }

  protected async onClearFilters(): Promise<void> {
    untracked(() => (this.scope.searchText = ''));
    await this.moveTo({ ...this.where(), search: undefined, status: undefined, page: 1 });
  }

  protected async onRetry(): Promise<void> {
    await this.reload(this.where());
  }

  protected async onNew(): Promise<void> {
    await new CustomerNewKeys(this.app).flip();
  }

  // :: Estado

  /** O estado da lista, como o conceito o guarda. */
  private where(): CustomersWhere {
    return { search: this.scope.search, status: this.scope.status, page: this.scope.page, sort: this.scope.sort };
  }

  private show(where: CustomersWhere): void {
    // o que vem do endereço (ou do estado) é parte da viagem: no diário (um flip que falha devolve)
    if (where.search !== this.scope.search || !this.scope.searchText) this.scope.searchText = where.search ?? '';
    this.scope.search = where.search;
    this.scope.status = where.status;
    this.scope.page = where.page;
    if (JSON.stringify(where.sort) !== JSON.stringify(this.scope.sort)) this.scope.sort = where.sort;
  }

  /** Mesmo place: estado + devolução ao conceito + `updateHistory` (regra 7), e a nova página. */
  private async moveTo(where: CustomersWhere): Promise<void> {
    this.show(where);
    this.concept?.moveTo(where);
    this.updateHistory();
    await this.reload(where);
  }

  // :: Carga

  private query(where: CustomersWhere): Promise<Page<CustomerRow>> {
    return new CustomerQuery()
      .search(where.search || undefined)
      .situation(where.status ? CUSTOMER_STATUSES[where.status] : undefined)
      .page(Math.max(0, where.page - 1))
      .size(CUSTOMER_PAGE_SIZE)
      .sort(customerSortToApi(where.sort as SortTerm[]))
      .run(apiSession())
      .then((o) => o.page);
  }

  private begin(where: CustomersWhere): number {
    this.loadedFor = signatureOf(where);
    this.scope.loading = true;
    return ++this.pending;
  }

  /** Carga dentro de uma ação: escreve direto (a ação já tem a vez, regra 19). */
  private async reload(where: CustomersWhere): Promise<void> {
    const token = this.begin(where);
    try {
      this.apply(token, await this.query(where));
    } catch (caught) {
      this.fail(token, caught);
    }
  }

  private apply(token: number, page: Page<CustomerRow>): void {
    if (token !== this.pending) return; // perdeu a corrida: fica quieta
    this.scope.loading = false;
    this.scope.error = undefined;
    this.scope.total = page.total;
    // a API pode corrigir a página (acima da última): a lista segue o que veio
    const served = page.page + 1;
    if (served !== this.scope.page && page.total > 0) {
      this.scope.page = served;
      this.loadedFor = signatureOf(this.where());
      this.concept?.moveTo(this.where());
      this.updateHistory();
    }
    this.rawRows = new Map(page.items.map((row) => [row.id, row]));
    this.scope.rows = reuseRows(
      this.scope.rows,
      page.items,
      (row) => row.id,
      (row, reuse) => this.rowOf(row, reuse),
    );
  }

  private fail(token: number, caught: unknown): void {
    if (token !== this.pending) return;
    this.loadedFor = undefined;
    this.scope.loading = false;
    this.scope.error = t('customers.list.loadFailed', { reason: caught instanceof Error ? caught.message : '' }).trim();
  }

  private rowOf(row: CustomerRow, reuse: CustomerRowScope | undefined): CustomerRowScope {
    const scope = reuse ?? new CustomerRowScope();
    const fields = customerRowFields(row);
    scope.identity = fields.id;
    // todos os campos, sempre (regra 16)
    scope.name = fields.name;
    scope.cpfLabel = fields.cpfLabel;
    scope.phoneLabel = fields.phoneLabel;
    scope.email = fields.email;
    scope.unitName = fields.unitName;
    scope.petCount = fields.petCount;
    scope.situation = fields.situation;
    scope.situationLabel = fields.situationLabel;
    scope.balance = fields.balance;
    scope.balanceLabel = fields.balanceLabel;
    scope.sinceLabel = fields.sinceLabel;
    if (!reuse) {
      const id = fields.id;
      scope.onOpen = this.action(async () => {
        const keys = new CustomerDetailKeys(this.app); // do estado: a lista volta filtrada
        keys.customer = id;
        keys.row = this.rawRows.get(id); // atributo: não vai ao endereço
        await keys.flip();
      });
      scope.update = this.update;
    }
    return scope;
  }
}
