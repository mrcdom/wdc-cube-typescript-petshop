/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/store/pos` (PDV): o carrinho (rascunho no servidor), a busca, os atalhos e o cliente.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney, SIZES, type AnimalSize } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import type { CustomerPickerScope } from '../../../../components/index';
import type { SaleItemLine } from '../sales/sale-lines';
import type { SearchHit, ShortcutLine } from './pos-lines';
import { SIZE_SHORT_LABELS } from '../pets/pet-vocabulary';

/** Tela do PDV (`/store/pos`). */
@Observable
export class PosScope extends Scope {
  @observe() title = t('sections.pos');
  /** Venda em rascunho (do endereço); sem ela, o carrinho está vazio e nada existe no servidor. */
  @observe() sale?: number;
  @observe() loading = false;
  /** Falha da carga do carrinho. */
  @observe() error?: string;
  /** Aviso ao caixa (venda do endereço já finalizada, falha ao mexer no carrinho). */
  @observe() notice = '';
  /** Gravando o carrinho. */
  @observe() busy = false;

  /** Seletor de tutor (componente; o cliente é estado desta tela). */
  @observe() customerPicker?: CustomerPickerScope;
  @observe() customerId?: number;
  @observe() customerName = '';

  /** Texto da busca (espelho). */
  @observe() search = '';
  @observe() searching = false;
  @observe() results: SearchHit[] = [];
  /** Porte usado no preço dos serviços. */
  @observe() size: AnimalSize = 'M';
  @observe() shortcuts: ShortcutLine[] = [];

  /** Itens do carrinho. */
  @observe() lines: SaleItemLine[] = [];
  /** Total da venda (do servidor), em centavos. */
  @observe() total = 0;

  onSyncSearch = Scope.SYNC_ACTION_STRING;
  /** Busca o texto (a view chama quando a digitação para). */
  onSearch = Scope.ASYNC_ACTION_STRING;
  /** Põe no carrinho o item da busca (pela chave da linha). */
  onAddHit = Scope.ASYNC_ACTION_STRING;
  /** Enter na busca: põe o primeiro item disponível. */
  onAddFirst = Scope.ASYNC_ACTION;
  /** Põe no carrinho o serviço do atalho. */
  onAddShortcut = Scope.ASYNC_ACTION_NUMBER;
  onSelectSize = Scope.ASYNC_ACTION_NUMBER;
  /** Linha editada na grade: chave, quantidade e desconto (em reais, como o campo da grade). */
  onEditLine = Scope.ASYNC_ACTION_THREE<string, number, number>();
  onRemoveLine = Scope.ASYNC_ACTION_STRING;
  onClearCustomer = Scope.ASYNC_ACTION;
  /** Descarta a venda (a view confirma antes). */
  onDiscard = Scope.ASYNC_ACTION;
  /** Vai ao pagamento. */
  onCheckout = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** Portes, para o seletor. */
  get sizeOptions(): string[] {
    return SIZES.map((size) => SIZE_SHORT_LABELS[size]);
  }

  /** Posição do porte em {@link sizeOptions}. */
  get sizeIndex(): number {
    return SIZES.indexOf(this.size);
  }

  /** Quantidade de itens (soma das quantidades). */
  get itemCount(): number {
    return this.lines.reduce((sum, line) => sum + line.quantity, 0);
  }

  /** Soma dos preços × quantidades, em centavos. */
  get gross(): number {
    return this.lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  }

  /** Soma dos descontos, em centavos. */
  get discounts(): number {
    return this.lines.reduce((sum, line) => sum + line.discount, 0);
  }

  get grossLabel(): string {
    return formatMoney(this.gross);
  }

  get discountsLabel(): string {
    return this.discounts ? `− ${formatMoney(this.discounts)}` : formatMoney(0);
  }

  get totalLabel(): string {
    return formatMoney(this.total);
  }

  /** Itens, para leitura ("3 itens"). */
  get itemCountLabel(): string {
    const count = this.itemCount;
    return count === 0 ? t('pos.emptyCart') : t('pos.items', { count });
  }

  /** Cabeçalho da venda ("Venda nº 123" ou "Nova venda"). */
  get saleLabel(): string {
    return this.sale ? t('pos.saleNumber', { id: String(this.sale) }) : t('pos.newSale');
  }

  /** Cliente, para leitura. */
  get customerLabel(): string {
    return this.customerName ? t('pos.customer', { name: this.customerName }) : t('pos.noCustomer');
  }

  /** Pode ir ao pagamento. */
  get canCheckout(): boolean {
    return !!this.sale && this.lines.length > 0 && !this.busy && !this.loading;
  }
}
