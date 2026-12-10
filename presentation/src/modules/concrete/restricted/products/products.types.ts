/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Tipos que só o catálogo conhece: as linhas que a API devolve (o registro do domínio mais os nomes
 * e o estoque já resolvidos) e o andamento das tarefas lentas.
 */
import type { Category, Product, StockLevel } from '../../../../domain/index';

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

/** Fornecedor resumido (escolha na ficha do produto). */
export interface SupplierOption {
  id: number;
  name: string;
}

/** Andamento de uma tarefa lenta do servidor (`/tarefas/:id`). */
export interface TaskStatus<T> {
  id: number;
  kind: string;
  /** De 0 a 1. */
  progress: number;
  done: boolean;
  result?: T;
  error?: string;
}

/** Resultado da importação de planilha. */
export interface ImportResult {
  created: number;
  updated: number;
  errors: { line: number; message: string }[];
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
