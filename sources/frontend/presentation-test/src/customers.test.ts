/*
 * Tutores (lote A): lista no servidor (filtros, ordem e página no endereço, do conceito) e cadastro
 * num diálogo; as regras 6, 16 e 17.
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
describe('lista de tutores', () => {
  it('partida a frio com filtros: a página vem do servidor e o endereço fica como veio', async () => {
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

  it('o endereço é entrada de fora: ordem, situação e página inválidas saem', async () => {
    const h = await startWithApi('/store/customers/list?clc=senha:asc,name:up&cld=todos&clb=-3', server);
    expect(h.history.token).toBe('/store/customers/list');
    expect(listOf(h).rows.length).toBe(25);
    h.release();
  });

  it('página além da última: a lista segue a que o servidor serviu', async () => {
    const h = await startWithApi('/store/customers/list?cla=silva&clb=999', server);
    const list = listOf(h);
    expect(list.page).toBeGreaterThan(1);
    expect(list.page).toBeLessThan(999);
    expect(h.history.token).toBe(`/store/customers/list?cla=silva&clb=${list.page}`);
    h.release();
  });

  it('ordem e página da grade vão ao endereço, sem trocar de tela; nova ordem volta à página 1', async () => {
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
    // coluna fora da lista permitida é ignorada
    await list.onQuery({ sort: [{ field: 'email', desc: false }], page: 1 });
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list');
    h.release();
  });

  it('busca: a digitação espelha sem mexer no endereço; Enter aplica e volta à página 1', async () => {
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

  it('regra 6: a resposta atrasada de uma busca antiga não passa por cima da nova', async () => {
    const h = await startWithApi('/store/customers/list', server);
    const list = listOf(h);
    const hold = holdAction(CustomerQuery);
    list.onSyncSearch('ana');
    const first = list.onSearch();
    await h.settle();
    list.onSyncSearch('bruno');
    const second = list.onSearch();
    await h.settle();
    expect(hold.calls).toHaveLength(1); // a segunda espera a vez da primeira (uma ação por vez)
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

  it('regra 16: recarregar a mesma página reaproveita as linhas (o mesmo objeto por tutor)', async () => {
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

  it('regra 17: abrir e cancelar o cadastro não recarrega a lista', async () => {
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

  it('clicar numa linha abre a ficha com o cabeçalho já preenchido; voltar devolve a lista filtrada', async () => {
    const h = await startWithApi('/store/customers/list?cla=silva&clb=2', server);
    const row = listOf(h).rows[0]!;
    await row.onOpen();
    await h.settle();
    const id = row.identity as number;
    expect(h.history.token).toBe(`/store/customers/detail?cla=silva&clb=2&cfa=${id}`);
    const detail = detailOf(h);
    expect(detail.name).toBe(row.name); // veio da linha (atributo), antes da resposta
    await drain(h);
    await detail.onBack();
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list?cla=silva&clb=2');
    h.release();
  });
});

describe('cadastro de tutor', () => {
  it('acusa os obrigatórios ao salvar vazio e o CPF inválido ao digitar', async () => {
    const h = await startWithApi('/store/customers/list/new', server);
    const form = (h.scope.dialog as CustomerNewScope).form as CustomerFormScope;
    expect(form).toBeInstanceOf(CustomerFormScope);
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

  it('o CEP completo busca o endereço; salvar leva à ficha do tutor novo, na aba de pets', async () => {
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
    const saved = (await new CustomerGet().id(id).run(apiSession())).customer;
    expect(saved.address).toBe(`${form.address!.street}, 1500, apto 42 — ${form.address!.district}`);
    expect(saved.marketing).toBe(true);
    h.release();
  });

  it('CPF já cadastrado: a recusa do servidor fica no formulário, sem alerta', async () => {
    const existing = (await new CustomerQuery().page(0).size(25).run(apiSession())).page.items[0]!;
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
