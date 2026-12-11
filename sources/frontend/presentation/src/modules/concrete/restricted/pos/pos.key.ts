/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/store/pos` (PDV): o place e os nomes que ele lê e escreve.
 */
import { readId } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import type { PosPresenter } from './pos.presenter';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'pv';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Venda em rascunho (o carrinho vive no servidor: o número basta para reabri-lo). */
  sale: `${PREFIX}a`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** A tela do PDV: o pagamento a avisa quando a venda é paga (`paid`). */
  screen: `${PREFIX}b`,
} as const;

/** Keys de `/store/pos`. */
export class PosKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('pos', async (app: RootPresenter) => {
    const { PosPresenter } = await import('./pos.presenter');
    return new PosPresenter(app);
  });

  /** Venda em rascunho: id positivo, ou `undefined`. */
  get sale(): number | undefined {
    return readId(this._intent.getParameterAsString(P.sale));
  }

  set sale(value: number | undefined) {
    this._intent.setParameter(P.sale, value);
  }

  /** A tela do PDV (presente enquanto ela está no caminho). */
  get posScreen(): PosPresenter | undefined {
    return this._intent.attributes.get(A.screen) as PosPresenter | undefined;
  }

  set posScreen(value: PosPresenter | undefined) {
    this._intent.attributes.set(A.screen, value);
  }
}
