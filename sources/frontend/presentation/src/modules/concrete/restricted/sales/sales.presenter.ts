/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter de `/loja/vendas` (Vendas): lista do servidor com filtros, ordem e página no endereço,
 * detalhe em diálogo e exportação CSV (conteúdo montado aqui; salvar é da plataforma, regra 14).
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { PeriodPickerPresenter } from '../../../../components/period-picker/period-picker.presenter';
import { PAYMENT_METHODS, readChoice, type SortTerm } from '../../../../domain/index';
import { I18n, t } from '../../../../i18n/i18n';
import { SaleExport, SaleQuery, UserQuery, type SalePeriod as ApiSalePeriod } from 'petshop-shared-api';
import { apiSession, Clock, FileSaver } from '../../../../infra/index';
import type { RootPresenter } from '../../../root.presenter';
import type { RestrictedPresenter } from '../restricted.presenter';
import { SaleDetailKeys } from './detail/sale-detail.key';
import { apiFailureMessage } from './sale-tasks';
import { SalesKeys } from './sales.key';
import { DEFAULT_SALES_SORT, saleLineOf, SALES_PAGE_SIZE, SALES_SORTABLE, salesCsv } from './sales-table';
import { SalesScope, type SalesGridRequest } from './sales.scope';
import type { SalesPage, SalesQuery, Seller } from './sales.types';
import type { SalePeriod } from './sales.vocab';

/** Perfis que aparecem como vendedor. */
const SELLER_PROFILES = ['gerente', 'recepcao', 'caixa'];

/** Tela de vendas. */
export class SalesPresenter extends CubePresenter<RootPresenter, SalesScope> {
  private shell?: RestrictedPresenter;
  /** Ficha de pedido: só conta para cima e nunca volta (regra 18). */
  private pending = 0;
  /** A consulta da lista em mãos (no diário: um flip que falha a devolve). */
  private readonly loadedFor = Scope.property(this.scope, '');
  /** Usuários (carregados uma vez); os vendedores saem deles por unidade. */
  private users: Seller[] | undefined;
  private picker!: PeriodPickerPresenter;
  /** A unidade dos vendedores à mostra (no diário: a troca de unidade os refaz). */
  private readonly sellersUnit = Scope.property(this.scope, 0);
  /** O dia de hoje: os períodos contam a partir dele (no diário). */
  private readonly day = Scope.property(this.scope, '');
  /** Cancela a assinatura da virada do dia. */
  private stopWatchingDay = () => {};

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(
      app,
      untracked(() => new SalesScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new SalesKeys(this.app, intent);
    // em toda chamada: quem decide a casca (e o slot, usado direto das keys) é o nível de cima (regra 1)
    this.shell = keys.owner;
    if (!(await keys.owner?.allowEntry('vendas', intent))) return false;
    if (initialization) {
      // componente na forma mínima: o período é estado desta tela; o scope vai uma vez só
      this.picker = new PeriodPickerPresenter(this, (period) => this.onPeriod(period));
      this.picker.scope.caption = t('sales.period');
      this.scope.periodPicker = this.picker.scope;
      this.scope.onSelectSeller = this.action(this.onSelectSeller);
      this.scope.onSelectMethod = this.action(this.onSelectMethod);
      this.scope.onGridRequest = this.action(this.onGridRequest);
      this.scope.onSelectPage = this.action(this.onSelectPage);
      this.scope.onOpenSale = this.action(this.onOpenSale);
      this.scope.onExportCsv = this.action(this.onExportCsv);
      this.scope.onRetry = this.action(this.onRetry);
      // a assinatura não volta num flip que falha: espera o commit (regra 18)
      this.afterCommit(() => (this.stopWatchingDay = this.app.watchDay(this.action(this.onNewDay))));
    }
    keys.salesScreen = this;
    this.day(Clock.INSTANCE.today()); // relido a cada passada: depois da meia-noite, a próxima viagem recarrega
    keys.parentSlot(this.scope);

    this.scope.period = keys.period;
    this.picker.show(keys.period);
    this.scope.seller = keys.seller;
    this.scope.method = keys.method;
    this.scope.page = keys.page;
    this.scope.sort = keys.sort;
    // a casca trocou a unidade: os vendedores são outros, e o filtro de um da unidade antiga sai
    // (antes de comparar a consulta, que muda com ele)
    if (this.users && this.sellersUnit() !== this.unitId()) this.showSellers();
    // a mesma consulta (voltando do detalhe): nada a buscar (regra 17)
    if (this.loadedFor() !== this.signature()) this.afterCommit(() => this.startLoad());
    else if (this.scope.loading) this.afterCommit(() => this.dropLoad()); // Voltar no meio de outra carga
    if (!this.users) this.afterCommit(() => this.startSellers());
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new SalesKeys(this.app, intent);
    keys.period = this.scope.period;
    keys.seller = this.scope.seller;
    keys.method = this.scope.method;
    keys.page = this.scope.page;
    keys.sort = this.scope.sort;
  }

  override release(): void {
    this.stopWatchingDay();
    super.release();
  }

  /** Quem mudou uma venda (o detalhe, ao cancelar) avisa: a página é buscada de novo. */
  async refresh(): Promise<void> {
    await this.reload();
  }

  // :: Ações

  protected async onPeriod(period: SalePeriod): Promise<void> {
    if (period === this.scope.period) return;
    this.scope.period = period;
    this.picker.show(period);
    await this.restart();
  }

  /** O dia virou com a lista aberta: os períodos ("hoje", "últimos 7 dias"...) são de outro dia. */
  protected async onNewDay(today: string): Promise<void> {
    if (this.app.lastPlace !== SalesKeys.place) return; // o detalhe por cima: a volta relê o relógio
    this.day(today);
    if (this.loadedFor() !== this.signature()) await this.reload();
  }

  protected async onSelectSeller(index: number): Promise<void> {
    const seller = index > 0 ? this.scope.sellers[index - 1]?.id : undefined;
    if (seller === this.scope.seller) return;
    this.scope.seller = seller;
    await this.restart();
  }

  protected async onSelectMethod(index: number): Promise<void> {
    const method = index > 0 ? readChoice(PAYMENT_METHODS[index - 1], PAYMENT_METHODS) : undefined;
    if (method === this.scope.method) return;
    this.scope.method = method;
    await this.restart();
  }

  protected async onGridRequest(request: SalesGridRequest): Promise<void> {
    const sort = this.normalizeSort(request.sort);
    const sortChanged = JSON.stringify(sort) !== JSON.stringify(this.scope.sort);
    const page = sortChanged ? 1 : Math.min(Math.max(1, Math.trunc(request.page) || 1), this.scope.pageCount);
    if (!sortChanged && page === this.scope.page) return;
    this.scope.sort = sort;
    this.scope.page = page;
    await this.reload();
    this.updateHistory();
  }

  protected async onSelectPage(page: number): Promise<void> {
    const wanted = Math.min(Math.max(1, Math.trunc(page) || 1), this.scope.pageCount);
    if (wanted === this.scope.page) return;
    this.scope.page = wanted;
    await this.reload();
    this.updateHistory();
  }

  protected async onOpenSale(id: number): Promise<void> {
    const keys = new SaleDetailKeys(this.app);
    keys.sale = id;
    await keys.flip();
  }

  /** Monta o CSV de todas as vendas da consulta e o entrega ao serviço de salvar. */
  protected async onExportCsv(): Promise<void> {
    this.scope.exporting = true;
    this.scope.exportNote = '';
    try {
      const query = this.query();
      const { rows: result } = await this.filtered(new SaleExport(), query).run(apiSession());
      const csv = salesCsv(result.items);
      FileSaver.INSTANCE.save(t('sales.csvFile', { period: query.period }), new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      this.scope.exportNote =
        result.total > result.items.length
          ? t('sales.exportPartial', { count: I18n.INSTANCE.number(result.items.length), total: I18n.INSTANCE.number(result.total) })
          : t('sales.exportDone', { count: I18n.INSTANCE.number(result.items.length) });
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      this.scope.exportNote = t('sales.exportFailed', { message });
    } finally {
      this.scope.exporting = false;
    }
  }

  protected async onRetry(): Promise<void> {
    await this.reload();
  }

  // :: Carga

  /** Filtro novo: volta à primeira página, busca e atualiza o endereço (mesmo place, regra 7). */
  private async restart(): Promise<void> {
    this.scope.page = 1;
    await this.reload();
    this.updateHistory();
  }

  /** A ordem pedida pela grade, só com colunas ordenáveis; a padrão vira vazia (fora do endereço). */
  private normalizeSort(sort: readonly SortTerm[]): SortTerm[] {
    const allowed: readonly string[] = SALES_SORTABLE;
    const terms = sort.filter((term) => allowed.includes(term.field)).slice(0, 2);
    return JSON.stringify(terms) === JSON.stringify(DEFAULT_SALES_SORT) ? [] : terms;
  }

  private unitId(): number {
    return this.shell?.unitId ?? 0;
  }

  private query(): SalesQuery {
    const { period, seller, method, page, sort } = this.scope;
    return { unitId: this.unitId(), period, sellerId: seller, method, page: page - 1, size: SALES_PAGE_SIZE, sort };
  }

  /** Uma página da lista. */
  private async fetchPage(): Promise<SalesPage> {
    const query = this.query();
    return (await this.filtered(new SaleQuery(), query).page(query.page, query.size).run(apiSession())).page;
  }

  /** Os filtros e a ordem da consulta numa ação de lista (a página e a exportação). */
  private filtered<A extends SaleQuery | SaleExport>(action: A, query: SalesQuery): A {
    action
      .unit(query.unitId)
      .period(query.period as ApiSalePeriod)
      .seller(query.sellerId)
      .method(query.method)
      .sort(query.sort);
    return action;
  }

  /** O que identifica a lista em mãos (unidade e consulta). */
  private signature(): string {
    const { period, seller, method, page, sort } = this.scope;
    return JSON.stringify([this.unitId(), period, seller, method, page, sort, this.day()]);
  }

  /** Carga depois do flip: a resposta entra na vez dela (regra 19). */
  private startLoad(): void {
    const token = ++this.pending;
    const signature = this.signature();
    this.scope.loading = true;
    this.scope.error = undefined;
    void this.deliver(
      this.fetchPage(),
      (page) => this.show(page, token, signature),
      (caught) => this.fail(caught, token),
    );
  }

  /** Carga dentro de uma ação: a ação já tem a vez. */
  private async reload(): Promise<void> {
    const token = ++this.pending;
    const signature = this.signature();
    this.scope.loading = true;
    this.scope.error = undefined;
    try {
      this.show(await this.fetchPage(), token, signature);
    } catch (caught) {
      this.fail(caught, token);
    }
  }

  private show(page: SalesPage, token: number, signature: string): void {
    if (token !== this.pending) return; // perdeu a corrida: fica quieta (regra 6)
    this.scope.rows = page.items.map(saleLineOf);
    this.scope.total = page.total;
    this.scope.sum = page.sum;
    this.scope.loading = false;
    // a página pedida passava da última: a API devolveu a última, e o endereço acompanha
    const shown = page.page + 1;
    if (shown !== this.scope.page) {
      this.scope.page = shown;
      this.loadedFor(this.signature());
      this.updateHistory();
    } else {
      this.loadedFor(signature);
    }
  }

  private fail(caught: unknown, token: number): void {
    if (token !== this.pending) return;
    this.scope.loading = false;
    const message = apiFailureMessage(caught);
    if (message === undefined) throw caught;
    this.loadedFor('');
    this.scope.error = message;
  }

  /** Vendedores: uma vez, depois do flip. */
  private startSellers(): void {
    void this.deliver(
      new UserQuery().run(apiSession()).then(({ users }): Seller[] => users),
      (users) => {
        this.users = users;
        // o vendedor do endereço não é da unidade (link antigo ou editado): a combo mostraria "Todos"
        // com a lista filtrada por ele; o filtro sai, e a lista e o endereço acompanham
        if (this.showSellers()) {
          this.startLoad();
          this.updateHistory();
        }
      },
      (caught) => {
        // sem a lista, o filtro mostra só "Todos"; a falha não impede a tela
        if (apiFailureMessage(caught) === undefined) throw caught;
      },
    );
  }

  /** Os vendedores da unidade; devolve `true` se o vendedor do filtro não está entre eles e saiu. */
  private showSellers(): boolean {
    const unitId = this.unitId();
    this.sellersUnit(unitId);
    const sellers = (this.users ?? [])
      .filter((user) => SELLER_PROFILES.includes(user.profile) && user.unitIds.includes(unitId))
      .map((user) => ({ id: user.id, label: user.name }))
      .sort((a, b) => I18n.INSTANCE.compare(a.label, b.label));
    this.scope.sellers = sellers;
    const seller = this.scope.seller;
    if (seller === undefined || sellers.some((option) => option.id === seller)) return false;
    this.scope.seller = undefined;
    this.scope.page = 1;
    return true;
  }

  /** Descarta a carga em voo (ela era de outro endereço). */
  private dropLoad(): void {
    ++this.pending;
    this.scope.loading = false;
  }
}
