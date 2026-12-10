/*
 * Tutores (lote A): lista no servidor (filtros, ordem e página no endereço, do conceito), cadastro
 * num diálogo, ficha com abas, exclusão, e as regras 6, 16 e 17.
 */
import {
  CustomerDeleteScope,
  CustomerDetailScope,
  CustomerFormScope,
  CustomerHistoryTabScope,
  CustomerListScope,
  CustomerNewScope,
  CustomerPetsTabScope,
} from 'petshop-frontend-presentation/customers';
import { CustomerCreate, CustomerGet, CustomerQuery } from 'petshop-shared-api';
import { apiSession } from 'petshop-frontend-presentation/infra';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { drain, settleUntil, startWithApi, useInProcessApi, type InProcessApi } from './customers-pets.fixture';
import { holdAction, screenOf, type Harness } from './harness';

let server: InProcessApi;

beforeAll(() => {
  server = useInProcessApi();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const listOf = (h: Harness) => screenOf(h) as CustomerListScope;
const detailOf = (h: Harness) => screenOf(h) as CustomerDetailScope;

/** Um CPF válido a partir de 9 dígitos. */
function cpfFrom(base: string): string {
  const digits = base.split('').map(Number);
  const dv = (list: number[]) => {
    const sum = list.reduce((acc, d, i) => acc + d * (list.length + 1 - i), 0);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  const d1 = dv(digits);
  const d2 = dv([...digits, d1]);
  return `${base}${d1}${d2}`;
}

describe('lista de tutores', () => {
  it('partida a frio com filtros: a página vem do servidor e o endereço fica como veio', async () => {
    server = useInProcessApi();
    const h = await startWithApi('/loja/tutores/lista?cla=silva&clc=nome:desc&cld=ativos', server);
    const list = listOf(h);
    expect(list).toBeInstanceOf(CustomerListScope);
    expect(h.history.token).toBe('/loja/tutores/lista?cla=silva&clc=nome:desc&cld=ativos');
    expect(list.search).toBe('silva');
    expect(list.status).toBe('ativos');
    expect(list.loading).toBe(false);
    expect(list.total).toBeGreaterThan(0);
    expect(list.rows.length).toBeGreaterThan(0);
    expect(list.rows.every((row) => row.situation === 'ativo')).toBe(true);
    const names = list.rows.map((row) => row.name);
    expect(names).toEqual([...names].sort((a, b) => b.localeCompare(a, 'pt-BR', { sensitivity: 'base' })));
    expect(list.rows[0]!.cpfLabel).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
    h.release();
  });

  it('o endereço é entrada de fora: ordem, situação e página inválidas saem', async () => {
    const h = await startWithApi('/loja/tutores/lista?clc=senha:asc,nome:up&cld=todos&clb=-3', server);
    expect(h.history.token).toBe('/loja/tutores/lista');
    expect(listOf(h).rows.length).toBe(25);
    h.release();
  });

  it('página além da última: a lista segue a que o servidor serviu', async () => {
    const h = await startWithApi('/loja/tutores/lista?cla=silva&clb=999', server);
    const list = listOf(h);
    expect(list.page).toBeGreaterThan(1);
    expect(list.page).toBeLessThan(999);
    expect(h.history.token).toBe(`/loja/tutores/lista?cla=silva&clb=${list.page}`);
    h.release();
  });

  it('ordem e página da grade vão ao endereço, sem trocar de tela; nova ordem volta à página 1', async () => {
    const h = await startWithApi('/loja/tutores/lista', server);
    const list = listOf(h);
    await list.onQuery({ sort: [], page: 3 });
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/lista?clb=3');
    expect(listOf(h)).toBe(list);
    await list.onQuery({ sort: [{ field: 'saldo', desc: false }], page: 3 });
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/lista?clc=saldo:asc');
    expect(list.rows[0]!.balance).toBeLessThanOrEqual(list.rows[1]!.balance);
    // coluna fora da lista permitida é ignorada
    await list.onQuery({ sort: [{ field: 'email', desc: false }], page: 1 });
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/lista');
    h.release();
  });

  it('busca: a digitação espelha sem mexer no endereço; Enter aplica e volta à página 1', async () => {
    const h = await startWithApi('/loja/tutores/lista?clb=2', server);
    const list = listOf(h);
    list.onSyncSearch('  souza ');
    expect(list.searchText).toBe('  souza ');
    expect(h.history.token).toBe('/loja/tutores/lista?clb=2');
    await list.onSearch();
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/lista?cla=souza');
    expect(list.rows.every((row) => /souza/i.test(row.name) || row.email.includes('souza'))).toBe(true);
    await list.onStatus('devedores');
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/lista?cla=souza&cld=devedores');
    expect(list.rows.every((row) => row.balance < 0)).toBe(true);
    await list.onClearFilters();
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/lista');
    h.release();
  });

  it('regra 6: a resposta atrasada de uma busca antiga não passa por cima da nova', async () => {
    const h = await startWithApi('/loja/tutores/lista', server);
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
    expect(h.history.token).toBe('/loja/tutores/lista?cla=bruno');
    expect(list.rows.every((row) => /bruno/i.test(row.name) || /bruno/i.test(row.email))).toBe(true);
    h.release();
  });

  it('regra 16: recarregar a mesma página reaproveita as linhas (o mesmo objeto por tutor)', async () => {
    const h = await startWithApi('/loja/tutores/lista', server);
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
    const h = await startWithApi('/loja/tutores/lista?cla=lima', server);
    const list = listOf(h);
    const rows = list.rows;
    const loads = server.count('GET /tutores?');
    await list.onNew();
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/lista/novo?cla=lima');
    expect(h.scope.dialog).toBeInstanceOf(CustomerNewScope);
    await (h.scope.dialog as CustomerNewScope).onClose();
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/lista?cla=lima');
    expect(h.scope.dialog).toBeUndefined();
    expect(server.count('GET /tutores?')).toBe(loads);
    expect(listOf(h)).toBe(list);
    expect(list.rows).toBe(rows);
    h.release();
  });

  it('clicar numa linha abre a ficha com o cabeçalho já preenchido; voltar devolve a lista filtrada', async () => {
    const h = await startWithApi('/loja/tutores/lista?cla=silva&clb=2', server);
    const row = listOf(h).rows[0]!;
    await row.onOpen();
    await h.settle();
    const id = row.identity as number;
    expect(h.history.token).toBe(`/loja/tutores/ficha?cla=silva&clb=2&cfa=${id}`);
    const detail = detailOf(h);
    expect(detail.name).toBe(row.name); // veio da linha (atributo), antes da resposta
    await drain(h);
    await detail.onBack();
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/lista?cla=silva&clb=2');
    h.release();
  });
});

describe('cadastro de tutor', () => {
  it('acusa os obrigatórios ao salvar vazio e o CPF inválido ao digitar', async () => {
    const h = await startWithApi('/loja/tutores/lista/novo', server);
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
    expect(h.history.token).toBe('/loja/tutores/lista/novo');
    h.release();
  });

  it('o CEP completo busca o endereço; salvar leva à ficha do tutor novo, na aba de pets', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/loja/tutores/lista/novo', server);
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
    expect(h.history.token).toMatch(/^\/loja\/tutores\/ficha\?cfa=\d+&cfb=pets$/);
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
    const h = await startWithApi('/loja/tutores/lista/novo', server);
    const form = (h.scope.dialog as CustomerNewScope).form!;
    form.onSyncName('Outro Nome');
    form.onSyncCpf(existing.cpf);
    form.onSyncPhone('11988776655');
    await form.onSave();
    await drain(h);
    expect(form.error).toBe('Já existe um tutor com este CPF.');
    expect(h.history.token).toBe('/loja/tutores/lista/novo');
    expect(h.scope.alert).toBeUndefined();
    h.release();
  });
});

describe('ficha do tutor', () => {
  it('partida a frio: o cabeçalho vem da API; a aba é parâmetro (troca sem trocar de place)', async () => {
    const h = await startWithApi('/loja/tutores/ficha?cfa=7', server);
    const detail = detailOf(h);
    expect(detail.customer).toBe(7);
    expect(detail.name).not.toBe('');
    expect(detail.tab).toBe('dados');
    const form = detail.tabBody as CustomerFormScope;
    expect(form).toBeInstanceOf(CustomerFormScope);
    expect(form.name).toBe(detail.name);
    await detail.onSelectTab('historico');
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/ficha?cfa=7&cfb=historico');
    expect(detailOf(h)).toBe(detail);
    const history = detail.tabBody as CustomerHistoryTabScope;
    expect(history).toBeInstanceOf(CustomerHistoryTabScope);
    expect(history.loading).toBe(false);
    // voltar à aba de dados: a aba viva é a mesma (todas ficam), sem nova carga do tutor
    const gets = server.count('GET /tutores/7');
    await detail.onSelectTab('dados');
    await h.settle();
    expect(detail.tabBody).toBe(form);
    expect(h.history.token).toBe('/loja/tutores/ficha?cfa=7');
    expect(server.count('GET /tutores/7')).toBe(gets);
    h.release();
  });

  it('tutor inexistente: a ficha diz na tela, sem alerta', async () => {
    const h = await startWithApi('/loja/tutores/ficha?cfa=999999', server);
    expect(detailOf(h).error).toBe('Este tutor não existe (talvez tenha sido excluído).');
    expect(h.scope.alert).toBeUndefined();
    h.release();
  });

  it('salvar a aba Dados atualiza o cabeçalho no lugar', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/loja/tutores/ficha?cfa=12', server);
    const detail = detailOf(h);
    const form = detail.tabBody as CustomerFormScope;
    form.onSyncName('Nome Trocado da Silva');
    expect(form.dirty).toBe(true);
    await form.onSave();
    await drain(h);
    expect(form.dirty).toBe(false);
    expect(detail.name).toBe('Nome Trocado da Silva');
    expect(h.history.token).toBe('/loja/tutores/ficha?cfa=12');
    h.release();
  });

  it('excluir: tutor com histórico é recusado (409) no diálogo; cancelar volta sem recarregar', async () => {
    const h = await startWithApi('/loja/tutores/ficha?cfa=7', server);
    const detail = detailOf(h);
    await detail.onDelete();
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/ficha/excluir?cfa=7');
    const dialog = h.scope.dialog as CustomerDeleteScope;
    expect(dialog).toBeInstanceOf(CustomerDeleteScope);
    expect(dialog.name).toBe(detail.name);
    await dialog.onConfirm();
    await drain(h);
    expect(dialog.error).toMatch(/não pode ser excluído/);
    const gets = server.count('GET /tutores/7');
    await dialog.onClose();
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/ficha?cfa=7');
    expect(server.count('GET /tutores/7')).toBe(gets);
    h.release();
  });

  it('excluir por link colado: a pergunta traz o nome e os pets assim que a ficha carrega', async () => {
    const h = await startWithApi('/loja/tutores/ficha/excluir?cfa=7', server);
    await drain(h);
    const detail = detailOf(h);
    const dialog = h.scope.dialog as CustomerDeleteScope;
    expect(detail.name).not.toBe('');
    expect(dialog.name).toBe(detail.name);
    expect(dialog.petCount).toBe(detail.petCount);
    expect(dialog.question).toContain(detail.name);
    h.release();
  });

  it('outro tutor na mesma ficha (voltar no histórico): o aviso de falha do anterior não fica', async () => {
    const h = await startWithApi('/loja/tutores/ficha?cfa=999999', server);
    const detail = detailOf(h);
    expect(detail.error).toMatch(/não existe/);
    const hold = holdAction(CustomerGet);
    h.history.navigate('/loja/tutores/ficha?cfa=7');
    await settleUntil(h, () => hold.calls.length > 0);
    expect(detailOf(h)).toBe(detail);
    expect(detail.error).toBeUndefined(); // enquanto o tutor 7 carrega
    hold.calls[0]!.release();
    hold.restore();
    await drain(h);
    expect(detail.name).not.toBe('');
    h.release();
  });

  it('excluir um tutor sem histórico leva à lista', async () => {
    server = useInProcessApi(true);
    const created = await (async () => {
      await server.signIn();
      const outcome = await new CustomerCreate()
        .fields({
          name: 'Tutor Para Excluir',
          cpf: cpfFrom('111444777'),
          phones: ['11999990000'],
          email: '',
          cep: '',
          address: '',
          referredBy: null,
          marketing: false,
        })
        .run(apiSession());
      return outcome.customer;
    })();
    const h = await startWithApi(`/loja/tutores/ficha/excluir?cla=excluir&cfa=${created.id}`, server);
    const dialog = h.scope.dialog as CustomerDeleteScope;
    await dialog.onConfirm();
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/lista?cla=excluir');
    expect(listOf(h).total).toBe(0);
    h.release();
  });

  it('perfil sem escrita (veterinário) vê a ficha só para ler, sem excluir', async () => {
    const h = await startWithApi('/loja/tutores/ficha?cfa=7', server, 'carla');
    const detail = detailOf(h);
    expect(detail.canDelete).toBe(false);
    expect((detail.tabBody as CustomerFormScope).readOnly).toBe(true);
    h.release();
  });
});

describe('endereço (componente)', () => {
  it('lê e escreve a linha do cadastro', async () => {
    const { composeAddress, parseAddress } = await import('petshop-frontend-presentation/components');
    const parts = parseAddress('Rua das Flores, 120, apto 33 — Centro');
    expect(parts).toEqual({ street: 'Rua das Flores', number: '120', complement: 'apto 33', district: 'Centro' });
    expect(composeAddress(parts)).toBe('Rua das Flores, 120, apto 33 — Centro');
    expect(composeAddress({ street: 'Rua A', number: 's/n', complement: '', district: '' })).toBe('Rua A, s/n');
  });

  it('CEP fora das faixas: o campo acusa e a cidade fica vazia', async () => {
    const h = await startWithApi('/loja/tutores/lista/novo', server);
    const address = (h.scope.dialog as CustomerNewScope).form!.address!;
    address.onSyncCep('99999-999');
    await settleUntil(h, () => address.cepUnknown);
    expect(address.cepError).toMatch(/CEP não encontrado/);
    expect(address.city).toBe('');
    expect(h.scope.alert).toBeUndefined();
    h.release();
  });
});
