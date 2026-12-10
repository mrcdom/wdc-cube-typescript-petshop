/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter de `/loja/pdv` (PDV). O carrinho é uma venda em rascunho no servidor, criada com o
 * primeiro item; o endereço leva só o número dela (`pva`), e um F5 reabre o carrinho como estava.
 * Cada mudança manda a lista inteira de itens (o preço vem do catálogo, no servidor).
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { ProductQuery, SaleCreate, SaleGet, SaleUpdate, ServiceQuery, type Page } from 'petshop-shared-api';
import { SIZES, type Service } from '../../../../domain/index';
import { apiSession } from '../../../../infra/index';
import { CustomerPickerPresenter } from '../../../../components/index';
import { t } from '../../../../i18n/i18n';
import type { RootPresenter } from '../../../root.presenter';
import type { RestrictedPresenter } from '../restricted.presenter';
import { saleItemLineOf, type SaleItemLine } from '../sales/sale-lines';
import { apiFailureMessage } from '../sales/sale-tasks';
import type { SaleDetail, SaleItemInput } from '../sales/sales.types';
import { SALE_STATUS_LABELS } from '../sales/sales.vocab';
import { PosPaymentKeys } from './payment/pos-payment.key';
import { PosKeys } from './pos.key';
import { isCounterService, plain, productHitOf, type PosProductHit, serviceHitOf, shortcutsOf, type SearchHit } from './pos-lines';
import { PosScope } from './pos.scope';

/** Itens da busca por página. */
export const POS_SEARCH_SIZE = 25;

/** Produtos ativos que casam com o texto (nome, SKU, EAN, categoria), com o estoque da unidade (`ProductQuery`). */
function searchProducts(unitId: number, text: string): Promise<Page<PosProductHit>> {
  return new ProductQuery()
    .unit(unitId)
    .search(text)
    .active(true)
    .size(POS_SEARCH_SIZE)
    .run(apiSession())
    .then((o) => o.page);
}

/** Texto mínimo para buscar. */
const MIN_SEARCH = 2;

/** Tela do PDV. */
export class PosPresenter extends CubePresenter<RootPresenter, PosScope> {
  private shell?: RestrictedPresenter;
  private customerPicker?: CustomerPickerPresenter;
  /** Fichas de pedido (só contam para cima, regra 18). */
  private pendingSale = 0;
  private pendingSearch = 0;
  /** O texto (aparado) a que {@link PosScope.results} responde: o Enter confere antes de pôr o primeiro. */
  private resultsFor = '';
  /** A venda cujo carrinho está em mãos (no diário: um flip que falha a devolve). */
  private readonly loadedSale = Scope.property(this.scope, 0);
  /** O catálogo de serviços (carregado uma vez). */
  private services: Service[] = [];

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(
      app,
      untracked(() => new PosScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new PosKeys(this.app, intent);
    // em toda chamada: quem decide a casca (e o slot, usado direto das keys) é o nível de cima (regra 1)
    this.shell = keys.owner;
    if (!(await keys.owner?.allowEntry('pdv', intent))) return false;
    if (initialization) {
      this.scope.onSyncSearch = (text) => untracked(() => (this.scope.search = text));
      this.scope.onSearch = this.action(this.onSearch);
      this.scope.onAddHit = this.action(this.onAddHit);
      this.scope.onAddFirst = this.action(this.onAddFirst);
      this.scope.onAddShortcut = this.action(this.onAddShortcut);
      this.scope.onSelectSize = this.action(this.onSelectSize);
      this.scope.onEditLine = this.action(this.onEditLine);
      this.scope.onRemoveLine = this.action(this.onRemoveLine);
      this.scope.onClearCustomer = this.action(this.onClearCustomer);
      this.scope.onDiscard = this.action(this.onDiscard);
      this.scope.onCheckout = this.action(this.onCheckout);
      this.scope.onRetry = this.action(this.onRetry);
      // componente na forma mínima: o cliente é estado desta tela; o scope vai uma vez só
      this.customerPicker = new CustomerPickerPresenter(this, {
        onChange: (id) => this.onPickCustomer(id),
        onClear: () => this.onClearCustomer(),
      });
      this.scope.customerPicker = this.customerPicker.scope;
      this.afterCommit(() => this.startServices());
    }
    keys.posScreen = this;
    keys.parentSlot(this.scope);

    this.scope.sale = keys.sale;
    if (keys.sale === undefined) {
      // sem venda no endereço: carrinho vazio (nada no servidor ainda)
      if (this.loadedSale() !== 0) this.showEmpty();
    }
    if (keys.sale !== undefined && keys.sale !== this.loadedSale()) {
      this.afterCommit(() => this.startLoad());
    } else if (this.scope.loading) {
      // Voltar no meio da carga de outro carrinho: a resposta dele não vale para este endereço
      this.afterCommit(() => this.dropLoad());
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new PosKeys(this.app, intent);
    keys.sale = this.scope.sale;
  }

  /** O pagamento avisa que a venda foi paga: o PDV volta a um carrinho vazio. */
  paid(saleId: number): void {
    if (this.scope.sale !== saleId && this.scope.sale !== undefined) return;
    // F5 no pagamento: a carga do carrinho desta venda, em voo ou já chegada, avisaria "já está paga"
    ++this.pendingSale;
    this.scope.loading = false;
    this.scope.sale = undefined;
    this.showEmpty();
  }

  // :: Busca

  /**
   * Busca sem segurar a vez: a resposta chega por `deliver` (regra 19), e o caixa pode continuar
   * mexendo no carrinho enquanto ela não vem. A ficha descarta a resposta de uma digitação velha.
   */
  protected async onSearch(text: string): Promise<void> {
    const token = ++this.pendingSearch;
    const query = text.trim();
    if (query.length < MIN_SEARCH) {
      this.showResults(query, []);
      return;
    }
    this.scope.searching = true;
    void this.deliver(
      searchProducts(this.unitId(), query),
      (page) => {
        if (token !== this.pendingSearch) return; // digitação mais nova venceu (regra 6)
        this.showResults(query, page.items);
      },
      (caught) => {
        if (token === this.pendingSearch) this.failSearch(caught);
      },
    );
  }

  protected async onAddHit(key: string): Promise<void> {
    const hit = this.scope.results.find((candidate) => candidate.key === key);
    if (hit) await this.add(hit);
  }

  /**
   * Enter na busca. O leitor de código de barras digita e tecla Enter antes da pausa que dispara a
   * busca: sem conferir, entrava no carrinho o primeiro item da busca ANTERIOR. Se o resultado não é
   * do texto digitado, busca agora (dentro da ação, que já tem a vez) e então põe o primeiro.
   */
  protected async onAddFirst(): Promise<void> {
    const query = this.scope.search.trim();
    if (query !== this.resultsFor) {
      const token = ++this.pendingSearch; // a busca da pausa, se ainda vier, fica quieta
      if (query.length < MIN_SEARCH) {
        this.showResults(query, []);
        return;
      }
      this.scope.searching = true;
      try {
        const page = await searchProducts(this.unitId(), query);
        if (token !== this.pendingSearch) return;
        this.showResults(query, page.items);
      } catch (caught) {
        if (token === this.pendingSearch) this.failSearch(caught);
        return;
      }
    }
    const hit = this.scope.results.find((candidate) => candidate.available);
    if (hit) await this.add(hit);
  }

  protected async onAddShortcut(serviceId: number): Promise<void> {
    const service = this.services.find((candidate) => candidate.id === serviceId);
    if (service) await this.add(serviceHitOf(service, this.scope.size));
  }

  protected async onSelectSize(index: number): Promise<void> {
    const size = SIZES[index];
    if (!size || size === this.scope.size) return;
    this.scope.size = size;
    this.scope.shortcuts = shortcutsOf(this.services, size);
    this.scope.results = this.scope.results.map((hit) => {
      const service = hit.kind === 'servico' ? this.services.find((candidate) => candidate.id === hit.refId) : undefined;
      return service ? serviceHitOf(service, size) : hit;
    });
  }

  // :: Carrinho

  protected async onEditLine(key: string, quantity: number, discountReais: number): Promise<void> {
    const line = this.scope.lines.find((candidate) => candidate.key === key);
    if (!line) return;
    const qty = Math.min(Math.max(1, Math.trunc(quantity) || 1), 999);
    const discount = Math.max(0, Math.round((Number(discountReais) || 0) * 100));
    if (discount > line.price * qty) {
      this.scope.notice = t('pos.discountTooBig', { name: line.name });
      // devolve à grade o que vale: só a linha editada é trocada (a view a redesenha com o valor aceito)
      this.scope.lines = this.scope.lines.map((candidate) => (candidate === line ? { ...line } : candidate));
      return;
    }
    await this.save(this.items().map((item, index) => (String(index) === key ? { ...item, quantity: qty, discount } : item)));
  }

  protected async onRemoveLine(key: string): Promise<void> {
    await this.save(this.items().filter((_, index) => String(index) !== key));
  }

  protected async onPickCustomer(customerId: number): Promise<void> {
    if (customerId === this.scope.customerId) return;
    this.customerPicker?.show(customerId);
    this.scope.customerId = customerId;
    const sale = this.scope.sale;
    if (sale === undefined) {
      // vai com o rascunho, no primeiro item; até lá, o cabeçalho mostra o texto da escolha (sem ele,
      // dizia "Sem cliente identificado" com o cliente escolhido na combo)
      this.scope.customerName = this.customerPicker?.scope.selectedLabel ?? '';
      return;
    }
    await this.change(() => this.sendChange(new SaleUpdate().id(sale).customer(customerId)));
  }

  protected async onClearCustomer(): Promise<void> {
    this.customerPicker?.show(undefined);
    this.scope.customerId = undefined;
    this.scope.customerName = '';
    const sale = this.scope.sale;
    if (sale !== undefined) await this.change(() => this.sendChange(new SaleUpdate().id(sale).customer(null)));
  }

  protected async onDiscard(): Promise<void> {
    const sale = this.scope.sale;
    if (sale !== undefined) {
      this.scope.busy = true;
      try {
        await new SaleUpdate().id(sale).cancel().run(apiSession());
      } catch (caught) {
        const message = apiFailureMessage(caught);
        if (message === undefined) throw caught;
        this.scope.notice = t('pos.discardFailed', { message });
        return;
      } finally {
        this.scope.busy = false;
      }
    }
    this.scope.sale = undefined;
    this.showEmpty();
    this.updateHistory(); // mesmo place: estado + updateHistory (regra 7)
  }

  protected async onCheckout(): Promise<void> {
    if (!this.scope.canCheckout) return;
    await new PosPaymentKeys(this.app).flip();
  }

  protected async onRetry(): Promise<void> {
    const sale = this.scope.sale;
    if (sale === undefined) return;
    const token = ++this.pendingSale;
    this.scope.loading = true;
    this.scope.error = undefined;
    try {
      const { sale: detail } = await new SaleGet().id(sale).run(apiSession());
      if (token === this.pendingSale) this.showLoaded(detail);
    } catch (caught) {
      if (token === this.pendingSale) this.failLoad(caught);
    }
  }

  // :: Partes

  private unitId(): number {
    return this.shell?.unitId ?? 0;
  }

  /** Os itens do carrinho, como a API os recebe. */
  private items(): SaleItemInput[] {
    return this.scope.lines.map((line) => ({ kind: line.kind, refId: line.refId, quantity: line.quantity, discount: line.discount }));
  }

  /** Põe um item: um produto que já está no carrinho soma 1; o serviço também, se no mesmo preço. */
  private async add(hit: SearchHit): Promise<void> {
    if (!hit.available) {
      this.scope.notice = t('pos.outOfStock', { name: hit.name });
      return;
    }
    const items = this.items();
    const index = this.scope.lines.findIndex(
      (line) => line.kind === hit.kind && line.refId === hit.refId && (hit.kind === 'produto' || line.price === hit.price),
    );
    if (index >= 0) items[index] = { ...items[index]!, quantity: items[index]!.quantity + 1 };
    else items.push({ kind: hit.kind, refId: hit.refId, quantity: 1, discount: 0, ...(hit.kind === 'servico' && { size: this.scope.size }) });
    await this.save(items);
  }

  /** Grava a lista de itens; sem rascunho ainda, cria (e o número entra no endereço). */
  private async save(items: SaleItemInput[]): Promise<void> {
    await this.change(async () => {
      let sale = this.scope.sale;
      if (sale === undefined) {
        const { sale: draft } = await new SaleCreate()
          .unit(this.unitId())
          .customer(this.scope.customerId ?? null)
          .run(apiSession());
        sale = draft.id;
        this.scope.sale = sale;
        this.loadedSale(sale);
        this.updateHistory(); // o carrinho agora tem identidade: F5 volta a ele
      }
      return this.sendChange(new SaleUpdate().id(sale).items(items));
    });
  }

  /** Envia uma mudança do rascunho e devolve a venda como ficou. */
  private async sendChange(action: SaleUpdate): Promise<SaleDetail> {
    return (await action.run(apiSession())).sale;
  }

  /** Uma mudança no rascunho: mostra o que o servidor devolveu, ou o aviso da falha. */
  private async change(request: () => Promise<SaleDetail>): Promise<void> {
    this.scope.busy = true;
    this.scope.notice = '';
    try {
      this.showLoaded(await request());
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      this.scope.notice = message;
    } finally {
      this.scope.busy = false;
    }
  }

  private startLoad(): void {
    const sale = this.scope.sale;
    if (sale === undefined) return;
    const token = ++this.pendingSale;
    this.scope.loading = true;
    this.scope.error = undefined;
    void this.deliver(
      new SaleGet()
        .id(sale)
        .run(apiSession())
        .then(({ sale: detail }) => detail),
      (detail) => {
        if (token === this.pendingSale) this.showLoaded(detail);
      },
      (caught) => {
        if (token === this.pendingSale) this.failLoad(caught);
      },
    );
  }

  private showLoaded(detail: SaleDetail): void {
    this.scope.loading = false;
    if (detail.status !== 'rascunho') {
      // link antigo ou outra aba: a venda já saiu do PDV; o endereço perde o número
      this.scope.notice = t('pos.alreadyClosed', { id: String(detail.id), status: SALE_STATUS_LABELS[detail.status].toLowerCase() });
      this.scope.sale = undefined;
      this.showEmpty(true);
      return;
    }
    this.scope.lines = reuseLines(this.scope.lines, detail.items.map(saleItemLineOf));
    this.scope.total = detail.total;
    this.scope.customerId = detail.customerId ?? undefined;
    this.scope.customerName = detail.customerName;
    // o texto da combo: o da escolha, se é o mesmo cliente; senão (F5), o nome que veio (sem ele, a
    // combo ficava vazia com o cliente na venda)
    const picker = this.customerPicker?.scope;
    const id = detail.customerId ?? undefined;
    const sameChoice = picker !== undefined && picker.selectedId === id && picker.selectedLabel !== '';
    this.customerPicker?.show(id, sameChoice ? undefined : detail.customerName);
    this.loadedSale(detail.id);
  }

  /** Descarta a carga do carrinho em voo (ela era de outro endereço). */
  private dropLoad(): void {
    ++this.pendingSale;
    this.scope.loading = false;
  }

  /** O resultado da busca de `query`: produtos (código de barras exato primeiro) e serviços de balcão. */
  private showResults(query: string, items: readonly PosProductHit[]): void {
    this.resultsFor = query;
    this.scope.searching = false;
    if (query.length < MIN_SEARCH) {
      this.scope.results = [];
      return;
    }
    const wanted = plain(query);
    const services = this.services
      .filter((service) => isCounterService(service) && plain(service.name).includes(wanted))
      .map((service) => serviceHitOf(service, this.scope.size));
    const products = [...items].sort((a, b) => Number(b.ean === query) - Number(a.ean === query)).map(productHitOf);
    this.scope.results = [...products, ...services];
  }

  private failSearch(caught: unknown): void {
    this.scope.searching = false;
    const message = apiFailureMessage(caught);
    if (message === undefined) throw caught;
    this.resultsFor = '';
    this.scope.results = [];
    this.scope.notice = t('pos.searchFailed', { message });
  }

  private failLoad(caught: unknown): void {
    this.scope.loading = false;
    const message = apiFailureMessage(caught);
    if (message === undefined) throw caught;
    this.scope.error = message;
  }

  /** Carrinho vazio, sem cliente; o aviso fica se pedido. */
  private showEmpty(keepNotice = false): void {
    this.scope.lines = [] as SaleItemLine[];
    this.scope.total = 0;
    this.scope.customerId = undefined;
    this.scope.customerName = '';
    this.scope.error = undefined;
    if (!keepNotice) this.scope.notice = '';
    this.customerPicker?.show(undefined);
    this.loadedSale(0);
  }

  /** Serviços (atalhos e busca): uma vez, depois do flip. */
  private startServices(): void {
    void this.deliver(
      new ServiceQuery().run(apiSession()).then((o) => o.services),
      (services) => {
        this.services = services;
        this.scope.shortcuts = shortcutsOf(services, this.scope.size);
      },
      (caught) => {
        // sem o catálogo de serviços, o PDV segue só com produtos
        if (apiFailureMessage(caught) === undefined) throw caught;
      },
    );
  }
}

/** As linhas novas, reaproveitando as antigas iguais (mesma identidade na tela: a view não as redesenha). */
function reuseLines(before: readonly SaleItemLine[], after: SaleItemLine[]): SaleItemLine[] {
  const old = new Map(before.map((line) => [line.key, line]));
  return after.map((line) => {
    const previous = old.get(line.key);
    if (!previous) return line;
    const same = (Object.keys(line) as (keyof SaleItemLine)[]).every((field) => previous[field] === line[field]);
    return same ? previous : line;
  });
}
