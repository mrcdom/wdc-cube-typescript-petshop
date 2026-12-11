/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /cash-registers/:id/movements` on the server: withdrawal (up to the cash expected in the drawer) or top-up.
 */
import { CashMovementCreate } from 'petshop-shared-api';
import { fail, objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { int, oneOf, str } from '../../validate';
import type { CashRegister } from 'petshop-backend-domain';
import { cashRowById, cashRowOf, findRegister, movementsProjection } from './cash_mapping';

/** What a movement writes. */
const MOVEMENTS = (): CashRegister => ({ movements: movementsProjection() });

export class CashMovementCreateResource extends CashMovementCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<CashMovementCreate.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const { repo } = caller;
    const { Errors } = CashMovementCreate;
    const bean = await findRegister(caller, pathId(this.pathParams['id']));
    const register = cashRowOf(bean);
    if (register.closing !== null) throw fail(Errors.AlreadyClosed, 'sales.registerAlreadyClosed');
    const body = objectBody(this.body);
    const kind = oneOf(body, 'kind', ['withdrawal', 'top_up'] as const, { label: 'kind' });
    const amount = int(body, 'amount', { label: 'amount', min: 1, max: 10_000_000 });
    if (kind === 'withdrawal' && amount > register.expected) throw fail(Errors.WithdrawalTooHigh, 'sales.withdrawalTooHigh');
    const note = str(body, 'note', { label: 'remark', required: false, max: 200 }) ?? '';
    await repo.cashRegisters.update({ id: register.id, movements: [...register.movements, { kind, amount, at: repo.context.now(), note }] }, bean, MOVEMENTS());
    return this.outcome({ register: await cashRowById(caller, register.id) }, 201);
  }
}
