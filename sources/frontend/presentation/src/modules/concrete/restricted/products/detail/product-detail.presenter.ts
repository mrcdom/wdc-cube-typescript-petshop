/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter de `/loja/produtos/ficha`: abre o produto (da linha clicada, na hora; do servidor, pelo
 * id do endereço), edita, grava, exclui (ou desativa, se já foi vendido) e mostra o estoque de cada
 * unidade. A aba é parâmetro do dono (não é place).
 */
import { I18n, t } from '../../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { ApiError, formatDate } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { centsToField, fieldToCents, formatQuantity, isValidEan, parseTags, STOCK_STATUS_LABELS } from '../catalog-format';
import { ProductCreate, ProductDelete, ProductGet, ProductImageGet, ProductUpdate } from 'petshop-shared-api';
import { apiSession } from '../../../../../infra/index';
import type { ProductsPresenter } from '../products.presenter';
import type { CategoryRow, ProductDetail, ProductDraft, ProductRow, SupplierOption } from '../products.types';
import { ProductListKeys } from '../list/product-list.key';
import { StockMovementKeys } from '../../stock/movement/stock-movement.key';
import { ProductDetailKeys, type ProductTab } from './product-detail.key';
import { ProductDetailScope } from './product-detail.scope';

/** Os valores do formulário, para saber se mudou. */
type FormValues = Pick<ProductDetailScope, 'name' | 'ean' | 'priceText' | 'costText' | 'tagsText' | 'active' | 'categoryId' | 'supplierId'>;

/** Ficha do produto. */
export class ProductDetailPresenter extends CubePresenter<RootPresenter, ProductDetailScope> {
  private concept: ProductsPresenter | undefined;
  private pending = 0;
  // o que veio do servidor (ou o vazio da inclusão): `dirty` compara com ele
  private loaded: FormValues | undefined;
  // id do produto em mãos (o que o formulário mostra)
  private loadedId: number | 'novo' | undefined;

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(
      app,
      untracked(() => new ProductDetailScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ProductDetailKeys(this.app, intent);
    // em toda chamada: quem decide o dono (e o slot, usado direto das keys) é o nível de cima (regra 1)
    this.concept = keys.concept;

    if (initialization) this.bindActions();

    this.scope.product = keys.product;
    this.scope.tab = keys.tab;
    const row = keys.row;
    const wanted = keys.product ?? 'novo';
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
    const draft = this.draft();
    if (!draft) {
      scope.notice = t('products.detail.checkFields');
      return;
    }
    scope.saving = true;
    scope.notice = undefined;
    try {
      const { product: saved } = scope.isNew
        ? await new ProductCreate().fields(draft).run(apiSession())
        : await new ProductUpdate().id(scope.product!).fields(draft).run(apiSession());
      this.concept?.forget(); // tags e contagens das categorias mudaram
      const { product: detail } = await new ProductGet().id(saved.id).run(apiSession());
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
    const { deactivated } = await new ProductDelete().id(id).run(apiSession());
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
    await new ProductListKeys(this.app).flip(); // do estado: a lista volta filtrada
  }

  protected async onMoveStock(): Promise<void> {
    const keys = new StockMovementKeys(this.app);
    keys.product = this.scope.product;
    keys.kind = 'entrada';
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
    const answer = Promise.all([
      id === undefined
        ? Promise.resolve(undefined)
        : new ProductGet()
            .id(id)
            .run(apiSession())
            .then((o) => o.product),
      concept.categories(),
      concept.suppliers(),
    ]);
    void this.deliver(
      answer,
      ([detail, categories, suppliers]) => {
        if (token !== this.pending) return;
        this.showLookups(categories, suppliers);
        this.loadedId = id ?? 'novo';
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

  private showLookups(categories: CategoryRow[], suppliers: SupplierOption[]): void {
    // só categorias finais recebem produtos; o rótulo leva o caminho
    const byId = new Map(categories.map((c) => [c.id, c]));
    const hasChildren = new Set(categories.map((c) => c.parentId).filter((id): id is number => id !== null));
    const pathOf = (category: CategoryRow) => {
      const names: string[] = [];
      for (let c: CategoryRow | undefined = category, guard = 0; c && guard < 10; guard++) {
        names.unshift(c.name);
        c = c.parentId === null ? undefined : byId.get(c.parentId);
      }
      return names.join(' › ');
    };
    this.scope.categoryOptions = categories
      .filter((c) => !hasChildren.has(c.id))
      .map((c) => ({ id: c.id, label: pathOf(c) }))
      .sort((a, b) => I18n.INSTANCE.compare(a.label, b.label));
    this.scope.supplierOptions = suppliers.map((s) => ({ id: s.id, label: s.name }));
  }

  private showHeader(row: ProductRow): void {
    const scope = this.scope;
    scope.sku = row.sku;
    scope.title = row.name;
    scope.categoryPath = row.categoryPath.join(' › ');
    scope.imageUrl = new ProductImageGet().id(row.id).url(apiSession());
    scope.stockSummary = t('products.detail.stockSummary', { qty: formatQuantity(row.stock), status: STOCK_STATUS_LABELS[row.stockStatus] });
  }

  private showDetail(detail: ProductDetail): void {
    this.showHeader({ ...detail, stock: detail.levels.reduce((sum, level) => sum + level.quantity, 0) });
    this.scope.levels = detail.levels.map((level) => ({
      unitId: level.unitId,
      unitName: level.unitName,
      quantity: level.quantity,
      minimum: level.minimum,
      status: level.status,
      statusLabel: STOCK_STATUS_LABELS[level.status],
      batch: level.batch || '—',
      expires: formatDate(level.expires) || '—',
    }));
    this.loaded = {
      name: detail.name,
      ean: detail.ean,
      priceText: centsToField(detail.price),
      costText: centsToField(detail.cost),
      tagsText: detail.tags.join(', '),
      active: detail.active,
      categoryId: detail.categoryId,
      supplierId: detail.supplierId,
    };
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
    this.loaded = {
      name: '',
      ean: '',
      priceText: '',
      costText: '',
      tagsText: '',
      active: true,
      categoryId: undefined,
      supplierId: undefined,
    };
    this.showForm(this.loaded);
  }

  private showForm(values: FormValues): void {
    Object.assign(this.scope, values);
    this.scope.dirty = false;
  }

  private changed(): boolean {
    const loaded = this.loaded;
    if (!loaded) return false;
    const scope = this.scope;
    return (Object.keys(loaded) as (keyof FormValues)[]).some((field) => scope[field] !== loaded[field]);
  }

  /** O rascunho a gravar, ou `undefined` se algum campo não vale. */
  private draft(): ProductDraft | undefined {
    const scope = this.scope;
    const price = fieldToCents(scope.priceText);
    const cost = fieldToCents(scope.costText);
    const ean = scope.ean.trim();
    if (!scope.name.trim() || price === undefined || cost === undefined || !isValidEan(ean)) return undefined;
    if (scope.categoryId === undefined || scope.supplierId === undefined) return undefined;
    return {
      name: scope.name.trim(),
      ean,
      categoryId: scope.categoryId,
      supplierId: scope.supplierId,
      tags: parseTags(scope.tagsText),
      price,
      cost,
      active: scope.active,
    };
  }
}
