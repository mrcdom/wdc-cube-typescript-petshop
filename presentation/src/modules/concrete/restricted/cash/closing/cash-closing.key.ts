/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/caixa/fechamento` (Fechamento do caixa): o place e os nomes que ele lê e escreve.
 */
import { readStep } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { CashKeys } from '../cash.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'cz';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Passo. */
  step: `${PREFIX}a`,
} as const;

/** Keys de `/loja/caixa/fechamento`. */
export class CashClosingKeys extends CashKeys {
  static override readonly place = CashKeys.place.child('fechamento', async (app: RootPresenter) => {
    const { CashClosingPresenter } = await import('./cash-closing.presenter');
    return new CashClosingPresenter(app);
  });

  /** Passo: passo de 1 ao máximo; o padrão (1) fica fora do endereço. */
  get step(): number {
    return readStep(this._intent.getParameterAsString(P.step), 4);
  }

  set step(value: number) {
    this._intent.setParameter(P.step, value > 1 ? value : undefined);
  }
}
