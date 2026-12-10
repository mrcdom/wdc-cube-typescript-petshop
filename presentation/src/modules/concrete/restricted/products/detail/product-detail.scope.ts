/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/produtos/ficha`: cabeçalho, abas (dados e estoque por unidade) e o formulário,
 * com a validação como getters (o que outra view escreveria igual fica aqui, regra 13).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { fieldToCents, formatMargin, isValidEan } from '../catalog-format';
import type { StockStatus } from '../products.types';
import { PRODUCT_TABS, type ProductTab } from './product-detail.key';

/** Uma opção de escolha (categoria, fornecedor). */
export interface ChoiceOption {
  id: number;
  label: string;
}

/** Estoque de uma unidade, pronto para leitura. */
export interface LevelRow {
  unitId: number;
  unitName: string;
  quantity: number;
  minimum: number;
  status: StockStatus;
  statusLabel: string;
  batch: string;
  expires: string;
}

/** Nome de cada aba. */
export const PRODUCT_TAB_LABELS: Record<ProductTab, string> = { dados: 'Dados', estoque: 'Estoque por unidade' };

/** Tela da ficha do produto. */
@Observable
export class ProductDetailScope extends Scope {
  /** Id do produto; `undefined` na inclusão. */
  @observe() product?: number;
  @observe() tab: ProductTab = 'dados';
  @observe() loading = false;
  @observe() saving = false;
  /** Aviso sobre a última gravação (fica, mesmo se um flip falhar: regra 18). */
  @observe({ kept: true }) notice?: string;
  /** Falha ao abrir o produto. */
  @observe() error?: string;

  // cabeçalho
  @observe() sku = '';
  @observe() title = '';
  @observe() categoryPath = '';
  @observe() imageUrl = '';
  @observe() stockSummary = '';

  // formulário (espelhos da digitação)
  @observe() name = '';
  @observe() ean = '';
  @observe() priceText = '';
  @observe() costText = '';
  @observe() tagsText = '';
  @observe() active = true;
  @observe() categoryId?: number;
  @observe() supplierId?: number;
  /** Houve mudança desde a carga. */
  @observe() dirty = false;
  /** Já se tentou gravar (as mensagens de erro aparecem a partir daí). */
  @observe() submitted = false;

  @observe() categoryOptions: ChoiceOption[] = [];
  @observe() supplierOptions: ChoiceOption[] = [];
  @observe() levels: LevelRow[] = [];

  /** As abas, na ordem. */
  readonly tabs = PRODUCT_TABS;
  readonly tabLabels = PRODUCT_TABS.map((tab) => PRODUCT_TAB_LABELS[tab]);

  onSyncName = Scope.SYNC_ACTION_STRING;
  onSyncEan = Scope.SYNC_ACTION_STRING;
  onSyncPrice = Scope.SYNC_ACTION_STRING;
  onSyncCost = Scope.SYNC_ACTION_STRING;
  onSyncTags = Scope.SYNC_ACTION_STRING;
  onSyncActive = Scope.SYNC_ACTION_BOOLEAN;
  onPickCategory = Scope.SYNC_ACTION_NUMBER;
  onPickSupplier = Scope.SYNC_ACTION_NUMBER;
  onSelectTab = Scope.ASYNC_ACTION_ONE<ProductTab>();
  onSave = Scope.ASYNC_ACTION;
  onDiscard = Scope.ASYNC_ACTION;
  onDelete = Scope.ASYNC_ACTION;
  onBack = Scope.ASYNC_ACTION;
  /** Movimentar o estoque deste produto (vai ao estoque). */
  onMoveStock = Scope.ASYNC_ACTION;

  get isNew(): boolean {
    return this.product === undefined;
  }

  get heading(): string {
    return this.isNew ? 'Novo produto' : this.title || 'Produto';
  }

  get tabIndex(): number {
    return PRODUCT_TABS.indexOf(this.tab);
  }

  get nameError(): string | null {
    return this.submitted && !this.name.trim() ? 'Informe o nome.' : null;
  }

  get eanError(): string | null {
    return isValidEan(this.ean.trim()) ? null : 'EAN-13 inválido (13 dígitos, com o verificador).';
  }

  get priceError(): string | null {
    if (!this.submitted && !this.priceText) return null;
    return fieldToCents(this.priceText) === undefined ? 'Informe o preço.' : null;
  }

  get costError(): string | null {
    if (!this.submitted && !this.costText) return null;
    return fieldToCents(this.costText) === undefined ? 'Informe o custo.' : null;
  }

  get categoryError(): string | null {
    return this.submitted && this.categoryId === undefined ? 'Escolha a categoria.' : null;
  }

  get supplierError(): string | null {
    return this.submitted && this.supplierId === undefined ? 'Escolha o fornecedor.' : null;
  }

  /** Margem sobre o preço, com o que está digitado. */
  get marginLabel(): string {
    const price = fieldToCents(this.priceText);
    const cost = fieldToCents(this.costText);
    return price !== undefined && cost !== undefined ? formatMargin(price, cost) : '—';
  }

  get categoryIndex(): number {
    return this.categoryOptions.findIndex((option) => option.id === this.categoryId);
  }

  get supplierIndex(): number {
    return this.supplierOptions.findIndex((option) => option.id === this.supplierId);
  }

  get canSave(): boolean {
    return !this.saving && !this.loading && (this.dirty || this.isNew);
  }
}
