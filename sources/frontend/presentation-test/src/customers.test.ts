/*
 * Customers (batch A): list on the server (filters, order and page in the address, from the concept) and
 * registration in a dialog; rules 6, 16 and 17.
 */
import { CustomerDetailScope, CustomerFormScope, CustomerListScope, CustomerNewScope, CustomerPetsTabScope } from 'petshop-frontend-presentation/customers';
import { CustomerGet, CustomerQuery } from 'petshop-shared-api';
import { apiSession } from 'petshop-frontend-presentation/infra';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { drain, settleUntil, startWithApi, useInProcessApi, type InProcessApi } from './customers-pets.fixture';
import { holdAction, screenOf, type Harness } from './harness';
import { cpfFrom } from './customers-pets.fixture';

let server: InProcessApi;

beforeAll(() => {
  server = useInProcessApi();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const listOf = (h: Harness) => screenOf(h) as CustomerListScope;
const detailOf = (h: Harness) => screenOf(h) as CustomerDetailScope;
describe('customer list', () => {
  it('cold start with filters: the page comes from the server and the address stays as it came', async () => {
    server = useInProcessApi();
    const h = await startWithApi('/store/customers/list?cla=silva&clc=name:desc&cld=active', server);
    const list = listOf(h);
    expect(list).toBeInstanceOf(CustomerListScope);
    expect(h.history.token).toBe('/store/customers/list?cla=silva&clc=name:desc&cld=active');
    expect(list.search).toBe('silva');
    expect(list.status).toBe('active');
    expect(list.loading).toBe(false);
    expect(list.total).toBeGreaterThan(0);
    expect(list.rows.length).toBeGreaterThan(0);
    expect(list.rows.every((row) => row.situation === 'active')).toBe(true);
    const names = list.rows.map((row) => row.name);
    expect(names).toEqual([...names].sort((a, b) => b.localeCompare(a, 'pt-BR', { sensitivity: 'base' })));
    expect(list.rows[0]!.cpfLabel).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
    h.release();
  });

  it('the address is outside input: invalid order, situation and page are dropped', async () => {
    const h = await startWithApi('/store/customers/list?clc=bogus:asc,name:up&cld=bogus&clb=-3', server);
    expect(h.history.token).toBe('/store/customers/list');
    expect(listOf(h).rows.length).toBe(25);
    h.release();
  });

  it('page beyond the last: the list follows the one the server served', async () => {
    const h = await startWithApi('/store/customers/list?cla=silva&clb=999', server);
    const list = listOf(h);
    expect(list.page).toBeGreaterThan(1);
    expect(list.page).toBeLessThan(999);
    expect(h.history.token).toBe(`/store/customers/list?cla=silva&clb=${list.page}`);
    h.release();
  });

  it('grid order and page go to the address, without changing screen; a new order goes back to page 1', async () => {
    const h = await startWithApi('/store/customers/list', server);
    const list = listOf(h);
    await list.onQuery({ sort: [], page: 3 });
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list?clb=3');
    expect(listOf(h)).toBe(list);
    await list.onQuery({ sort: [{ field: 'balance', desc: false }], page: 3 });
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list?clc=balance:asc');
    expect(list.rows[0]!.balance).toBeLessThanOrEqual(list.rows[1]!.balance);
    // a column outside the allowed list is ignored
    await list.onQuery({ sort: [{ field: 'email', desc: false }], page: 1 });
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list');
    h.release();
  });

  it('search: typing mirrors without touching the address; Enter applies and goes back to page 1', async () => {
    const h = await startWithApi('/store/customers/list?clb=2', server);
    const list = listOf(h);
    list.onSyncSearch('  souza ');
    expect(list.searchText).toBe('  souza ');
    expect(h.history.token).toBe('/store/customers/list?clb=2');
    await list.onSearch();
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list?cla=souza');
    expect(list.rows.every((row) => /souza/i.test(row.name) || row.email.includes('souza'))).toBe(true);
    await list.onStatus('debtor');
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list?cla=souza&cld=debtor');
    expect(list.rows.every((row) => row.balance < 0)).toBe(true);
    await list.onClearFilters();
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list');
    h.release();
  });

  it('rule 6: the late response of an old search does not override the new one', async () => {
    const h = await startWithApi('/store/customers/list', server);
    const list = listOf(h);
    const hold = holdAction(CustomerQuery);
    list.onSyncSearch('ana');
    const first = list.onSearch();
    await h.settle();
    list.onSyncSearch('bruno');
    const second = list.onSearch();
    await h.settle();
    expect(hold.calls).toHaveLength(1); // the second waits for the first (one action at a time)
    hold.calls[0]!.release();
    await first;
    await h.settle();
    hold.calls[1]!.release();
    await second;
    hold.restore();
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list?cla=bruno');
    expect(list.rows.every((row) => /bruno/i.test(row.name) || /bruno/i.test(row.email))).toBe(true);
    h.release();
  });

  it('rule 16: reloading the same page reuses the rows (the same object per customer)', async () => {
    const h = await startWithApi('/store/customers/list', server);
    const presenter = (await import('wdc-cube-test')).presenterOf(h.app, (await import('petshop-frontend-presentation/customers')).CustomerListKeys.place);
    const list = listOf(h);
    const before = [...list.rows];
    await (presenter as unknown as { refresh(): Promise<void> }).refresh();
    await drain(h);
    expect(list.rows).not.toBe(before);
    expect(list.rows).toEqual(before);
    list.rows.forEach((row, i) => expect(row).toBe(before[i]));
    h.release();
  });

  it('rule 17: opening and cancelling the registration does not reload the list', async () => {
    const h = await startWithApi('/store/customers/list?cla=lima', server);
    const list = listOf(h);
    const rows = list.rows;
    const loads = server.count('GET /customers?');
    await list.onNew();
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list/new?cla=lima');
    expect(h.scope.dialog).toBeInstanceOf(CustomerNewScope);
    await (h.scope.dialog as CustomerNewScope).onClose();
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list?cla=lima');
    expect(h.scope.dialog).toBeUndefined();
    expect(server.count('GET /customers?')).toBe(loads);
    expect(listOf(h)).toBe(list);
    expect(list.rows).toBe(rows);
    h.release();
  });

  it('clicking a row opens the record with the header already filled; going back returns the filtered list', async () => {
    const h = await startWithApi('/store/customers/list?cla=silva&clb=2', server);
    const row = listOf(h).rows[0]!;
    await row.onOpen();
    await h.settle();
    const id = row.identity as number;
    expect(h.history.token).toBe(`/store/customers/detail?cla=silva&clb=2&cfa=${id}`);
    const detail = detailOf(h);
    expect(detail.name).toBe(row.name); // came from the row (attribute), before the response
    await drain(h);
    await detail.onBack();
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list?cla=silva&clb=2');
    h.release();
  });
});

describe('customer registration', () => {
  it('flags the required fields when saving empty and the invalid CPF when typing', async () => {
    const h = await startWithApi('/store/customers/list/new', server);
    const form = (h.scope.dialog as CustomerNewScope).form as CustomerFormScope;
    expect(form).toBeInstanceOf(CustomerFormScope);
    expect(form.unitId).toBe(1);
    // the unit select sends the unit's id; an id that is not among the session's units is ignored
    const other = form.units.find((unit) => unit.id !== 1)!;
    form.onSyncUnit(other.id);
    expect(form.unitId).toBe(other.id);
    form.onSyncUnit(999_999);
    expect(form.unitId).toBe(other.id);
    form.onSyncUnit(1);
    expect(form.unitId).toBe(1);
    expect(form.nameError).toBeUndefined();
    await form.onSave();
    await h.settle();
    expect(form.nameError).toBe('Informe o nome.');
    expect(form.cpfError).toBe('Informe o CPF.');
    expect(form.phoneError).toBe('Informe um telefone.');
    form.onSyncCpf('123.456.789-00');
    expect(form.cpf).toBe('12345678900');
    expect(form.cpfError).toBe('CPF inválido: confira os dígitos.');
    expect(h.history.token).toBe('/store/customers/list/new');
    h.release();
  });

  it("a complete CEP looks up the address; saving leads to the new customer's record, on the pets tab", async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/store/customers/list/new', server);
    const form = (h.scope.dialog as CustomerNewScope).form!;
    form.onSyncName('Helena Duarte Teste');
    form.onSyncCpf(cpfFrom('529982247'));
    form.onSyncPhone('(11) 98877-6655');
    form.onSyncEmail('helena@exemplo.com');
    form.onSyncMarketing(true);
    form.address!.onSyncCep('01310-100');
    await settleUntil(h, () => form.address!.city !== '');
    expect(form.address!.city).toBe('São Paulo');
    expect(form.address!.street).not.toBe('');
    form.address!.onSyncNumber('1500');
    form.address!.onSyncComplement('apto 42');
    await form.onSave();
    await drain(h);
    expect(h.history.token).toMatch(/^\/store\/customers\/detail\?cfa=\d+&cfb=pets$/);
    expect(h.scope.dialog).toBeUndefined();
    const detail = detailOf(h);
    expect(detail.name).toBe('Helena Duarte Teste');
    expect(detail.tabBody).toBeInstanceOf(CustomerPetsTabScope);
    const id = Number(/cfa=(\d+)/.exec(h.history.token)![1]);
    const saved = (await new CustomerGet({ id }).run(apiSession())).customer;
    expect(saved.address).toBe(`${form.address!.street}, 1500, apto 42 — ${form.address!.district}`);
    expect(saved.marketing).toBe(true);
    h.release();
  });

  it("CPF already registered: the server's refusal stays in the form, no alert", async () => {
    const existing = (await new CustomerQuery({ page: 0, size: 25 }).run(apiSession())).page.items[0]!;
    const h = await startWithApi('/store/customers/list/new', server);
    const form = (h.scope.dialog as CustomerNewScope).form!;
    form.onSyncName('Outro Nome');
    form.onSyncCpf(existing.cpf);
    form.onSyncPhone('11988776655');
    await form.onSave();
    await drain(h);
    expect(form.error).toBe('Já existe um tutor com este CPF.');
    expect(h.history.token).toBe('/store/customers/list/new');
    expect(h.scope.alert).toBeUndefined();
    h.release();
  });
});
