/*
 * Cash register: the day's register (open, withdrawal/top-up, close) and the closing wizard, with the
 * step in the address and the count kept in the browser (survives F5).
 */
import { CashMovementCreate, CashRegisterClose, CashRegisterCreate, CashRegisterQuery } from 'petshop-shared-api';
import { CashClosingScope, CashScope, CashWithdrawalScope, type CashSummary } from 'petshop-frontend-presentation/cash';
import { ApiError } from 'petshop-frontend-presentation/domain';
import type { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

/** Test double for sessionStorage (storage is not the DOM). */
class MemoryStorage {
  #items = new Map<string, string>();
  getItem(key: string) {
    return this.#items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.#items.set(key, value);
  }
  removeItem(key: string) {
    this.#items.delete(key);
  }
}

beforeEach(() => {
  (globalThis as { sessionStorage?: unknown }).sessionStorage = new MemoryStorage();
});
afterEach(() => {
  vi.restoreAllMocks();
  delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
});

const pad = (n: number) => String(n).padStart(2, '0');
const now = new Date();
const TODAY = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

function register(extra: Partial<CashSummary> = {}): CashSummary {
  return {
    id: 40,
    unitId: 1,
    date: TODAY,
    opening: 20000,
    movements: [{ kind: 'withdrawal', amount: 5000, at: `${TODAY}T12:00`, note: 'cofre' }],
    closing: null,
    difference: null,
    unitName: 'São Paulo',
    saleCount: 12,
    byMethod: { cash: 30000, pix: 20000, debit: 0, credit: 15000, on_account: 0 },
    cashSales: 30000,
    expected: 45000,
    ...extra,
  };
}

function mockList(day: CashSummary | null = register(), history: CashSummary[] = day ? [day] : []) {
  const list = vi.fn(async (_unit: number, date?: string): Promise<CashSummary[]> => (date ? (day && day.date === date ? [day] : []) : history));
  mockAction(CashRegisterQuery, async (action) => ({
    registers: await list(action.queryParams['unit'] as number, action.queryParams['date'] as string | undefined),
  }));
  return list;
}

async function start(location: string): Promise<Harness> {
  return startPetshop(location, { session: sessionOf('cashier') });
}

describe('cash register: the day', () => {
  it('cold start: today\'s open register, with the totals and the day\'s step', async () => {
    mockList();
    const h = await start('/store/cash');
    const cash = screenOf(h) as CashScope;
    expect(cash).toBeInstanceOf(CashScope);
    expect(h.history.token).toBe('/store/cash');
    expect(cash.status).toBe('open');
    expect(cash.stepIndex).toBe(1);
    expect(cash.expectedLabel).toBe('R$ 450,00');
    expect(cash.withdrawalsLabel).toBe('− R$ 50,00');
    expect(cash.receivedLabel).toBe('R$ 650,00');
    expect(cash.movements.map((line) => [line.kindLabel, line.amountLabel, line.note])).toEqual([['Sangria', '− R$ 50,00', 'cofre']]);
    expect(cash.canMove).toBe(true);
    expect(cash.dayLabel).toContain('(hoje)');
    h.release();
  });

  it('another day: goes to the address; the history leads to it; back to today drops the date', async () => {
    const old = register({ id: 30, date: '2026-11-20', closing: 45500, difference: 500 });
    const list = mockList(register(), [register(), old]);
    const h = await start('/store/cash');
    const cash = screenOf(h) as CashScope;
    expect(cash.history.map((line) => line.differenceLabel)).toEqual(['—', '+ R$ 5,00']);

    list.mockImplementation(async (_unit, date) => (date === '2026-11-20' ? [old] : date ? [register()] : [register(), old]));
    await cash.onSelectDate('2026-11-20');
    await h.settle();
    expect(h.history.token).toBe('/store/cash?cxa=2026-11-20');
    expect(cash.status).toBe('closed');
    expect(cash.canMove).toBe(false);
    expect(cash.differenceLabel).toBe('+ R$ 5,00');

    await cash.onSelectDate('2999-01-01'); // future: ignored
    await cash.onToday();
    await h.settle();
    expect(h.history.token).toBe('/store/cash');
    expect(cash.status).toBe('open');
    h.release();
  });

  it('the address is outside input: the future counts as today (no date in the address)', async () => {
    const list = mockList();
    const future = await start('/store/cash?cxa=2999-01-01');
    expect(future.history.token).toBe('/store/cash');
    expect((screenOf(future) as CashScope).isToday).toBe(true);
    expect(list).toHaveBeenLastCalledWith(1, TODAY);
    future.release();
  });

  it('no register today: open with the typed amount', async () => {
    const list = mockList(null, []);
    const open = mockAction(CashRegisterCreate, () => ({ register: register({ movements: [] }) }));
    const h = await start('/store/cash');
    const cash = screenOf(h) as CashScope;
    expect(cash.status).toBe('no_register');
    expect(cash.canOpen).toBe(true);
    cash.onSyncOpening('150.00');
    list.mockImplementation(async () => [register({ opening: 15000, movements: [] })]);
    await cash.onOpenRegister();
    await h.settle();
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ body: { unitId: 1, opening: 15000 } }));
    expect(cash.status).toBe('open');
    expect(cash.openingLabel).toBe('R$ 150,00');
    h.release();
  });
});

describe('cash register: withdrawal and top-up', () => {
  it('a withdrawal goes through the drawer ceiling; saving notifies the screen and closes', async () => {
    const list = mockList();
    const move = mockAction(CashMovementCreate, () => ({ register: register() }));
    const h = await start('/store/cash');
    const cash = screenOf(h) as CashScope;
    await cash.onMovement();
    await h.settle();
    expect(h.history.token).toBe('/store/cash/withdrawal');
    const dialog = h.scope.dialog as CashWithdrawalScope;
    expect(dialog).toBeInstanceOf(CashWithdrawalScope);
    expect(dialog.drawerLabel).toBe('Na gaveta agora: R$ 450,00');

    dialog.onSyncAmount('500,00');
    expect(dialog.amountError).toBe('A sangria passa do dinheiro na gaveta.');
    expect(dialog.canSave).toBe(false);
    await dialog.onSelectKind(1); // a top-up has no ceiling
    expect(dialog.canSave).toBe(true);
    await dialog.onSelectKind(0);
    dialog.onSyncAmount('100,00');
    dialog.onSyncNote('Depósito no banco');
    expect(dialog.afterLabel).toBe('Depois: R$ 350,00');
    const before = list.mock.calls.length;
    await dialog.onSave();
    await h.settle();
    expect(move).toHaveBeenCalledWith(
      expect.objectContaining({ pathParams: { id: 40 }, body: { kind: 'withdrawal', amount: 10000, note: 'Depósito no banco' } }),
    );
    expect(list.mock.calls.length).toBeGreaterThan(before); // the screen was notified
    expect(h.history.token).toBe('/store/cash');
    expect(h.scope.dialog).toBeUndefined();
    h.release();
  });

  it('cancelling changes nothing and does not redo the screen', async () => {
    const list = mockList();
    const h = await start('/store/cash/withdrawal');
    const calls = list.mock.calls.length;
    await (h.scope.dialog as CashWithdrawalScope).onClose();
    await h.settle();
    expect(h.history.token).toBe('/store/cash');
    expect(list.mock.calls.length).toBe(calls);
    h.release();
  });
});

describe('cash register: closing', () => {
  it('step in the address; a discrepancy acknowledged before moving on; F5 keeps the count', async () => {
    mockList();
    const h = await start('/store/cash/closing');
    const closing = h.scope.dialog as CashClosingScope;
    expect(closing).toBeInstanceOf(CashClosingScope);
    expect(closing.expectedLabel).toBe('R$ 450,00');

    closing.onSyncCount(0, '2'); // 2 × R$ 200
    closing.onSyncCount(4, '4'); // 4 × R$ 10
    expect(closing.counted).toBe(44000);
    expect(closing.differenceText).toBe('Falta R$ 10,00 na gaveta.');

    await closing.onGoStep(2);
    await h.settle();
    expect(h.history.token).toBe('/store/cash/closing?cza=2');
    await closing.onGoStep(4);
    await h.settle();
    expect(h.history.token).toBe('/store/cash/closing?cza=3');
    expect(closing.stepError).toBe('Confirme a divergência antes de seguir.');
    h.release();

    // F5 on step 3: the count comes back from the browser
    const again = await start('/store/cash/closing?cza=3');
    const restored = again.scope.dialog as CashClosingScope;
    expect(restored.step).toBe(3);
    expect(restored.counted).toBe(44000);
    await restored.onAcknowledge(true);
    await restored.onGoStep(4);
    await again.settle();
    expect(again.history.token).toBe('/store/cash/closing?cza=4');
    expect(restored.canConfirm).toBe(true);
    again.release();
  });

  it('open sales: the server asks for confirmation; with it, closes and notifies the screen', async () => {
    const list = mockList();
    const close = vi
      .fn<(id: unknown, counted: unknown, force: unknown) => Promise<CashSummary>>()
      .mockRejectedValueOnce(
        new ApiError(409, {
          code: 'draft_sales',
          reason: 'cash.drafts_pending',
          message: 'Há 1 venda(s) em rascunho; finalize-as ou envie "force": true.',
        }),
      )
      .mockResolvedValueOnce(register({ closing: 45000, difference: 0 }));
    mockAction(CashRegisterClose, async (action) => {
      const body = action.body as CashRegisterClose.Fields;
      return { register: await close(action.pathParams['id'], body.counted, body.force) };
    });
    const h = await start('/store/cash/closing?cza=4');
    const closing = h.scope.dialog as CashClosingScope;
    closing.onSyncCount(0, '2');
    closing.onSyncCount(3, '2'); // 2 × R$ 20 → R$ 440
    closing.onSyncCount(4, '1'); // + R$ 10 → R$ 450
    expect(closing.difference).toBe(0);

    await closing.onConfirm();
    await h.settle();
    expect(closing.draftsWarning).toContain('rascunho');
    expect(h.history.token).toBe('/store/cash/closing?cza=4');

    await closing.onForce(true);
    list.mockImplementation(async () => [register({ closing: 45000, difference: 0 })]);
    await closing.onConfirm();
    await h.settle();
    expect(close).toHaveBeenLastCalledWith(40, 45000, true);
    expect(h.history.token).toBe('/store/cash');
    expect((screenOf(h) as CashScope).status).toBe('closed');
    h.release();
  });

  it('with no open register, the wizard warns and closes nothing', async () => {
    mockList(register({ closing: 45000, difference: 0 }));
    const close = mockAction(CashRegisterClose, () => ({ register: register() }));
    const h = await start('/store/cash/closing');
    const closing = h.scope.dialog as CashClosingScope;
    expect(closing.error).toContain('Não há caixa aberto');
    await closing.onConfirm();
    expect(close).not.toHaveBeenCalled();
    h.release();
  });
});

describe('cash register: unit switch', () => {
  it('the screen reloads the new unit\'s register; the open closing returns to the screen', async () => {
    const list = mockList();
    const h = await start('/store/cash/closing?cza=2');
    expect(h.scope.dialog).toBeInstanceOf(CashClosingScope);
    const cash = screenOf(h);
    await (h.scope.body as RestrictedScope).onSelectUnit(2);
    await h.settle();
    expect(h.history.token).toBe('/store/cash?lja=2');
    expect(h.scope.dialog).toBeUndefined();
    expect(screenOf(h)).toBe(cash); // the same screen, reloaded
    expect(list).toHaveBeenCalledWith(2, expect.anything());
    h.release();
  });
});
