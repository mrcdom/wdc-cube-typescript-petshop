/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store`: a área restrita (guarda de sessão e casca da loja).
 */
import { readId, readStep } from '../../../domain/index';
import type { RootPresenter } from '../../root.presenter';
import { RootKeys } from '../../root.key';
import type { RestrictedPresenter } from './restricted.presenter';
import { TOUR_PAGE_COUNT } from './tour/tour.scope';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'lj';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Unidade em que se trabalha (validada contra as unidades da sessão pelo presenter). */
  unit: `${PREFIX}a`,
  /** Página do tour aberto (diálogo da casca, sobre qualquer tela); ausente = fechado. */
  tour: `${PREFIX}c`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** A casca (guarda): as telas de dentro a acham por aqui para `allowEntry`. */
  owner: `${PREFIX}b`,
} as const;

/** Keys de `/store`. */
export class RestrictedKeys extends RootKeys {
  static override readonly place = RootKeys.place.child('store', async (app: RootPresenter) => {
    const { RestrictedPresenter } = await import('./restricted.presenter');
    return new RestrictedPresenter(app);
  });

  /** Unidade: id positivo, ou `undefined` (a padrão do usuário fica fora do endereço). */
  get unit(): number | undefined {
    return readId(this._intent.getParameterAsString(P.unit));
  }

  set unit(value: number | undefined) {
    this._intent.setParameter(P.unit, value);
  }

  /** Página do tour aberto (de 1 ao máximo), ou `undefined` com o tour fechado. */
  get tour(): number | undefined {
    const raw = this._intent.getParameterAsString(P.tour);
    return raw === undefined ? undefined : readStep(raw, TOUR_PAGE_COUNT);
  }

  set tour(value: number | undefined) {
    this._intent.setParameter(P.tour, value);
  }

  /** A casca, dona da sessão na área. */
  get owner(): RestrictedPresenter | undefined {
    return this._intent.attributes.get(A.owner) as RestrictedPresenter | undefined;
  }

  set owner(value: RestrictedPresenter | undefined) {
    this._intent.attributes.set(A.owner, value);
  }
}
