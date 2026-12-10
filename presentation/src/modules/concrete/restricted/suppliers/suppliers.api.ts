/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos de fornecedores e pedidos de compra.
 */
import type { OrderRow, Page, PurchaseOrder, SupplierDraft, SupplierRow } from 'petshop-contract';
import { HttpClient } from '../../../../infra/index';
import { queryString } from '../products/products.api';

export type { OrderItemRow, OrderRow, SupplierDraft, SupplierRow } from 'petshop-contract';

/** Situação de um pedido. */
export type OrderStatus = PurchaseOrder['status'];

/** Acesso aos fornecedores. */
export class SuppliersApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new SuppliersApi();

  readonly #http = HttpClient.INSTANCE;

  /** Uma página de fornecedores (`page` a partir de 0). */
  list(search: string | undefined, page: number, size: number): Promise<Page<SupplierRow>> {
    return this.#http.request('GET', `/fornecedores${queryString({ q: search, page, size })}`);
  }

  get(id: number): Promise<SupplierRow> {
    return this.#http.request('GET', `/fornecedores/${id}`);
  }

  create(draft: SupplierDraft): Promise<SupplierRow> {
    return this.#http.request('POST', '/fornecedores', draft);
  }

  update(id: number, draft: Partial<SupplierDraft>): Promise<SupplierRow> {
    return this.#http.request('PUT', `/fornecedores/${id}`, draft);
  }

  remove(id: number): Promise<void> {
    return this.#http.request('DELETE', `/fornecedores/${id}`);
  }

  /** Os pedidos do fornecedor, do mais novo ao mais antigo. */
  orders(supplierId: number): Promise<OrderRow[]> {
    return this.#http.request('GET', `/fornecedores/${supplierId}/pedidos`);
  }

  /** Cria um pedido em rascunho. */
  createOrder(supplierId: number, unitId: number, items: readonly { productId: number; quantity: number; cost: number }[]): Promise<PurchaseOrder> {
    return this.#http.request('POST', `/fornecedores/${supplierId}/pedidos`, { unitId, items });
  }

  /** Altera os itens (só no rascunho) e/ou a situação (só para a frente; "recebido" dá entrada no estoque). */
  updateOrder(
    supplierId: number,
    orderId: number,
    change: { status?: OrderStatus; items?: readonly { productId: number; quantity: number; cost: number }[] },
  ): Promise<PurchaseOrder> {
    return this.#http.request('PUT', `/fornecedores/${supplierId}/pedidos/${orderId}`, change);
  }
}
