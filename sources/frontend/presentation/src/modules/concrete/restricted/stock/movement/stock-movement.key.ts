/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/stock/movement` (Movimento de estoque): the place and the names it reads and writes.
 */
import { readChoice, readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { StockKeys } from '../stock.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'em';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Produto. */
  product: `${PREFIX}a`,
  /** Kind. */
  kind: `${PREFIX}b`,
} as const;

/** Valores de `kind` (tipo); o primeiro é o padrão. */
export const MOVEMENT_KINDS = ['in', 'out', 'adjustment'] as const;

/** Kind. */
export type MovementKind = (typeof MOVEMENT_KINDS)[number];

/** Keys of `/store/stock/movement`. */
export class StockMovementKeys extends StockKeys {
  static override readonly place = StockKeys.place.child('movement', async (app: RootPresenter) => {
    const { StockMovementPresenter } = await import('./stock-movement.presenter');
    return new StockMovementPresenter(app);
  });

  /** Produto: id positivo, ou `undefined`. */
  get product(): number | undefined {
    return readId(this._intent.getParameterAsString(P.product));
  }

  set product(value: number | undefined) {
    this._intent.setParameter(P.product, value);
  }

  /** Tipo: escolha fechada; o padrão (`in`) fica fora do endereço. */
  get kind(): MovementKind {
    return readChoice(this._intent.getParameterAsString(P.kind), MOVEMENT_KINDS) ?? MOVEMENT_KINDS[0];
  }

  set kind(value: MovementKind | undefined) {
    this._intent.setParameter(P.kind, value === MOVEMENT_KINDS[0] ? undefined : value);
  }
}
