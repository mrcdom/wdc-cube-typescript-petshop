/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos do catálogo: produtos, categorias, tags, importação de planilha, estoque, fornecedores e
 * pedidos de compra. As linhas são o registro do domínio mais os nomes e o estoque já resolvidos.
 */
import type { Category, Product, PurchaseOrder, StockLevel, Supplier } from './model';

/** Situação do estoque de um produto (na unidade ou somado). */
export type StockStatus = 'ok' | 'baixo' | 'zerado';

/** Produto como a lista o recebe: com categoria, fornecedor e estoque da unidade. */
export interface ProductRow extends Product {
  categoryName: string;
  /** Caminho da raiz até a categoria do produto. */
  categoryPath: string[];
  supplierName: string;
  stock: number;
  minimum: number;
  stockStatus: StockStatus;
  /** Imagem gerada, relativa à base da API (`img/produto/1.svg`). */
  imageUrl: string;
}

/** Estoque de uma unidade, na ficha do produto. */
export interface ProductLevel extends StockLevel {
  unitName: string;
  status: StockStatus;
}

/** Produto na ficha: a linha e o estoque de cada unidade. */
export interface ProductDetail extends ProductRow {
  levels: ProductLevel[];
}

/** Campos que a ficha grava (inclusão e alteração). */
export interface ProductDraft {
  name: string;
  ean: string;
  categoryId: number;
  supplierId: number;
  tags: string[];
  /** Centavos. */
  price: number;
  /** Centavos. */
  cost: number;
  active: boolean;
}

/** Categoria com a contagem de produtos (dela e das descendentes). */
export interface CategoryRow extends Category {
  productCount: number;
}

/** Tag com o nome e a contagem de produtos. */
export interface TagRow {
  tag: string;
  label: string;
  count: number;
}

/** Resultado da importação de planilha. */
export interface ImportResult {
  created: number;
  updated: number;
  errors: { line: number; message: string }[];
}

/** Linha de estoque da unidade, com os dados do produto. */
export interface StockRow extends StockLevel {
  sku: string;
  productName: string;
  categoryId: number;
  categoryName: string;
  supplierId: number;
  supplierName: string;
  /** Centavos. */
  cost: number;
  /** Centavos. */
  price: number;
  /** Valor imobilizado (quantidade × custo), em centavos. */
  value: number;
  status: StockStatus;
}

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
