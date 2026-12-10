/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos do estoque: o estoque da unidade, os movimentos (entrada, saída, ajuste) e o inventário.
 */
import type { StockLevel, StockMovement, StockRow } from 'petshop-contract';
import { HttpClient } from '../../../../infra/index';
import { queryString } from '../products/products.api';

export type { StockRow };

/** Tipo de movimento. */
export type MovementKind = StockMovement['kind'];

/** Acesso ao estoque. */
export class StockApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new StockApi();

  readonly #http = HttpClient.INSTANCE;

  /** O estoque da unidade (só os alertas, ou de uma categoria e descendentes). */
  levels(unitId: number, options: { alertsOnly?: boolean; category?: number | undefined } = {}): Promise<StockRow[]> {
    const qs = queryString({ unidade: unitId, alerta: options.alertsOnly ? 1 : undefined, categoria: options.category });
    return this.#http.request('GET', `/estoque${qs}`);
  }

  /** Os últimos movimentos da unidade (de um produto, ou todos). */
  movements(unitId: number, productId?: number): Promise<StockMovement[]> {
    return this.#http.request('GET', `/estoque/movimentos${queryString({ unidade: unitId, produto: productId })}`);
  }

  /** Lança um movimento; a quantidade do ajuste pode ser negativa. */
  move(unitId: number, productId: number, kind: MovementKind, quantity: number): Promise<StockLevel> {
    return this.#http.request('POST', '/estoque/movimentos', { unitId, productId, kind, quantity });
  }

  /** Aplica a contagem do inventário (ajusta o que divergir); devolve quantos foram ajustados. */
  count(unitId: number, counts: readonly { productId: number; quantity: number }[]): Promise<{ adjusted: number }> {
    return this.#http.request('POST', '/estoque/inventario', { unitId, counts });
  }
}
