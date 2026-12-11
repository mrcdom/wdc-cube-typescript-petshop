/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/stock` (Estoque): the place and the names it reads and writes.
 */
import { readChoice, readFlag } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import type { StockPresenter } from './stock.presenter';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'es';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Agrupar por. */
  groupBy: `${PREFIX}a`,
  /** Só alertas. */
  alertsOnly: `${PREFIX}b`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** A tela de estoque: os diálogos de cima a avisam depois de mudar o estoque (`refresh`). */
  screen: `${PREFIX}c`,
} as const;

/** Valores de `groupBy` (agrupar por). */
export const STOCK_GROUPINGS = ['category', 'supplier'] as const;

/** Agrupar por. */
export type StockGrouping = (typeof STOCK_GROUPINGS)[number];

/** Keys of `/store/stock`. */
export class StockKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('stock', async (app: RootPresenter) => {
    const { StockPresenter } = await import('./stock.presenter');
    return new StockPresenter(app);
  });

  /** Agrupar por: escolha fechada. */
  get groupBy(): StockGrouping | undefined {
    return readChoice(this._intent.getParameterAsString(P.groupBy), STOCK_GROUPINGS);
  }

  set groupBy(value: StockGrouping | undefined) {
    this._intent.setParameter(P.groupBy, value);
  }

  /** Só alertas: marca lógica; desligada fica fora do endereço. */
  get alertsOnly(): boolean {
    return readFlag(this._intent.getParameterAsString(P.alertsOnly));
  }

  set alertsOnly(value: boolean) {
    this._intent.setParameter(P.alertsOnly, value ? 1 : undefined);
  }

  /** A tela de estoque (atributo), lida pelos diálogos de dentro. */
  get screen(): StockPresenter | undefined {
    return this._intent.attributes.get(A.screen) as StockPresenter | undefined;
  }

  set screen(value: StockPresenter | undefined) {
    this._intent.attributes.set(A.screen, value);
  }
}
