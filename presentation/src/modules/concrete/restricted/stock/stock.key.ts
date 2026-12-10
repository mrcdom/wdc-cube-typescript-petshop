/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/estoque` (Estoque): o place e os nomes que ele lê e escreve.
 */
import { readChoice, readFlag } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import type { StockPresenter } from './stock.presenter';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'es';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Agrupar por. */
  groupBy: `${PREFIX}a`,
  /** Só alertas. */
  alertsOnly: `${PREFIX}b`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** A tela de estoque: os diálogos de cima a avisam depois de mudar o estoque (`refresh`). */
  screen: `${PREFIX}c`,
} as const;

/** Valores de `groupBy` (agrupar por). */
export const STOCK_GROUPINGS = ['categoria', 'fornecedor'] as const;

/** Agrupar por. */
export type StockGrouping = (typeof STOCK_GROUPINGS)[number];

/** Keys de `/loja/estoque`. */
export class StockKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('estoque', async (app: RootPresenter) => {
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
