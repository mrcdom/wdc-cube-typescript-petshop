/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `suppliers` (recurso `/fornecedores`): o fornecedor, os pedidos de compra, as linhas que a API devolve,
 * o que se grava e os erros do assunto.
 */
import { restError, RestErrors } from '../rest_types';

/** Fornecedor. */
export interface Supplier {
  id: number;
  name: string;
  cnpj: string;
  contacts: { name: string; phone: string; email: string }[];
  leadDays: number;
}

/** Pedido de compra. */
export interface PurchaseOrder {
  id: number;
  supplierId: number;
  unitId: number;
  status: 'rascunho' | 'enviado' | 'recebido';
  items: { productId: number; quantity: number; cost: number }[];
  createdAt: string;
}

/** Situação de um pedido. */
export type OrderStatus = PurchaseOrder['status'];

/** Item de pedido como se grava. */
export type OrderItemDraft = PurchaseOrder['items'][number];

/** Fornecedor na lista: com a contagem de produtos e de pedidos em aberto. */
export interface SupplierRow extends Supplier {
  productCount: number;
  openOrders: number;
}

/** Campos de um fornecedor novo (ou alterado). */
export type SupplierDraft = Omit<Supplier, 'id'>;

/** Item de pedido como a API devolve (com o nome do produto). */
export interface OrderItemRow {
  productId: number;
  quantity: number;
  /** Custo unitário, em centavos. */
  cost: number;
  productName: string;
  sku: string;
}

/** Pedido de compra como a API devolve (com o total). */
export interface OrderRow extends Omit<PurchaseOrder, 'items'> {
  items: OrderItemRow[];
  /** Centavos. */
  total: number;
}

/** Erros do assunto (os de validação genérica de campo são `RestErrors.Validation`). */
export const SupplierErrors = {
  /** O fornecedor não existe. */
  NotFound: restError(404, 'nao_encontrado', 'suppliers.not_found', 'fornecedor inexistente'),
  /** CNPJ com dígitos verificadores errados. */
  CnpjInvalid: restError(422, 'validacao', 'suppliers.cnpj_invalid', 'CNPJ inválido'),
  /** O CNPJ já é de outro fornecedor. */
  CnpjTaken: restError(409, 'conflito', 'suppliers.cnpj_taken', 'CNPJ de outro fornecedor'),
  /** O fornecedor tem produtos ou pedidos. */
  InUse: restError(409, 'conflito', 'suppliers.in_use', 'fornecedor com produtos ou pedidos'),
  /** O pedido não existe (ou é de outro fornecedor). */
  OrderNotFound: restError(404, 'nao_encontrado', 'suppliers.order_not_found', 'pedido inexistente'),
  /** Item de pedido com produto inexistente. */
  ProductMissing: restError(422, 'validacao', 'suppliers.product_missing', 'produto inexistente'),
  /** Item de pedido com produto de outro fornecedor. */
  ProductNotOfSupplier: restError(422, 'validacao', 'suppliers.product_not_of_supplier', 'produto de outro fornecedor'),
  /** A situação do pedido só anda para a frente. */
  OrderBack: restError(409, 'conflito', 'suppliers.order_back', 'situação voltando'),
  /** Os itens só mudam no rascunho. */
  OrderItems: restError(409, 'conflito', 'suppliers.order_items', 'itens fora do rascunho'),
  /** Campo inválido: genérico. */
  Invalid: RestErrors.Validation,
} as const;
