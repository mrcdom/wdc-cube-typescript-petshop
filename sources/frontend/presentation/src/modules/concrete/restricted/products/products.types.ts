/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Tipos do catálogo: as linhas que a API devolve (do contrato, reexportadas) e o fornecedor
 * resumido da ficha do produto.
 */
export type {
  CategoryRow,
  ImportResult,
  ProductDetail,
  ProductDraft,
  ProductLevel,
  ProductRow,
  StockStatus,
  TagRow,
  TaskStatus,
} from 'petshop-shared-api';

/** Fornecedor resumido (escolha na ficha do produto). */
export interface SupplierOption {
  id: number;
  name: string;
}
