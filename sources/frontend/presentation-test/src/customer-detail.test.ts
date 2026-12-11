/*
 * Tutores (lote A): a ficha com abas, a exclusão e o componente de endereço.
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
describe('ficha do tutor', () => {
  it('partida a frio: o cabeçalho vem da API; a aba é parâmetro (troca sem trocar de place)', async () => {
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
    // voltar à aba de dados: a aba viva é a mesma (todas ficam), sem nova carga do tutor
    const gets = server.count('GET /customers/7');
    await detail.onSelectTab('data');
    await h.settle();
    expect(detail.tabBody).toBe(form);
    expect(h.history.token).toBe('/store/customers/detail?cfa=7');
    expect(server.count('GET /customers/7')).toBe(gets);
    h.release();
  });

  it('tutor inexistente: a ficha diz na tela, sem alerta', async () => {
    const h = await startWithApi('/store/customers/detail?cfa=999999', server);
    expect(detailOf(h).error).toBe('Este tutor não existe (talvez tenha sido excluído).');
    expect(h.scope.alert).toBeUndefined();
    h.release();
  });

  it('salvar a aba Dados atualiza o cabeçalho no lugar', async () => {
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

  it('excluir: tutor com histórico é recusado (409) no diálogo; cancelar volta sem recarregar', async () => {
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

  it('excluir por link colado: a pergunta traz o nome e os pets assim que a ficha carrega', async () => {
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

  it('outro tutor na mesma ficha (voltar no histórico): o aviso de falha do anterior não fica', async () => {
    const h = await startWithApi('/store/customers/detail?cfa=999999', server);
    const detail = detailOf(h);
    expect(detail.error).toMatch(/não existe/);
    const hold = holdAction(CustomerGet);
    h.history.navigate('/store/customers/detail?cfa=7');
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
    const h = await startWithApi(`/store/customers/detail/delete?cla=excluir&cfa=${created.id}`, server);
    const dialog = h.scope.dialog as CustomerDeleteScope;
    await dialog.onConfirm();
    await drain(h);
    expect(h.history.token).toBe('/store/customers/list?cla=excluir');
    expect(listOf(h).total).toBe(0);
    h.release();
  });

  it('perfil sem escrita (veterinário) vê a ficha só para ler, sem excluir', async () => {
    const h = await startWithApi('/store/customers/detail?cfa=7', server, 'carla');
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
