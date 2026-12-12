/*
 * The actions of the `sales` and `cash` subjects end to end: the actions client (`petshop-shared-api`, default
 * transport over `fetch`) against the run's server (SQL on PGlite or PostgreSQL, Nest). Checks the Outcomes (page, export,
 * payment task, receipt as a file) and the structured errors (`is` by `reason`), in the session's language.
 */
import {
  CashMovementCreate,
  CashRegisterClose,
  CashRegisterCreate,
  CashRegisterGet,
  CashRegisterQuery,
  DEMO_PASSWORD,
  PaymentAuthorize,
  RestError,
  SaleCreate,
  SaleExport,
  SaleGet,
  SaleQuery,
  SaleReceiptGet,
  SaleUpdate,
  SessionCreate,
  TaskGet,
  type Session,
  type TaskStatus,
} from 'petshop-shared-api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testApi } from '../support/helpers';

/** Own base: only the actions' requests go to the in-process API (Nest under test uses the real `fetch`). */
const BASE = 'http://sales.test/api';

beforeEach(() => {
  let api: ReturnType<typeof testApi> | undefined;
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? (api ??= testApi()).handle(new Request(url.replace('http://sales.test', 'http://localhost'), init)) : realFetch(url, init),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function signIn(login = 'ana', locale = 'pt-BR'): Promise<Session> {
  const { session } = await new SessionCreate({ fields: { login, password: DEMO_PASSWORD } }).run({ locale, baseUrl: BASE });
  return { token: session.token, locale, baseUrl: BASE };
}

/** The failure of a run (or a test error, if it did not fail). */
async function failureOf(run: Promise<unknown>): Promise<RestError> {
  const caught = await run.then(
    () => undefined,
    (error: unknown) => error,
  );
  if (!(caught instanceof RestError)) throw new Error(`expected RestError, got ${String(caught)}`);
  return caught;
}

/** Follows the task until it finishes. */
async function finished(session: Session, taskId: number): Promise<TaskStatus> {
  for (;;) {
    const { task } = await new TaskGet({ id: taskId }).run(session);
    if (task.done) return task;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

describe('sales via actions', () => {
  it('draft → items → payment (task) → receipt (file); list and export', async () => {
    const session = await signIn();
    const created = await new SaleCreate({ fields: { unitId: 1, customerId: null } }).run(session);
    expect(created.status).toBe(201);
    expect(created.sale).toMatchObject({ unitId: 1, status: 'draft', items: [] });
    const id = created.sale.id;

    const { sale: cart } = await new SaleGet({ id }).run(session);
    expect(cart.id).toBe(id);
    const services = (await (await fetch(`${BASE}/services`, { headers: { Authorization: `Bearer ${session.token}` } })).json()) as { id: number }[];
    const { sale: filled } = await new SaleUpdate({ id, fields: { items: [{ kind: 'service', refId: services[0]!.id, quantity: 1, discount: 0 }] } }).run(
      session,
    );
    expect(filled.items).toHaveLength(1);

    const paid = await new PaymentAuthorize({ id, fields: { payments: [{ method: 'pix', amount: filled.total, installments: 1 }] } }).run(session);
    expect(paid.status).toBe(202);
    const task = await finished(session, paid.taskId);
    expect(task).toMatchObject({ kind: 'payment', done: true, result: { saleId: id, status: 'paid' } });
    expect(task.error).toBeUndefined();

    const again = await failureOf(new PaymentAuthorize({ id, fields: { payments: [{ method: 'pix', amount: filled.total, installments: 1 }] } }).run(session));
    expect(again.is(PaymentAuthorize.Errors.AlreadyClosed)).toBe(true);
    expect(again.reason).toBe('sales.already_closed');

    const { receipt } = await new SaleReceiptGet({ id }).run(session);
    expect(receipt.contentType).toContain('text/html');
    expect(await receipt.content.text()).toContain('Pix:');

    const { page } = await new SaleQuery({ unit: 1, period: '30d', page: 0, size: 25 }).run(session);
    expect(page.size).toBe(25);
    const { rows } = await new SaleExport({ unit: 1, period: '30d', sort: [{ field: 'total', desc: true }] }).run(session);
    expect(rows.total).toBe(page.total);
    expect(rows.sum).toBe(page.sum);
    for (let i = 1; i < rows.items.length; i++) expect(rows.items[i - 1]!.total).toBeGreaterThanOrEqual(rows.items[i]!.total);
  });

  it('structured errors with reason, in the session language', async () => {
    const session = await signIn();
    const missing = await failureOf(new SaleGet({ id: 999_999 }).run(session));
    expect(missing.is(SaleGet.Errors.NotFound)).toBe(true);
    expect(missing.toBody()).toMatchObject({ code: 'not_found', reason: 'sales.not_found' });

    const { sale } = await new SaleCreate({ fields: { unitId: 1 } }).run(session);
    const customer = await failureOf(new SaleUpdate({ id: sale.id, fields: { customerId: 999_999 } }).run(session));
    expect(customer.is(SaleUpdate.Errors.CustomerMissing)).toBe(true);
    const english = await failureOf(new SaleUpdate({ id: sale.id, fields: { customerId: 999_999 } }).run({ ...session, locale: 'en-US' }));
    expect(english.is(SaleUpdate.Errors.CustomerMissing)).toBe(true);
    expect(english.message).not.toBe(customer.message);

    const empty = await failureOf(new PaymentAuthorize({ id: sale.id, fields: { payments: [] } }).run(session));
    expect(empty.is(PaymentAuthorize.Errors.NoItems)).toBe(true);

    const { sale: cancelled } = await new SaleUpdate({ id: sale.id, fields: { status: 'cancelled' } }).run(session);
    expect(cancelled.status).toBe('cancelled');
    const twice = await failureOf(new SaleUpdate({ id: sale.id, fields: { status: 'cancelled' } }).run(session));
    expect(twice.is(SaleUpdate.Errors.AlreadyCancelled)).toBe(true);
    expect(twice.is(SaleUpdate.Errors.DraftOnly)).toBe(false); // same status and code, another reason
  });
});

describe('cash via actions', () => {
  it('cash registers: list, read, repeated opening, withdrawal too high, closing with a draft (draft_sales) and force', async () => {
    const session = await signIn();
    const { registers } = await new CashRegisterQuery({ unit: 1 }).run(session);
    const open = registers.find((r) => r.closing === null)!;
    expect(open).toBeDefined();
    const { register } = await new CashRegisterGet({ id: open.id }).run(session);
    expect(register).toMatchObject({ id: open.id, unitId: 1 });
    const { registers: ofDay } = await new CashRegisterQuery({ unit: 1, date: open.date }).run(session);
    expect(ofDay.map((r) => r.id)).toEqual([open.id]);

    const repeated = await failureOf(new CashRegisterCreate({ fields: { unitId: 1, opening: 1000 } }).run(session));
    expect(repeated.is(CashRegisterCreate.Errors.AlreadyOpen)).toBe(true);
    expect(repeated.reason).toBe('cash.already_open');

    const high = await failureOf(new CashMovementCreate({ id: open.id, fields: { kind: 'withdrawal', amount: register.expected + 1 } }).run(session));
    expect(high.is(CashMovementCreate.Errors.WithdrawalTooHigh)).toBe(true);
    const supply = await new CashMovementCreate({ id: open.id, fields: { kind: 'top_up', amount: 1000, note: 'change' } }).run(session);
    expect(supply.status).toBe(201);
    expect(supply.register.expected).toBe(register.expected + 1000);

    await new SaleCreate({ fields: { unitId: 1 } }).run(session); // a draft on the day
    const drafts = await failureOf(new CashRegisterClose({ id: open.id, fields: { counted: supply.register.expected } }).run(session));
    expect(drafts.is(CashRegisterClose.Errors.DraftSales)).toBe(true);
    expect(drafts.toBody()).toMatchObject({ code: 'draft_sales', reason: 'cash.drafts_pending' });
    const closed = await new CashRegisterClose({ id: open.id, fields: { counted: supply.register.expected, force: true } }).run(session);
    expect(closed.register).toMatchObject({ closing: supply.register.expected, difference: 0 });
    const twice = await failureOf(new CashRegisterClose({ id: open.id, fields: { counted: 0, force: true } }).run(session));
    expect(twice.is(CashRegisterClose.Errors.AlreadyClosed)).toBe(true);
  });
});
