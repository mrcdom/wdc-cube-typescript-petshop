/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A tabela de produtos: as colunas que o servidor ordena (a lista permitida do endereço nasce aqui,
 * junto das colunas) e a montagem das linhas da grade.
 */
import { formatMoney } from '../../../../domain/index';
import { formatQuantity, STOCK_STATUS_LABELS } from './catalog-format';
import type { ProductRow, StockStatus } from './products.types';

/** Campos que a grade de produtos ordena (os mesmos nomes da API). */
export const PRODUCT_SORT_FIELDS = ['sku', 'name', 'categoryName', 'price', 'cost', 'stock', 'supplierName', 'active'] as const;

/** Linha da grade de produtos: dados crus (para ordenar e somar) e textos prontos. */
export interface ProductGridRow {
  id: number;
  sku: string;
  name: string;
  categoryName: string;
  /** "Alimentação › Ração para cães". */
  categoryPath: string;
  supplierName: string;
  /** Centavos. */
  price: number;
  priceText: string;
  /** Centavos. */
  cost: number;
  stock: number;
  stockText: string;
  stockStatus: StockStatus;
  stockStatusLabel: string;
  active: boolean;
  imageUrl: string;
  tags: string;
}

/** A linha da grade para um produto. */
export function productGridRow(item: ProductRow, imageUrl: string): ProductGridRow {
  return {
    id: item.id,
    sku: item.sku,
    name: item.name,
    categoryName: item.categoryName,
    categoryPath: item.categoryPath.join(' › '),
    supplierName: item.supplierName,
    price: item.price,
    priceText: formatMoney(item.price),
    cost: item.cost,
    stock: item.stock,
    stockText: formatQuantity(item.stock),
    stockStatus: item.stockStatus,
    stockStatusLabel: STOCK_STATUS_LABELS[item.stockStatus],
    active: item.active,
    imageUrl,
    tags: item.tags.join(', '),
  };
}
