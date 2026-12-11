/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/pos` (PDV). O carrinho é uma venda em rascunho no servidor, criada com o
 * primeiro item; o endereço leva só o número dela (`pva`), e um F5 reabre o carrinho como estava.
 * Cada mudança manda a lista inteira de itens (o preço vem do catálogo, no servidor).
 *
 * Divisão: os pedidos à API ficam em `pos-api.ts` e os cálculos (itens, busca, linhas) em
 * `pos-cart.ts`, que só devolvem valores; a busca e os atalhos são do colaborador `PosSearch`, que
 * recebe o scope explicitamente (ver lá). As ações e o carrinho continuam aqui.
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { SaleUpdate } from 'petshop-shared-api';
import { SIZES } from '../../../../domain/index';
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
import { cancelSale, createDraft, fetchSale, sendChange } from './pos-api';
import { cartDiscount, cartQuantity, itemsEdited, itemsWithHit, itemsWithout, reuseLines } from './pos-cart';
import type { SearchHit } from './pos-lines';
import { PosSearch } from './pos-search';
import { PosScope } from './pos.scope';

/** Tela do PDV. */
export class PosPresenter extends CubePresenter<RootPresenter, PosScope> {
  private shell?: RestrictedPresenter;
  private customerPicker?: CustomerPickerPresenter;
  /** Fichas de pedido (só contam para cima, regra 18). */
  private pendingSale = 0;
  /** A venda cujo carrinho está em mãos (no diário: um flip que falha a devolve). */
  private readonly loadedSale = Scope.property(this.scope, 0);
  /** A busca e os atalhos (colaborador que escreve na parte da busca do scope). */
  private readonly finder = new PosSearch(this, this.scope);

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new PosScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new PosKeys(this.app, intent);
    // on every call: the level above decides the shell (and the slot, used straight from the keys) (rule 1)
    this.shell = keys.owner;
    if (!(await keys.owner?.allowEntry('pos', intent))) return false;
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
      this.afterCommit(() => this.finder.loadServices());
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

  protected async onSearch(text: string): Promise<void> {
    this.finder.search(text);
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
    if (!(await this.finder.ensureFor(this.scope.search.trim()))) return;
    const hit = this.scope.results.find((candidate) => candidate.available);
    if (hit) await this.add(hit);
  }

  protected async onAddShortcut(serviceId: number): Promise<void> {
    const hit = this.finder.serviceHit(serviceId);
    if (hit) await this.add(hit);
  }

  protected async onSelectSize(index: number): Promise<void> {
    const size = SIZES[index];
    if (!size || size === this.scope.size) return;
    this.scope.size = size;
    this.finder.resize(size);
  }

  // :: Carrinho

  protected async onEditLine(key: string, quantity: number, discountAmount: number): Promise<void> {
    const line = this.scope.lines.find((candidate) => candidate.key === key);
    if (!line) return;
    const qty = cartQuantity(quantity);
    const discount = cartDiscount(discountAmount);
    if (discount > line.price * qty) {
      this.scope.notice = t('pos.discountTooBig', { name: line.name });
      // devolve à grade o que vale: só a linha editada é trocada (a view a redesenha com o valor aceito)
      this.scope.lines = this.scope.lines.map((candidate) => (candidate === line ? { ...line } : candidate));
      return;
    }
    await this.save(itemsEdited(this.scope.lines, key, qty, discount));
  }

  protected async onRemoveLine(key: string): Promise<void> {
    await this.save(itemsWithout(this.scope.lines, key));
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
    await this.change(() => sendChange(new SaleUpdate().id(sale).customer(customerId)));
  }

  protected async onClearCustomer(): Promise<void> {
    this.customerPicker?.show(undefined);
    this.scope.customerId = undefined;
    this.scope.customerName = '';
    const sale = this.scope.sale;
    if (sale !== undefined) await this.change(() => sendChange(new SaleUpdate().id(sale).customer(null)));
  }

  protected async onDiscard(): Promise<void> {
    const sale = this.scope.sale;
    if (sale !== undefined) {
      this.scope.busy = true;
      try {
        await cancelSale(sale);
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
    this.updateHistory(); // same place: state + updateHistory (rule 7)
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
      const detail = await fetchSale(sale);
      if (token === this.pendingSale) this.showLoaded(detail);
    } catch (caught) {
      if (token === this.pendingSale) this.failLoad(caught);
    }
  }

  // :: Partes

  /** A unidade da casca. */
  unitId(): number {
    return this.shell?.unitId ?? 0;
  }

  /** Põe um item: um produto que já está no carrinho soma 1; o serviço também, se no mesmo preço. */
  private async add(hit: SearchHit): Promise<void> {
    if (!hit.available) {
      this.scope.notice = t('pos.outOfStock', { name: hit.name });
      return;
    }
    await this.save(itemsWithHit(this.scope.lines, hit, this.scope.size));
  }

  /** Grava a lista de itens; sem rascunho ainda, cria (e o número entra no endereço). */
  private async save(items: SaleItemInput[]): Promise<void> {
    await this.change(async () => {
      let sale = this.scope.sale;
      if (sale === undefined) {
        sale = await createDraft(this.unitId(), this.scope.customerId);
        this.scope.sale = sale;
        this.loadedSale(sale);
        this.updateHistory(); // o carrinho agora tem identidade: F5 volta a ele
      }
      return sendChange(new SaleUpdate().id(sale).items(items));
    });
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
      fetchSale(sale),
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
    if (detail.status !== 'draft') {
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
}
