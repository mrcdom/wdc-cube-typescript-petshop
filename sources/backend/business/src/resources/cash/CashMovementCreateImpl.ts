/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /cash-registers/:id/movements` on the server: withdrawal (up to the cash expected in the drawer) or top-up.
 */
import { CashMovementCreate } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { int, oneOf, received, str } from '../../validate';
import type { CashRegister } from 'petshop-backend-domain';
import { cashRowById, cashRowOf, findRegister, movementsProjection } from './cash_mapping';

/** What a movement writes. */
const MOVEMENTS = (): CashRegister => ({ movements: movementsProjection() });

export class CashMovementCreateImpl extends ApiImpl<CashMovementCreate> {
  constructor() {
    super(CashMovementCreate);
  }

  async execute(action: CashMovementCreate, session: ServerSession): Promise<CashMovementCreate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const { repo } = caller;
    const { Errors } = CashMovementCreate;
    const bean = await findRegister(caller, action.id);
    const register = cashRowOf(bean);
    if (register.closing !== null) throw fail(Errors.AlreadyClosed, 'sales.registerAlreadyClosed');
    const body = received(action.fields);
    const kind = oneOf(body, 'kind', ['withdrawal', 'top_up'] as const, { label: 'kind' });
    const amount = int(body, 'amount', { label: 'amount', min: 1, max: 10_000_000 });
    if (kind === 'withdrawal' && amount > register.expected) throw fail(Errors.WithdrawalTooHigh, 'sales.withdrawalTooHigh');
    const note = str(body, 'note', { label: 'remark', required: false, max: 200 }) ?? '';
    await repo.cashRegisters.update({ id: register.id, movements: [...register.movements, { kind, amount, at: repo.context.now(), note }] }, bean, MOVEMENTS());
    return action.outcome({ register: await cashRowById(caller, register.id) }, 201);
  }
}
