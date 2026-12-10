/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/estoque/movimento` (Movimento de estoque): o place e os nomes que ele lê e escreve.
 */
import { readChoice, readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { StockKeys } from '../stock.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'em';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Produto. */
  product: `${PREFIX}a`,
  /** Tipo. */
  kind: `${PREFIX}b`,
} as const;

/** Valores de `kind` (tipo); o primeiro é o padrão. */
export const MOVEMENT_KINDS = ['entrada', 'saida', 'ajuste'] as const;

/** Tipo. */
export type MovementKind = (typeof MOVEMENT_KINDS)[number];


/** Keys de `/loja/estoque/movimento`. */
export class StockMovementKeys extends StockKeys {
  static override readonly place = StockKeys.place.child('movimento', async (app: RootPresenter) => {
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

  /** Tipo: escolha fechada; o padrão (`entrada`) fica fora do endereço. */
  get kind(): MovementKind {
    return readChoice(this._intent.getParameterAsString(P.kind), MOVEMENT_KINDS) ?? MOVEMENT_KINDS[0];
  }

  set kind(value: MovementKind | undefined) {
    this._intent.setParameter(P.kind, value === MOVEMENT_KINDS[0] ? undefined : value);
  }

}
