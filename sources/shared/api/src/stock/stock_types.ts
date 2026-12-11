/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `stock` (recurso `/estoque`): o estoque de cada produto em cada unidade, os movimentos (entrada, saída,
 * ajuste), o inventário e os erros do assunto.
 */
import { restError, RestErrors } from '../rest_error';

/** Situação do estoque de um produto (na unidade ou somado). */
export type StockStatus = 'ok' | 'low' | 'out_of_stock';

/** Estoque de um produto numa unidade. */
export interface StockLevel {
  productId: number;
  unitId: number;
  quantity: number;
  minimum: number;
  batch: string;
  expires: string | null;
}

/** Movimento de estoque. */
export interface StockMovement {
  id: number;
  productId: number;
  unitId: number;
  kind: 'in' | 'out' | 'adjustment';
  quantity: number;
  at: string;
  userId: number;
}

/** Tipo de movimento. */
export type MovementKind = StockMovement['kind'];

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

/** O que se altera do estoque de um produto numa unidade (os campos ausentes ficam como estão). */
export interface StockLevelChanges {
  minimum?: number;
  batch?: string;
  /** Validade (data ISO) ou `null` (sem). */
  expires?: string | null;
}

/** Erros do assunto (os de validação de campo são o genérico `RestErrors.Validation`). */
export const StockErrors = {
  /** O produto não tem estoque na unidade. */
  NotFound: restError(404, 'nao_encontrado', 'stock.not_found', 'sem estoque do produto na unidade'),
  /** A saída deixaria o estoque negativo. */
  Short: restError(409, 'conflito', 'stock.short', 'estoque insuficiente'),
  /** Movimento de quantidade zero. */
  QuantityZero: restError(422, 'validacao', 'stock.quantity_zero', 'quantidade zero'),
  /** Contagem de inventário de um produto sem estoque na unidade. */
  NoStock: restError(422, 'validacao', 'stock.no_stock', 'produto sem estoque na unidade'),
  /** Campo inválido: genérico. */
  Invalid: RestErrors.Validation,
} as const;
