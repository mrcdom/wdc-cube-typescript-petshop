/*
 * Customers (batch A): the record with tabs, deletion and the address component.
 */
import {
  CustomerDeleteScope,
  CustomerDetailScope,
  CustomerFormScope,
  CustomerHistoryTabScope,
  CustomerListScope,
  CustomerNewScope,
} from 'petshop-frontend-presentation/customers';
import { CustomerCreate, CustomerGet } from 'petshop-shared-api';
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
describe('customer record', () => {
  it('cold start: the header comes from the API; the tab is a parameter (switches without changing place)', async () => {
    const h = await startWithApi('/store/customers/detail?cfa=7', server);
    const detail = detailOf(h);
    expect(detail.customer).toBe(7);
    expect(detail.name).not.toBe('');
    expect(detail.tab).toBe('data');
    const form = detail.tabBody as CustomerFormScope;
    expect(form).toBeInstanceOf(CustomerFormScope);
    expect(form.name).toBe(detail.name);
    await detail.onSelectTab('history');
    await drain(h);
    expect(h.history.token).toBe('/store/customers/detail?cfa=7&cfb=history');
    expect(detailOf(h)).toBe(detail);
    const history = detail.tabBody as CustomerHistoryTabScope;
    expect(history).toBeInstanceOf(CustomerHistoryTabScope);
    expect(history.loading).toBe(false);
    // back to the data tab: the live tab is the same one (all of them stay), with no new load of the customer
    const gets = server.count('GET /customers/7');
    await detail.onSelectTab('data');
    await h.settle();
    expect(detail.tabBody).toBe(form);
    expect(h.history.token).toBe('/store/customers/detail?cfa=7');
    expect(server.count('GET /customers/7')).toBe(gets);
    h.release();
  });

  it('nonexistent customer: the record says so on screen, no alert', async () => {
    const h = await startWithApi('/store/customers/detail?cfa=999999', server);
    expect(detailOf(h).error).toBe('Este tutor não existe (talvez tenha sido excluído).');
    expect(h.scope.alert).toBeUndefined();
    h.release();
  });

  it('saving the Data tab updates the header in place', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/store/customers/detail?cfa=12', server);
    const detail = detailOf(h);
    const form = detail.tabBody as CustomerFormScope;
    form.onSyncName('Nome Trocado da Silva');
    expect(form.dirty).toBe(true);
    await form.onSave();
    await drain(h);
    expect(form.dirty).toBe(false);
    expect(detail.name).toBe('Nome Trocado da Silva');
    expect(h.history.token).toBe('/store/customers/detail?cfa=12');
    h.release();
  });

  it('editing the address marks the Data tab (Save enabled) and saves the new address line', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/store/customers/detail?cfa=12', server);
    const form = detailOf(h).tabBody as CustomerFormScope;
    const address = form.address!;
    await settleUntil(h, () => !address.looking);
    expect(form.dirty).toBe(false);
    // the field echoing the value it shows is not a change
    address.onSyncNumber(address.number);
    address.onSyncComplement(address.complement);
    expect(form.dirty).toBe(false);
    address.onSyncNumber('4321');
    expect(form.dirty).toBe(true);
    await form.onSave();
    await drain(h);
    expect(form.dirty).toBe(false);
    const saved = (await new CustomerGet({ id: 12 }).run(apiSession())).customer;
    expect(
      saved.address
        .split(' — ')[0]!
        .split(',')
        .map((part) => part.trim())[1],
    ).toBe('4321');
    // the complement and the district mark it too
    address.onSyncComplement('fundos');
    expect(form.dirty).toBe(true);
    form.dirty = false;
    address.onSyncDistrict(`${address.district} Norte`);
    expect(form.dirty).toBe(true);
    // cancelling shows the stored customer again: clean
    await form.onCancel();
    await drain(h);
    expect(form.dirty).toBe(false);
    h.release();
  });

  it('delete: a customer with history is refused (409) in the dialog; cancel goes back without reloading', async () => {
    const h = await startWithApi('/store/customers/detail?cfa=7', server);
    const detail = detailOf(h);
    await detail.onDelete();
    await drain(h);
    expect(h.history.token).toBe('/store/customers/detail/delete?cfa=7');
    const dialog = h.scope.dialog as CustomerDeleteScope;
    expect(dialog).toBeInstanceOf(CustomerDeleteScope);
    expect(dialog.name).toBe(detail.name);
    await dialog.onConfirm();
    await drain(h);
    expect(dialog.error).toMatch(/não pode ser excluído/);
    const gets = server.count('GET /customers/7');
    await dialog.onClose();
    await drain(h);
    expect(h.history.token).toBe('/store/customers/detail?cfa=7');
    expect(server.count('GET /customers/7')).toBe(gets);
    h.release();
  });

  it('delete via pasted link: the question brings the name and the pets as soon as the record loads', async () => {
    const h = await startWithApi('/store/customers/detail/delete?cfa=7', server);
    await drain(h);
    const detail = detailOf(h);
    const dialog = h.scope.dialog as CustomerDeleteScope;
    expect(detail.name).not.toBe('');
    expect(dialog.name).toBe(detail.name);
    expect(dialog.petCount).toBe(detail.petCount);
    expect(dialog.question).toContain(detail.name);
    h.release();
  });

  it('another customer in the same record (back in history): the previous failure notice does not stay', async () => {
    const h = await startWithApi('/store/customers/detail?cfa=999999', server);
    const detail = detailOf(h);
    expect(detail.error).toMatch(/não existe/);
    const hold = holdAction(CustomerGet);
    h.history.navigate('/store/customers/detail?cfa=7');
    await settleUntil(h, () => hold.calls.length > 0);
    expect(detailOf(h)).toBe(detail);
    expect(detail.error).toBeUndefined(); // while customer 7 loads
    hold.calls[0]!.release();
    hold.restore();
    await drain(h);
    expect(detail.name).not.toBe('');
    h.release();
  });

  it('deleting a customer with no history leads to the list', async () => {
    server = useInProcessApi(true);
    const created = await (async () => {
      await server.signIn();
      const outcome = await new CustomerCreate({
        fields: {
          name: 'Tutor Para Excluir',
          cpf: cpfFrom('111444777'),
          phones: ['11999990000'],
          email: '',
          cep: '',
          address: '',
          referredBy: null,
          marketing: false,
        },
      }).run(apiSession());
      return outcome.customer;
    })();
    const h = await startWithApi(`/store/customers/detail/delete?cla=excluir&cfa=${created.id}`, server);
    const dialog = h.scope.dialog as CustomerDeleteScope;
    await dialog.onConfirm();
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list?cla=excluir');
    expect(listOf(h).total).toBe(0);
    h.release();
  });

  it('a profile without write access (veterinarian) sees the record read-only, without delete', async () => {
    const h = await startWithApi('/store/customers/detail?cfa=7', server, 'carla');
    const detail = detailOf(h);
    expect(detail.canDelete).toBe(false);
    expect((detail.tabBody as CustomerFormScope).readOnly).toBe(true);
    h.release();
  });
});

describe('address (component)', () => {
  it('reads and writes the registration line', async () => {
    const { composeAddress, parseAddress } = await import('petshop-frontend-presentation/components');
    const parts = parseAddress('Rua das Flores, 120, apto 33 — Centro');
    expect(parts).toEqual({ street: 'Rua das Flores', number: '120', complement: 'apto 33', district: 'Centro' });
    expect(composeAddress(parts)).toBe('Rua das Flores, 120, apto 33 — Centro');
    expect(composeAddress({ street: 'Rua A', number: 's/n', complement: '', district: '' })).toBe('Rua A, s/n');
  });

  it('CEP outside the ranges: the field flags it and the city stays empty', async () => {
    const h = await startWithApi('/store/customers/list/new', server);
    const address = (h.scope.dialog as CustomerNewScope).form!.address!;
    address.onSyncCep('99999-999');
    await settleUntil(h, () => address.cepUnknown);
    expect(address.cepError).toMatch(/CEP não encontrado/);
    expect(address.city).toBe('');
    expect(h.scope.alert).toBeUndefined();
    h.release();
  });
});
