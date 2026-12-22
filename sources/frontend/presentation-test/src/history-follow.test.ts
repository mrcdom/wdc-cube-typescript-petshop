/*
 * The history when the application follows the browser (Back, Forward, an address typed or opened): the address the
 * screen normalises on arrival writes over the entry the browser is already on, so Back and Forward never land on the
 * raw address again nor lose the entries ahead. A save that flips to another place replaces the place it leaves. And
 * the afterCommit effects of a presenter a redirect leaves behind.
 */
import { CustomerDeleteScope, CustomerDetailScope, CustomerListScope, CustomerNewScope } from 'petshop-frontend-presentation/customers';
import { ScheduleNewScope, ScheduleScope } from 'petshop-frontend-presentation/schedule';
import { SupplierDetailPresenter } from 'petshop-frontend-presentation/suppliers';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockSuppliers } from './catalog.fixture';
import { cpfFrom, drain, settleUntil, startWithApi, useInProcessApi, type InProcessApi } from './customers-pets.fixture';
import { screenOf, sessionOf, startPetshop } from './harness';
import { DAY, serve, visit } from './schedule.fixture';

afterEach(() => vi.restoreAllMocks());

describe('history: the flip that follows the browser writes over its entry (#116)', () => {
  beforeEach(() => {
    serve([visit(1, `${DAY}T09:00`, `${DAY}T10:00`, 11)]);
  });

  it('opening at an address normalised on arrival: one entry, the normalised one', async () => {
    const h = await startPetshop('/store/schedule/new?ana=5&anb=7', { session: sessionOf() });
    expect((h.scope.dialog as ScheduleNewScope).step).toBe(2);
    expect(h.history.token).toBe('/store/schedule/new?ana=2&anb=7');
    expect(h.history.entries).toEqual(['/store/schedule/new?ana=2&anb=7']);
    h.release();
  });

  it('a raw address typed over the schedule: Back leaves it, Forward comes back to it, nothing ahead is lost', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf() });
    h.history.navigate('/store/schedule/new?ana=5&anb=7');
    await h.settle();
    expect(h.history.entries).toEqual([`/store/schedule?aga=${DAY}`, '/store/schedule/new?ana=2&anb=7']);

    h.history.back();
    await h.settle();
    expect(screenOf(h)).toBeInstanceOf(ScheduleScope);
    expect(h.scope.dialog).toBeUndefined();
    expect(h.history.ahead).toEqual(['/store/schedule/new?ana=2&anb=7']);

    h.history.forward();
    await h.settle();
    expect((h.scope.dialog as ScheduleNewScope).step).toBe(2);
    expect(h.history.entries).toEqual([`/store/schedule?aga=${DAY}`, '/store/schedule/new?ana=2&anb=7']);
    expect(h.history.ahead).toEqual([]);
    h.release();
  });
});

describe('history: a redirect on an address the browser is on writes over its entry', () => {
  let server: InProcessApi;
  beforeAll(() => {
    server = useInProcessApi();
  });

  it('the concept typed over the list redirects to the list: back to its entry, and Back and Forward do not stick', async () => {
    const h = await startWithApi('/store/customers/list', server);
    h.history.navigate('/store/customers');
    await h.settle();
    // the entry of the concept was never a state; the redirect lands on the screen it was typed on: back to its entry
    expect(screenOf(h)).toBeInstanceOf(CustomerListScope);
    expect(h.history.entries).toEqual(['/store/customers/list']);
    expect(h.history.ahead).toEqual([]);
    expect(h.history.allEntries).toEqual(['/store/customers/list', '/store/customers']);

    // Forward steps back over the entry typed
    h.history.forward();
    await h.settle();
    expect(screenOf(h)).toBeInstanceOf(CustomerListScope);
    expect(h.history.entries).toEqual(['/store/customers/list']);
    h.release();
  });

  it('a name the application does not know, typed over the list: the list as it was, back to its entry', async () => {
    const h = await startWithApi('/store/customers/list', server);
    const list = screenOf(h);
    h.history.navigate('/store/nowhere');
    await h.settle();
    expect(screenOf(h)).toBe(list);
    expect(h.history.entries).toEqual(['/store/customers/list']);
    expect(h.history.ahead).toEqual([]);
    h.release();
  });
});

describe('history: a flip that replaces the place it leaves', () => {
  let server: InProcessApi;

  it('a customer created: the record in place of the dialog, Back goes to the list and Forward to the record', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/store/customers/list', server);
    await (screenOf(h) as CustomerListScope).onNew();
    await h.settle();
    const form = (h.scope.dialog as CustomerNewScope).form!;
    form.onSyncName('Helena Duarte Teste');
    form.onSyncCpf(cpfFrom('529982247'));
    form.onSyncPhone('(11) 98877-6655');
    form.address!.onSyncCep('01310-100');
    await settleUntil(h, () => form.address!.city !== '');
    form.address!.onSyncNumber('1500');
    await form.onSave();
    await drain(h);
    expect(screenOf(h)).toBeInstanceOf(CustomerDetailScope);
    expect(h.history.entries).toHaveLength(2);
    expect(h.history.entries[0]).toBe('/store/customers/list');
    expect(h.history.entries[1]!.startsWith('/store/customers/detail?')).toBe(true);
    const record = h.history.entries[1];

    h.history.back();
    await h.settle();
    expect(screenOf(h)).toBeInstanceOf(CustomerListScope);
    expect(h.scope.dialog).toBeUndefined();

    h.history.forward();
    await h.settle();
    expect(screenOf(h)).toBeInstanceOf(CustomerDetailScope);
    expect(h.history.location).toBe(record);
    h.release();
  });
});

describe('history: tabs, a deletion and a dialog closed replace what they leave', () => {
  let server: InProcessApi;

  async function createCustomer(h: Awaited<ReturnType<typeof startWithApi>>, name: string, cpf: string) {
    await (screenOf(h) as CustomerListScope).onNew();
    await h.settle();
    const form = (h.scope.dialog as CustomerNewScope).form!;
    form.onSyncName(name);
    form.onSyncCpf(cpfFrom(cpf));
    form.onSyncPhone('(11) 98877-6655');
    form.address!.onSyncCep('01310-100');
    await settleUntil(h, () => form.address!.city !== '');
    form.address!.onSyncNumber('1500');
    await form.onSave();
    await drain(h);
  }

  it('record → tab → tab → delete → list: one entry for the record, and Back from the list leaves it', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/store/customers/list', server);
    await createCustomer(h, 'Otávio Prado Teste', '390533447');
    const detail = screenOf(h) as CustomerDetailScope;
    await detail.onSelectTab('data');
    await drain(h);
    await detail.onSelectTab('history');
    await drain(h);
    // the record is one entry, whatever tab it shows
    expect(h.history.entries).toHaveLength(2);
    expect(h.history.location).toContain('cfb=history');

    await detail.onDelete();
    await drain(h);
    expect(h.scope.dialog).toBeInstanceOf(CustomerDeleteScope);
    await (h.scope.dialog as CustomerDeleteScope).onConfirm();
    await drain(h);

    expect(screenOf(h)).toBeInstanceOf(CustomerListScope);
    expect(h.scope.dialog).toBeUndefined();
    expect(h.history.entries).toEqual(['/store/customers/list']);
    expect(h.history.ahead).toEqual([]);
    // Back leaves the list (here, the first entry); Forward reopens neither the record nor the dialog
    expect(() => h.history.back()).toThrow('There is no entry to go back to');
    h.history.forward();
    await h.settle();
    expect(screenOf(h)).toBeInstanceOf(CustomerListScope);
    expect(h.scope.dialog).toBeUndefined();
    h.release();
  });

  it('the new-customer dialog cancelled: Back leaves the list, and Forward does not reopen the dialog', async () => {
    server = useInProcessApi();
    const h = await startWithApi('/store/customers/list', server);
    await (screenOf(h) as CustomerListScope).onNew();
    await h.settle();
    expect(h.history.entries).toEqual(['/store/customers/list', '/store/customers/list/new']);

    await (h.scope.dialog as CustomerNewScope).onClose();
    await drain(h);

    expect(h.scope.dialog).toBeUndefined();
    expect(h.history.entries).toEqual(['/store/customers/list']);
    expect(() => h.history.back()).toThrow('There is no entry to go back to');
    h.history.forward();
    await h.settle();
    expect(h.scope.dialog).toBeUndefined();
    h.release();
  });

  it('the delete dialog cancelled: back on the record, one entry for it', async () => {
    server = useInProcessApi();
    const h = await startWithApi('/store/customers/list', server);
    await (screenOf(h) as CustomerListScope).rows[0]!.onOpen();
    await drain(h);
    await (screenOf(h) as CustomerDetailScope).onDelete();
    await drain(h);
    await (h.scope.dialog as CustomerDeleteScope).onClose();
    await drain(h);

    expect(screenOf(h)).toBeInstanceOf(CustomerDetailScope);
    expect(h.history.entries).toHaveLength(2);
    h.history.back();
    await h.settle();
    expect(screenOf(h)).toBeInstanceOf(CustomerListScope);
    h.release();
  });
});

describe('afterCommit belongs to its presenter (#117)', () => {
  it('an order without a supplier: the record the redirect leaves behind does not run its load', async () => {
    mockSuppliers();
    const load = vi.spyOn(SupplierDetailPresenter.prototype as unknown as { load: (id?: number) => void }, 'load');
    const h = await startPetshop('/store/suppliers/detail/order?fpa=5', { session: sessionOf('manager') });
    expect(h.history.token.startsWith('/store/suppliers/list')).toBe(true);
    expect(load).not.toHaveBeenCalled();
    h.release();
  });
});
