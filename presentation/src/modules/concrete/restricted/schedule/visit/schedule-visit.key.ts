/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/agenda/atendimento` (Atendimento): o place e os nomes que ele lê e escreve.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import type { VisitRow } from '../schedule-query';
import { ScheduleKeys } from '../schedule.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'at';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Atendimento. */
  visit: `${PREFIX}a`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** O atendimento já em mãos (o cartão clicado); de um link colado, o diálogo busca pelo id. */
  row: `${PREFIX}b`,
} as const;

/** Keys de `/loja/agenda/atendimento`. */
export class ScheduleVisitKeys extends ScheduleKeys {
  static override readonly place = ScheduleKeys.place.child('atendimento', async (app: RootPresenter) => {
    const { ScheduleVisitPresenter } = await import('./schedule-visit.presenter');
    return new ScheduleVisitPresenter(app);
  });

  /** Atendimento: id positivo, ou `undefined`. */
  get visit(): number | undefined {
    return readId(this._intent.getParameterAsString(P.visit));
  }

  set visit(value: number | undefined) {
    this._intent.setParameter(P.visit, value);
  }

  /** O atendimento em mãos, se veio de um clique. */
  get row(): VisitRow | undefined {
    return this._intent.attributes.get(A.row) as VisitRow | undefined;
  }

  set row(value: VisitRow | undefined) {
    this._intent.attributes.set(A.row, value);
  }
}
