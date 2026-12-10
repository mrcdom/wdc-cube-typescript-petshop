/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/fornecedores/ficha/pedido`: um pedido de compra (itens, quantidades, total) e o
 * avanço da situação (rascunho → enviado → recebido, que dá entrada no estoque).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../../../i18n/i18n';
import { formatMoney } from '../../../../../../domain/index';
import { ProductPickerScope } from '../../../../../../components/product-picker/product-picker.scope';
import { fieldToInt } from '../../../products/catalog-format';
import { ORDER_STATUS_LABELS } from '../../supplier-format';
import type { OrderStatus } from '../../suppliers.types';

/** Um item do pedido, pronto para a grade. */
export interface OrderItem {
  productId: number;
  sku: string;
  productName: string;
  quantity: number;
  /** Custo unitário, em centavos. */
  cost: number;
}

/** Diálogo do pedido de compra. */
@Observable
export class SupplierOrderScope extends Scope {
  @observe() title = t('suppliers.order.title');
  /** Pedido (do endereço); `undefined` = novo. */
  @observe() order?: number;
  @observe() supplierName = '';
  @observe() status: OrderStatus = 'rascunho';
  @observe() createdAt = '';
  @observe() unitName = '';
  @observe() items: OrderItem[] = [];
  @observe() dirty = false;
  @observe() loading = false;
  @observe() saving = false;
  /** Falha ou resultado da última ação (fica, mesmo se um flip falhar: regra 18). */
  @observe({ kept: true }) notice?: string;
  /** Quantidade do item a acrescentar. */
  @observe() quantityText = '1';
  /** Produto escolhido para acrescentar. */
  @observe() pickedId?: number;
  /** O seletor de produto (só os deste fornecedor). */
  @observe() picker?: ProductPickerScope;

  onSyncQuantity = Scope.SYNC_ACTION_STRING;
  onAddItem = Scope.ASYNC_ACTION;
  onSetQuantity = Scope.ASYNC_ACTION_TWO<number, number>();
  onRemoveItem = Scope.ASYNC_ACTION_NUMBER;
  onSave = Scope.ASYNC_ACTION;
  onSend = Scope.ASYNC_ACTION;
  onReceive = Scope.ASYNC_ACTION;
  /** Fecha o diálogo (volta à ficha). */
  onClose = Scope.ASYNC_ACTION;

  get isNew(): boolean {
    return this.order === undefined;
  }

  /** Só o rascunho muda de itens. */
  get editable(): boolean {
    return this.status === 'rascunho' && !this.saving;
  }

  get number(): string {
    return this.isNew ? t('suppliers.order.newOrder') : `PC-${String(this.order).padStart(5, '0')}`;
  }

  get statusLabel(): string {
    return this.isNew ? t('suppliers.order.unsavedDraft') : ORDER_STATUS_LABELS[this.status];
  }

  get total(): number {
    return this.items.reduce((sum, item) => sum + item.quantity * item.cost, 0);
  }

  get totalLabel(): string {
    const units = this.items.reduce((sum, item) => sum + item.quantity, 0);
    return `${t('suppliers.order.units', { count: units })} · ${formatMoney(this.total)}`;
  }

  get quantity(): number | undefined {
    const value = fieldToInt(this.quantityText);
    return value !== undefined && value > 0 && value <= 100_000 ? value : undefined;
  }

  get canAdd(): boolean {
    return this.editable && this.pickedId !== undefined && this.quantity !== undefined;
  }

  get canSave(): boolean {
    return this.editable && this.items.length > 0 && (this.dirty || this.isNew);
  }

  get canSend(): boolean {
    return this.editable && this.items.length > 0;
  }

  get canReceive(): boolean {
    return this.status === 'enviado' && !this.saving;
  }
}
