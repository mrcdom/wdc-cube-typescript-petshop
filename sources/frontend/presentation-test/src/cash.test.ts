/*
 * Caixa: o caixa do dia (abrir, sangria/suprimento, fechar) e o assistente de fechamento, com o
 * passo no endereço e a contagem guardada no navegador (sobrevive ao F5).
 */
import { CashMovementCreate, CashRegisterClose, CashRegisterCreate, CashRegisterQuery } from 'petshop-shared-api';
import { CashClosingScope, CashScope, CashWithdrawalScope, type CashSummary } from 'petshop-frontend-presentation/cash';
import { ApiError } from 'petshop-frontend-presentation/domain';
import type { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

/** Dublê do sessionStorage (o armazenamento não é o DOM). */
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
    registers: await list(action.queryParams['unidade'] as number, action.queryParams['data'] as string | undefined),
  }));
  return list;
}

async function start(location: string): Promise<Harness> {
  return startPetshop(location, { session: sessionOf('cashier') });
}

describe('caixa: o dia', () => {
  it('a frio: o caixa aberto de hoje, com os totais e o passo do dia', async () => {
    mockList();
    const h = await start('/loja/caixa');
    const cash = screenOf(h) as CashScope;
    expect(cash).toBeInstanceOf(CashScope);
    expect(h.history.token).toBe('/loja/caixa');
    expect(cash.status).toBe('aberto');
    expect(cash.stepIndex).toBe(1);
    expect(cash.expectedLabel).toBe('R$ 450,00');
    expect(cash.withdrawalsLabel).toBe('− R$ 50,00');
    expect(cash.receivedLabel).toBe('R$ 650,00');
    expect(cash.movements.map((line) => [line.kindLabel, line.amountLabel, line.note])).toEqual([['Sangria', '− R$ 50,00', 'cofre']]);
    expect(cash.canMove).toBe(true);
    expect(cash.dayLabel).toContain('(hoje)');
    h.release();
  });

  it('outro dia: vai ao endereço; o histórico leva a ele; voltar a hoje tira a data', async () => {
    const old = register({ id: 30, date: '2026-11-20', closing: 45500, difference: 500 });
    const list = mockList(register(), [register(), old]);
    const h = await start('/loja/caixa');
    const cash = screenOf(h) as CashScope;
    expect(cash.history.map((line) => line.differenceLabel)).toEqual(['—', '+ R$ 5,00']);

    list.mockImplementation(async (_unit, date) => (date === '2026-11-20' ? [old] : date ? [register()] : [register(), old]));
    await cash.onSelectDate('2026-11-20');
    await h.settle();
    expect(h.history.token).toBe('/loja/caixa?cxa=2026-11-20');
    expect(cash.status).toBe('fechado');
    expect(cash.canMove).toBe(false);
    expect(cash.differenceLabel).toBe('+ R$ 5,00');

    await cash.onSelectDate('2999-01-01'); // futuro: ignorado
    await cash.onToday();
    await h.settle();
    expect(h.history.token).toBe('/loja/caixa');
    expect(cash.status).toBe('aberto');
    h.release();
  });

  it('o endereço é entrada de fora: o futuro vale como hoje (sem data no endereço)', async () => {
    const list = mockList();
    const future = await start('/loja/caixa?cxa=2999-01-01');
    expect(future.history.token).toBe('/loja/caixa');
    expect((screenOf(future) as CashScope).isToday).toBe(true);
    expect(list).toHaveBeenLastCalledWith(1, TODAY);
    future.release();
  });

  it('sem caixa hoje: abrir com o valor digitado', async () => {
    const list = mockList(null, []);
    const open = mockAction(CashRegisterCreate, () => ({ register: register({ movements: [] }) }));
    const h = await start('/loja/caixa');
    const cash = screenOf(h) as CashScope;
    expect(cash.status).toBe('sem_caixa');
    expect(cash.canOpen).toBe(true);
    cash.onSyncOpening('150.00');
    list.mockImplementation(async () => [register({ opening: 15000, movements: [] })]);
    await cash.onOpenRegister();
    await h.settle();
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ body: { unitId: 1, opening: 15000 } }));
    expect(cash.status).toBe('aberto');
    expect(cash.openingLabel).toBe('R$ 150,00');
    h.release();
  });
});

describe('caixa: sangria e suprimento', () => {
  it('a sangria passa pelo teto da gaveta; salvar avisa a tela e fecha', async () => {
    const list = mockList();
    const move = mockAction(CashMovementCreate, () => ({ register: register() }));
    const h = await start('/loja/caixa');
    const cash = screenOf(h) as CashScope;
    await cash.onMovement();
    await h.settle();
    expect(h.history.token).toBe('/loja/caixa/sangria');
    const dialog = h.scope.dialog as CashWithdrawalScope;
    expect(dialog).toBeInstanceOf(CashWithdrawalScope);
    expect(dialog.drawerLabel).toBe('Na gaveta agora: R$ 450,00');

    dialog.onSyncAmount('500,00');
    expect(dialog.amountError).toBe('A sangria passa do dinheiro na gaveta.');
    expect(dialog.canSave).toBe(false);
    await dialog.onSelectKind(1); // suprimento não tem teto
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
    expect(list.mock.calls.length).toBeGreaterThan(before); // a tela foi avisada
    expect(h.history.token).toBe('/loja/caixa');
    expect(h.scope.dialog).toBeUndefined();
    h.release();
  });

  it('cancelar não muda nada nem refaz a tela', async () => {
    const list = mockList();
    const h = await start('/loja/caixa/sangria');
    const calls = list.mock.calls.length;
    await (h.scope.dialog as CashWithdrawalScope).onClose();
    await h.settle();
    expect(h.history.token).toBe('/loja/caixa');
    expect(list.mock.calls.length).toBe(calls);
    h.release();
  });
});

describe('caixa: fechamento', () => {
  it('passo no endereço; divergência reconhecida antes de seguir; F5 mantém a contagem', async () => {
    mockList();
    const h = await start('/loja/caixa/fechamento');
    const closing = h.scope.dialog as CashClosingScope;
    expect(closing).toBeInstanceOf(CashClosingScope);
    expect(closing.expectedLabel).toBe('R$ 450,00');

    closing.onSyncCount(0, '2'); // 2 × R$ 200
    closing.onSyncCount(4, '4'); // 4 × R$ 10
    expect(closing.counted).toBe(44000);
    expect(closing.differenceText).toBe('Falta R$ 10,00 na gaveta.');

    await closing.onGoStep(2);
    await h.settle();
    expect(h.history.token).toBe('/loja/caixa/fechamento?cza=2');
    await closing.onGoStep(4);
    await h.settle();
    expect(h.history.token).toBe('/loja/caixa/fechamento?cza=3');
    expect(closing.stepError).toBe('Confirme a divergência antes de seguir.');
    h.release();

    // F5 no passo 3: a contagem volta do navegador
    const again = await start('/loja/caixa/fechamento?cza=3');
    const restored = again.scope.dialog as CashClosingScope;
    expect(restored.step).toBe(3);
    expect(restored.counted).toBe(44000);
    await restored.onAcknowledge(true);
    await restored.onGoStep(4);
    await again.settle();
    expect(again.history.token).toBe('/loja/caixa/fechamento?cza=4');
    expect(restored.canConfirm).toBe(true);
    again.release();
  });

  it('vendas em aberto: o servidor pede confirmação; com ela, fecha e avisa a tela', async () => {
    const list = mockList();
    const close = vi
      .fn<(id: unknown, counted: unknown, force: unknown) => Promise<CashSummary>>()
      .mockRejectedValueOnce(
        new ApiError(409, {
          code: 'vendas_em_rascunho',
          reason: 'cash.drafts_pending',
          message: 'Há 1 venda(s) em rascunho; finalize-as ou envie "force": true.',
        }),
      )
      .mockResolvedValueOnce(register({ closing: 45000, difference: 0 }));
    mockAction(CashRegisterClose, async (action) => {
      const body = action.body as CashRegisterClose.Fields;
      return { register: await close(action.pathParams['id'], body.counted, body.force) };
    });
    const h = await start('/loja/caixa/fechamento?cza=4');
    const closing = h.scope.dialog as CashClosingScope;
    closing.onSyncCount(0, '2');
    closing.onSyncCount(3, '2'); // 2 × R$ 20 → R$ 440
    closing.onSyncCount(4, '1'); // + R$ 10 → R$ 450
    expect(closing.difference).toBe(0);

    await closing.onConfirm();
    await h.settle();
    expect(closing.draftsWarning).toContain('rascunho');
    expect(h.history.token).toBe('/loja/caixa/fechamento?cza=4');

    await closing.onForce(true);
    list.mockImplementation(async () => [register({ closing: 45000, difference: 0 })]);
    await closing.onConfirm();
    await h.settle();
    expect(close).toHaveBeenLastCalledWith(40, 45000, true);
    expect(h.history.token).toBe('/loja/caixa');
    expect((screenOf(h) as CashScope).status).toBe('fechado');
    h.release();
  });

  it('sem caixa aberto, o assistente avisa e não fecha nada', async () => {
    mockList(register({ closing: 45000, difference: 0 }));
    const close = mockAction(CashRegisterClose, () => ({ register: register() }));
    const h = await start('/loja/caixa/fechamento');
    const closing = h.scope.dialog as CashClosingScope;
    expect(closing.error).toContain('Não há caixa aberto');
    await closing.onConfirm();
    expect(close).not.toHaveBeenCalled();
    h.release();
  });
});

describe('caixa: troca de unidade', () => {
  it('a tela recarrega o caixa da unidade nova; o fechamento aberto volta à tela', async () => {
    const list = mockList();
    const h = await start('/loja/caixa/fechamento?cza=2');
    expect(h.scope.dialog).toBeInstanceOf(CashClosingScope);
    const cash = screenOf(h);
    await (h.scope.body as RestrictedScope).onSelectUnit(2);
    await h.settle();
    expect(h.history.token).toBe('/loja/caixa?lja=2');
    expect(h.scope.dialog).toBeUndefined();
    expect(screenOf(h)).toBe(cash); // a mesma tela, recarregada
    expect(list).toHaveBeenCalledWith(2, expect.anything());
    h.release();
  });
});
