/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Seletor de produto na forma mínima (padrão 9.4): o escolhido é estado do dono, que o mostra com
 * `show`. A busca é sob demanda, no servidor, com ficha de pedido (regra 6): a resposta de um texto
 * antigo fica quieta, e a que vale chega por `deliver` (regra 19). O dono pode restringir a busca (só ativos, só de um fornecedor).
 */
import { ChildPresenter, untracked, type IChildOwner } from 'wdc-cube';
import { formatMoney } from '../../domain/index';
import { t } from '../../i18n/i18n';
import { apiSession } from '../../infra/index';
import { productQuery } from '../../modules/concrete/restricted/products/products.query';
import type { ProductRow } from '../../modules/concrete/restricted/products/products.types';
import type { OwnerHandler } from '../owner-handler';
import { ProductPickerScope } from './product-picker.scope';

/** Restrições da busca, lidas a cada busca (o dono pode mudá-las). */
export interface ProductPickerFilter {
  /** Só os produtos deste fornecedor. */
  supplierId?: number | undefined;
  /** Unidade cujo estoque aparece na opção. */
  unitId?: number | undefined;
  /** Inclui inativos (padrão: só ativos). */
  includeInactive?: boolean;
}

/** Quantas opções uma busca traz. */
export const PICKER_PAGE_SIZE = 25;

/** Texto de uma opção. */
export function productOptionLabel(row: ProductRow): string {
  return t('components.productPicker.option', { sku: row.sku, name: row.name, price: formatMoney(row.price), stock: String(row.stock) });
}

/** Seletor de produto. */
export class ProductPickerPresenter extends ChildPresenter<IChildOwner, ProductPickerScope> {
  #pending = 0;
  readonly #rows = new Map<number, ProductRow>();
  readonly #filter: () => ProductPickerFilter;

  /**
   * @param owner - Quem hospeda: o seletor redesenha no ciclo dele e é liberado com ele.
   * @param onChange - Avisado quando o usuário escolhe um produto (o dono decide e chama `show`). Roda na
   *   ação do seletor (`OwnerHandler`).
   * @param filter - Restrições da busca.
   */
  constructor(owner: IChildOwner, onChange: OwnerHandler<[number]>, filter: () => ProductPickerFilter = () => ({})) {
    // objeto novo: fora do diário do flip (ver NEW_SCOPE_NOTE em modules/links.ts)
    super(
      owner,
      untracked(() => new ProductPickerScope()),
    );
    this.#filter = filter;
    this.scope.onSyncText = (text) => untracked(() => (this.scope.text = text));
    this.scope.onSearch = (text) => this.search(text);
    this.scope.onPick = this.action((id: number) => onChange(id));
  }

  /** Mostra o escolhido; o mesmo valor não muda nada. */
  show(selectedId: number | undefined, label?: string): void {
    if (this.scope.selectedId !== selectedId) this.scope.selectedId = selectedId;
    const text =
      selectedId === undefined ? '' : (label ?? (this.#rows.has(selectedId) ? productOptionLabel(this.#rows.get(selectedId)!) : this.scope.selectedLabel));
    if (this.scope.selectedLabel !== text) this.scope.selectedLabel = text;
  }

  /** A linha de um produto achado numa busca (preço, estoque), se houver. */
  rowOf(id: number): ProductRow | undefined {
    return this.#rows.get(id);
  }

  /** Liga ou desliga o campo. */
  setEnabled(enabled: boolean): void {
    if (this.scope.enabled !== enabled) this.scope.enabled = enabled;
  }

  /**
   * Busca no servidor; a resposta mais nova vence. Chamada pela view (o combo pede os itens), fora de
   * ação e de flip: o "buscando" vai por `untracked` (transitório, fora da identidade), e a resposta
   * chega por `deliver`, na vez dela, e é descartada se o seletor já saiu (regra 19).
   */
  async search(text: string): Promise<void> {
    const token = ++this.#pending;
    const filter = this.#filter();
    untracked(() => (this.scope.loading = true));
    const answer = productQuery({
      search: text.trim().slice(0, 80) || undefined,
      active: filter.includeInactive ? undefined : true,
      supplierId: filter.supplierId,
      unitId: filter.unitId,
      page: 0,
      size: PICKER_PAGE_SIZE,
      sort: [{ field: 'name', desc: false }],
    })
      .run(apiSession())
      .then((outcome) => outcome.page);
    await this.deliver(
      answer,
      (page) => {
        if (token !== this.#pending) return; // perdeu a corrida: fica quieta
        for (const row of page.items) this.#rows.set(row.id, row);
        this.scope.options = page.items.map((row) => ({ id: row.id, label: productOptionLabel(row) }));
        this.scope.total = page.total;
        this.scope.loading = false;
      },
      (caught) => {
        if (token !== this.#pending) return;
        this.scope.loading = false;
        throw caught; // relatada pelo dono (`unexpected`)
      },
    );
  }
}
