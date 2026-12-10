/*
 * As ações dos assuntos `sales` e `cash` de ponta a ponta: o cliente das ações (`petshop-shared-api`, transporte padrão
 * sobre `fetch`) contra o servidor da rodada (worker em memória, SQL, Nest). Confere os Outcomes (página, exportação,
 * tarefa do pagamento, recibo como arquivo) e os erros estruturados (`is` pela `reason`), no idioma da sessão.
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

/** Base própria: só os pedidos das ações vão à API em processo (o Nest em teste usa o `fetch` de verdade). */
const BASE = 'http://vendas.teste/api';

beforeEach(() => {
  let api: ReturnType<typeof testApi> | undefined;
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? (api ??= testApi()).handle(new Request(url.replace('http://vendas.teste', 'http://localhost'), init)) : realFetch(url, init),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function signIn(login = 'ana', locale = 'pt-BR'): Promise<Session> {
  const { session } = await new SessionCreate().login(login).password(DEMO_PASSWORD).run({ locale, baseUrl: BASE });
  return { token: session.token, locale, baseUrl: BASE };
}

/** A falha de uma execução (ou erro do teste, se não falhou). */
async function failureOf(run: Promise<unknown>): Promise<RestError> {
  const caught = await run.then(
    () => undefined,
    (error: unknown) => error,
  );
  if (!(caught instanceof RestError)) throw new Error(`esperava RestError, veio ${String(caught)}`);
  return caught;
}

/** Acompanha a tarefa até o fim. */
async function finished(session: Session, taskId: number): Promise<TaskStatus> {
  for (;;) {
    const { task } = await new TaskGet().id(taskId).run(session);
    if (task.done) return task;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

describe('sales por ações', () => {
  it('rascunho → itens → pagamento (tarefa) → recibo (arquivo); lista e exportação', async () => {
    const session = await signIn();
    const created = await new SaleCreate().unit(1).customer(null).run(session);
    expect(created.status).toBe(201);
    expect(created.sale).toMatchObject({ unitId: 1, status: 'rascunho', items: [] });
    const id = created.sale.id;

    const { sale: cart } = await new SaleGet().id(id).run(session);
    expect(cart.id).toBe(id);
    const services = (await (await fetch(`${BASE}/servicos`, { headers: { Authorization: `Bearer ${session.token}` } })).json()) as { id: number }[];
    const { sale: filled } = await new SaleUpdate()
      .id(id)
      .items([{ kind: 'servico', refId: services[0]!.id, quantity: 1, discount: 0 }])
      .run(session);
    expect(filled.items).toHaveLength(1);

    const paid = await new PaymentAuthorize()
      .id(id)
      .payments([{ method: 'pix', amount: filled.total, installments: 1 }])
      .run(session);
    expect(paid.status).toBe(202);
    const task = await finished(session, paid.taskId);
    expect(task).toMatchObject({ kind: 'pagamento', done: true, result: { saleId: id, status: 'paga' } });
    expect(task.error).toBeUndefined();

    const again = await failureOf(
      new PaymentAuthorize()
        .id(id)
        .payments([{ method: 'pix', amount: filled.total, installments: 1 }])
        .run(session),
    );
    expect(again.is(PaymentAuthorize.Errors.AlreadyClosed)).toBe(true);
    expect(again.reason).toBe('sales.already_closed');

    const { receipt } = await new SaleReceiptGet().id(id).run(session);
    expect(receipt.contentType).toContain('text/html');
    expect(await receipt.content.text()).toContain('Pix:');

    const { page } = await new SaleQuery().unit(1).period('30d').page(0, 25).run(session);
    expect(page.size).toBe(25);
    const { rows } = await new SaleExport()
      .unit(1)
      .period('30d')
      .sort([{ field: 'total', desc: true }])
      .run(session);
    expect(rows.total).toBe(page.total);
    expect(rows.sum).toBe(page.sum);
    for (let i = 1; i < rows.items.length; i++) expect(rows.items[i - 1]!.total).toBeGreaterThanOrEqual(rows.items[i]!.total);
  });

  it('erros estruturados com reason, no idioma da sessão', async () => {
    const session = await signIn();
    const missing = await failureOf(new SaleGet().id(999_999).run(session));
    expect(missing.is(SaleGet.Errors.NotFound)).toBe(true);
    expect(missing.toBody()).toMatchObject({ code: 'nao_encontrado', reason: 'sales.not_found' });

    const { sale } = await new SaleCreate().unit(1).run(session);
    const customer = await failureOf(new SaleUpdate().id(sale.id).customer(999_999).run(session));
    expect(customer.is(SaleUpdate.Errors.CustomerMissing)).toBe(true);
    const english = await failureOf(
      new SaleUpdate()
        .id(sale.id)
        .customer(999_999)
        .run({ ...session, locale: 'en-US' }),
    );
    expect(english.is(SaleUpdate.Errors.CustomerMissing)).toBe(true);
    expect(english.message).not.toBe(customer.message);

    const empty = await failureOf(new PaymentAuthorize().id(sale.id).payments([]).run(session));
    expect(empty.is(PaymentAuthorize.Errors.NoItems)).toBe(true);

    const { sale: cancelled } = await new SaleUpdate().id(sale.id).cancel().run(session);
    expect(cancelled.status).toBe('cancelada');
    const twice = await failureOf(new SaleUpdate().id(sale.id).cancel().run(session));
    expect(twice.is(SaleUpdate.Errors.AlreadyCancelled)).toBe(true);
    expect(twice.is(SaleUpdate.Errors.DraftOnly)).toBe(false); // mesmo estado e código, outra reason
  });
});

describe('cash por ações', () => {
  it('caixas: listar, ler, abrir repetido, sangria alta, fechamento com rascunho (vendas_em_rascunho) e force', async () => {
    const session = await signIn();
    const { registers } = await new CashRegisterQuery().unit(1).run(session);
    const open = registers.find((r) => r.closing === null)!;
    expect(open).toBeDefined();
    const { register } = await new CashRegisterGet().id(open.id).run(session);
    expect(register).toMatchObject({ id: open.id, unitId: 1 });
    const { registers: ofDay } = await new CashRegisterQuery().unit(1).date(open.date).run(session);
    expect(ofDay.map((r) => r.id)).toEqual([open.id]);

    const repeated = await failureOf(new CashRegisterCreate().unit(1).opening(1000).run(session));
    expect(repeated.is(CashRegisterCreate.Errors.AlreadyOpen)).toBe(true);
    expect(repeated.reason).toBe('cash.already_open');

    const high = await failureOf(
      new CashMovementCreate()
        .id(open.id)
        .kind('sangria')
        .amount(register.expected + 1)
        .run(session),
    );
    expect(high.is(CashMovementCreate.Errors.WithdrawalTooHigh)).toBe(true);
    const supply = await new CashMovementCreate().id(open.id).kind('suprimento').amount(1000).note('troco').run(session);
    expect(supply.status).toBe(201);
    expect(supply.register.expected).toBe(register.expected + 1000);

    await new SaleCreate().unit(1).run(session); // um rascunho no dia
    const drafts = await failureOf(new CashRegisterClose().id(open.id).counted(supply.register.expected).run(session));
    expect(drafts.is(CashRegisterClose.Errors.DraftSales)).toBe(true);
    expect(drafts.toBody()).toMatchObject({ code: 'vendas_em_rascunho', reason: 'cash.drafts_pending' });
    const closed = await new CashRegisterClose().id(open.id).counted(supply.register.expected).force(true).run(session);
    expect(closed.register).toMatchObject({ closing: supply.register.expected, difference: 0 });
    const twice = await failureOf(new CashRegisterClose().id(open.id).counted(0).force(true).run(session));
    expect(twice.is(CashRegisterClose.Errors.AlreadyClosed)).toBe(true);
  });
});
