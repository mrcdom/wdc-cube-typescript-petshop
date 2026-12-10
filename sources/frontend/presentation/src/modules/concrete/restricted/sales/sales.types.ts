/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Formas das respostas do recurso `/vendas` (do contrato, reexportadas; o PDV e o caixa também as
 * usam), a consulta da lista e o vendedor.
 */
import type { PaymentMethod, SortTerm } from 'petshop-shared-api';

export type {
  SaleDetail,
  SaleItem,
  SaleItemDetail,
  SaleItemInput,
  SalePayment,
  SalesExport,
  SalesPage,
  SaleSummary,
  TaskStatus,
} from 'petshop-shared-api';

/** Consulta à lista de vendas. */
export interface SalesQuery {
  /** Unidade. */
  unitId: number;
  /** Período (código da API). */
  period: string;
  /** Vendedor. */
  sellerId?: number | undefined;
  /** Forma de pagamento. */
  method?: PaymentMethod | undefined;
  /** Página, a partir de 0. */
  page: number;
  /** Linhas por página. */
  size: number;
  /** Ordem. */
  sort: readonly SortTerm[];
}

/** Usuário que pode aparecer como vendedor. */
export interface Seller {
  id: number;
  name: string;
  profile: string;
  unitIds: number[];
}
