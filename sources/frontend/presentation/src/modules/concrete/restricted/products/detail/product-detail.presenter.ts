/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/products/detail`: abre o produto (da linha clicada, na hora; do servidor, pelo
 * id do endereço), edita, grava, exclui (ou desativa, se já foi vendido) e mostra o estoque de cada
 * unidade. A aba é parâmetro do dono (não é place).
 *
 * Divisão: os cálculos do formulário, do estoque e das opções (`product-detail-form`) e a API
 * (`product-detail-api`) DEVOLVEM valores; só este presenter escreve no scope.
 */
import { I18n, t } from '../../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { ApiError } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { formatQuantity, STOCK_STATUS_LABELS } from '../catalog-format';
import type { ProductsPresenter } from '../products.presenter';
import type { ProductDetail, ProductRow } from '../products.types';
import { ProductListKeys } from '../list/product-list.key';
import { StockMovementKeys } from '../../stock/movement/stock-movement.key';
import { deleteProduct, fetchProduct, productImageUrl, saveProduct } from './product-detail-api';
import { categoryOptions, draftOf, emptyForm, formChanged, formOf, levelRows, supplierOptions, type FormValues } from './product-detail-form';
import { ProductDetailKeys, type ProductTab } from './product-detail.key';
import { ProductDetailScope } from './product-detail.scope';

/** Ficha do produto. */
export class ProductDetailPresenter extends CubePresenter<RootPresenter, ProductDetailScope> {
  private concept: ProductsPresenter | undefined;
  private pending = 0;
  // o que veio do servidor (ou o vazio da inclusão): `dirty` compara com ele
  private loaded: FormValues | undefined;
  // id do produto em mãos (o que o formulário mostra)
  private loadedId: number | 'new' | undefined;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ProductDetailScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ProductDetailKeys(this.app, intent);
    // on every call: the level above decides the owner (and the slot, used straight from the keys) (rule 1)
    this.concept = keys.concept;

    if (initialization) this.bindActions();

    this.scope.product = keys.product;
    this.scope.tab = keys.tab;
    const row = keys.row;
    const wanted = keys.product ?? 'new';
    if (wanted !== this.loadedId) {
      // outro produto: o cabeçalho da linha clicada aparece já; o resto vem do servidor
      if (row && row.id === keys.product) this.showHeader(row);
      this.scope.loading = true;
      keys.parentSlot(this.scope);
      this.afterCommit(() => this.load(keys.product));
      return true;
    }
    keys.parentSlot(this.scope);
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new ProductDetailKeys(this.app, intent);
    keys.product = this.scope.product;
    keys.tab = this.scope.tab;
  }

  private bindActions(): void {
    const scope = this.scope;
    const sync =
      <K extends keyof FormValues>(field: K) =>
      (value: FormValues[K]) =>
        untracked(() => {
          (scope as FormValues)[field] = value;
          scope.dirty = this.changed();
        });
    scope.onSyncName = sync('name');
    scope.onSyncEan = sync('ean');
    scope.onSyncPrice = sync('priceText');
    scope.onSyncCost = sync('costText');
    scope.onSyncTags = sync('tagsText');
    scope.onSyncActive = sync('active');
    scope.onPickCategory = sync('categoryId');
    scope.onPickSupplier = sync('supplierId');
    scope.onSelectTab = this.action(this.onSelectTab);
    scope.onSave = this.action(this.onSave);
    scope.onDiscard = this.action(this.onDiscard);
    scope.onDelete = this.action(this.onDelete);
    scope.onBack = this.action(this.onBack);
    scope.onMoveStock = this.action(this.onMoveStock);
  }

  protected async onSelectTab(tab: ProductTab): Promise<void> {
    if (tab === this.scope.tab) return;
    this.scope.tab = tab;
    this.updateHistory(); // mesmo place: a aba é parâmetro, não flip
  }

  protected async onSave(): Promise<void> {
    const scope = this.scope;
    scope.submitted = true;
    const draft = draftOf(scope);
    if (!draft) {
      scope.notice = t('products.detail.checkFields');
      return;
    }
    scope.saving = true;
    scope.notice = undefined;
    try {
      const saved = await saveProduct(scope.isNew ? undefined : scope.product!, draft);
      this.concept?.forget(); // tags e contagens das categorias mudaram
      const detail = await fetchProduct(saved.id);
      const wasNew = scope.isNew;
      scope.product = saved.id;
      this.loadedId = saved.id;
      this.showDetail(detail);
      scope.notice = wasNew ? t('products.detail.created', { sku: saved.sku }) : t('products.detail.saved');
      if (wasNew) this.updateHistory(); // a ficha agora tem id: o endereço acompanha
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 422 || caught.status === 409 || caught.status === 400)) {
        scope.notice = caught.message;
      } else throw caught;
    } finally {
      scope.saving = false;
    }
  }

  protected async onDiscard(): Promise<void> {
    if (this.loaded) this.showForm(this.loaded);
    this.scope.submitted = false;
    this.scope.notice = undefined;
  }

  protected async onDelete(): Promise<void> {
    const id = this.scope.product;
    if (id === undefined) return;
    const { deactivated } = await deleteProduct(id);
    this.concept?.forget();
    if (deactivated) {
      // com vendas, o produto só sai de linha
      this.scope.active = false;
      if (this.loaded) this.loaded = { ...this.loaded, active: false };
      this.scope.dirty = this.changed();
      this.scope.notice = t('products.detail.deactivated');
      return;
    }
    await new ProductListKeys(this.app).flip();
  }

  protected async onBack(): Promise<void> {
    await new ProductListKeys(this.app).flip(); // from the state: the list comes back filtered
  }

  protected async onMoveStock(): Promise<void> {
    const keys = new StockMovementKeys(this.app);
    keys.product = this.scope.product;
    keys.kind = 'in';
    await keys.flip();
  }

  /** Carrega o produto (ou só as tabelas de apoio, na inclusão); a resposta chega pela fila. */
  private load(id: number | undefined): void {
    const token = ++this.pending;
    const concept = this.concept!;
    this.scope.loading = true;
    this.scope.error = undefined;
    this.scope.notice = undefined;
    this.scope.submitted = false;
    const answer = Promise.all([id === undefined ? Promise.resolve(undefined) : fetchProduct(id), concept.categories(), concept.suppliers()]);
    void this.deliver(
      answer,
      ([detail, categories, suppliers]) => {
        if (token !== this.pending) return;
        this.scope.categoryOptions = categoryOptions(categories, (a, b) => I18n.INSTANCE.compare(a, b));
        this.scope.supplierOptions = supplierOptions(suppliers);
        this.loadedId = id ?? 'new';
        if (detail) this.showDetail(detail);
        else this.showEmpty();
        this.scope.loading = false;
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.loadedId = undefined;
        if (caught instanceof ApiError && caught.status === 404) {
          this.scope.error = t('products.detail.notFound', { id: String(id) });
          return;
        }
        this.scope.error = t('products.detail.openFailed');
        this.app.unexpected(t('products.detail.openFailed'), caught);
      },
    );
  }

  private showHeader(row: ProductRow): void {
    const scope = this.scope;
    scope.sku = row.sku;
    scope.title = row.name;
    scope.categoryPath = row.categoryPath.join(' › ');
    scope.imageUrl = productImageUrl(row.id);
    scope.stockSummary = t('products.detail.stockSummary', { qty: formatQuantity(row.stock), status: STOCK_STATUS_LABELS[row.stockStatus] });
  }

  private showDetail(detail: ProductDetail): void {
    this.showHeader({ ...detail, stock: detail.levels.reduce((sum, level) => sum + level.quantity, 0) });
    this.scope.levels = levelRows(detail);
    this.loaded = formOf(detail);
    this.showForm(this.loaded);
  }

  private showEmpty(): void {
    const scope = this.scope;
    scope.sku = '';
    scope.title = '';
    scope.categoryPath = '';
    scope.imageUrl = '';
    scope.stockSummary = '';
    scope.levels = [];
    this.loaded = emptyForm();
    this.showForm(this.loaded);
  }

  private showForm(values: FormValues): void {
    Object.assign(this.scope, values);
    this.scope.dirty = false;
  }

  private changed(): boolean {
    return this.loaded ? formChanged(this.loaded, this.scope) : false;
  }
}
