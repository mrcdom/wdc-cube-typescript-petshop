/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /cash-registers/:id/movements` no servidor: sangria (até o dinheiro esperado na gaveta) ou suprimento.
 */
import { CashMovementCreate } from 'petshop-shared-api';
import { fail, objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { int, oneOf, str } from '../../validate';
import { cashRow, findRegister } from './cash_mapping';

export class CashMovementCreateResource extends CashMovementCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<CashMovementCreate.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const { data } = caller;
    const { Errors } = CashMovementCreate;
    const register = await findRegister(caller, pathId(this.pathParams['id']));
    if (register.closing !== null) throw fail(Errors.AlreadyClosed, 'sales.registerAlreadyClosed');
    const body = objectBody(this.body);
    const kind = oneOf(body, 'kind', ['withdrawal', 'top_up'] as const, { label: 'Tipo' });
    const amount = int(body, 'amount', { label: 'Valor', min: 1, max: 10_000_000 });
    if (kind === 'withdrawal' && amount > (await cashRow(caller, register)).expected) throw fail(Errors.WithdrawalTooHigh, 'sales.withdrawalTooHigh');
    const note = str(body, 'note', { label: 'Observação', required: false, max: 200 }) ?? '';
    const saved = await data.cashRegisters.save({ ...register, movements: [...register.movements, { kind, amount, at: data.context.now(), note }] });
    return this.outcome({ register: await cashRow(caller, saved) }, 201);
  }
}
