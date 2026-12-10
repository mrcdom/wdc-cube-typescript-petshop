/*
 * Fornecedores (lote C): lista do servidor (busca e página do conceito, no endereço), ficha com
 * contatos e pedidos, e o pedido de compra (itens pelo seletor de produto, rascunho, envio, recebimento).
 */
import { ProductPickerScope } from 'petshop-frontend-presentation/components';
import { SupplierDetailScope, SupplierListScope, SupplierOrderScope } from 'petshop-frontend-presentation/suppliers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockProducts, mockSuppliers, queried } from './catalog.fixture';
import { screenOf, sessionOf, startPetshop } from './harness';

afterEach(() => vi.restoreAllMocks());

/** Texto com o espaço fixo da moeda (Intl) como espaço comum. */
const plain = (text: string) => text.replace(/\u00a0/g, ' ');

const start = (location: string) => startPetshop(location, { session: sessionOf('gerente') });

describe('lista de fornecedores', () => {
  it('partida a frio com busca e página; a página além da última volta à última', async () => {
    const api = mockSuppliers();
    const h = await start('/loja/fornecedores/lista?foa=casa&fob=9');
    const list = screenOf(h) as SupplierListScope;
    expect(list).toBeInstanceOf(SupplierListScope);
    expect(api.list).toHaveBeenCalledWith(queried({ q: 'casa', page: 8, size: 25 }));
    expect(h.history.token).toBe('/loja/fornecedores/lista?foa=casa&fob=4');
    expect(list.query.pageIndex).toBe(3);
    expect(list.rows[0]!.cnpj).toBe('11.222.333/0001-81');
    await list.onQuery({ ...list.query, pageIndex: 0 });
    list.onSyncSearch('ipê');
    await list.onSearch();
    await h.settle();
    expect(h.history.token).toBe('/loja/fornecedores/lista?foa=ip%C3%AA');
    h.release();
  });

  it('abre a ficha e volta na mesma página', async () => {
    mockSuppliers();
    const h = await start('/loja/fornecedores/lista?fob=2');
    await (screenOf(h) as SupplierListScope).onOpen(30);
    await h.settle();
    expect(h.history.token).toBe('/loja/fornecedores/ficha?fob=2&ffa=30');
    const detail = screenOf(h) as SupplierDetailScope;
    expect(detail.title).toBe('Fornecedor 30');
    expect(detail.summary).toBe('3 produtos · 1 pedido em aberto');
    await detail.onBack();
    await h.settle();
    expect(h.history.token).toBe('/loja/fornecedores/lista?fob=2');
    h.release();
  });
});

describe('ficha do fornecedor', () => {
  it('edita contatos e cadastro; CNPJ inválido segura a gravação', async () => {
    const api = mockSuppliers();
    const h = await start('/loja/fornecedores/ficha?ffa=7');
    const detail = screenOf(h) as SupplierDetailScope;
    await detail.onAddContact();
    await detail.onSave();
    expect(api.update).not.toHaveBeenCalled();
    expect(detail.contactsError).toBe('Todo contato precisa de nome.');
    const added = detail.contacts[1]!;
    await detail.onEditContact(added.key, 'name', 'Beto');
    await detail.onEditContact(added.key, 'phone', '(11) 3333-4444');
    detail.onSyncCnpj('11.222.333/0001-82');
    expect(detail.cnpjError).toBe('CNPJ inválido.');
    detail.onSyncCnpj('11.222.333/0001-81');
    await detail.onSave();
    await h.settle();
    expect(api.update).toHaveBeenCalledWith(
      expect.objectContaining({
        pathParams: { id: 7 },
        body: expect.objectContaining({ cnpj: '11222333000181', contacts: [expect.anything(), { name: 'Beto', phone: '1133334444', email: '' }] }),
      }),
    );
    expect(detail.dirty).toBe(false);
    h.release();
  });

  it('inclusão: gravar põe o id no endereço', async () => {
    mockSuppliers();
    const h = await start('/loja/fornecedores/ficha');
    const detail = screenOf(h) as SupplierDetailScope;
    expect(detail.heading).toBe('Novo fornecedor');
    detail.onSyncName('Pet Distribuidora');
    detail.onSyncCnpj('11222333000181');
    detail.onSyncLead('5');
    await detail.onSave();
    await h.settle();
    expect(h.history.token).toBe('/loja/fornecedores/ficha?ffa=81');
    h.release();
  });
});

describe('pedido de compra', () => {
  it('pedido novo: produtos do fornecedor pelo seletor, grava, envia e avisa a ficha', async () => {
    const api = mockSuppliers();
    const products = mockProducts();
    const h = await start('/loja/fornecedores/ficha/pedido?ffa=7');
    const order = h.scope.dialog as SupplierOrderScope;
    expect(order).toBeInstanceOf(SupplierOrderScope);
    expect(order.isNew).toBe(true);
    const picker = order.picker as ProductPickerScope;
    await picker.onSearch('');
    expect(products.list).toHaveBeenLastCalledWith(queried({ fornecedor: 7 }));
    await picker.onPick(2);
    order.onSyncQuantity('3');
    await order.onAddItem();
    await picker.onPick(2);
    order.onSyncQuantity('2');
    await order.onAddItem();
    expect(order.items).toEqual([{ productId: 2, sku: 'PC-00002', productName: 'Produto 2', quantity: 5, cost: 1200 }]);
    expect(plain(order.totalLabel)).toBe('5 unidades · R$ 60,00');
    const ordersBefore = api.orders.mock.calls.length;
    await order.onSend();
    await h.settle();
    expect(api.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({ pathParams: { id: 7 }, body: { unitId: 1, items: [{ productId: 2, quantity: 5, cost: 1200 }] } }),
    );
    expect(api.updateOrder).toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 7, pedido: 9 }, body: { status: 'enviado' } }));
    expect(h.history.token).toBe('/loja/fornecedores/ficha/pedido?ffa=7&fpa=9');
    expect(order.status).toBe('enviado');
    expect(order.editable).toBe(false);
    expect(api.orders.mock.calls.length).toBeGreaterThan(ordersBefore);
    h.release();
  });

  it('link colado num pedido em rascunho: itens do servidor; mudar a quantidade marca para gravar', async () => {
    const api = mockSuppliers();
    mockProducts();
    const h = await start('/loja/fornecedores/ficha/pedido?ffa=7&fpa=5');
    const order = h.scope.dialog as SupplierOrderScope;
    expect(order.number).toBe('PC-00005');
    expect(order.items).toHaveLength(1);
    await order.onSetQuantity(1, 10);
    expect(order.dirty).toBe(true);
    await order.onSave();
    await h.settle();
    expect(api.updateOrder).toHaveBeenCalledWith(
      expect.objectContaining({ pathParams: { id: 7, pedido: 5 }, body: { items: [{ productId: 1, quantity: 10, cost: 600 }] } }),
    );
    await order.onClose();
    await h.settle();
    expect(h.history.token).toBe('/loja/fornecedores/ficha?ffa=7');
    h.release();
  });

  it('pedido sem fornecedor no endereço vai à lista', async () => {
    mockSuppliers();
    const h = await start('/loja/fornecedores/ficha/pedido?fpa=5');
    expect(h.history.token.startsWith('/loja/fornecedores/lista')).toBe(true);
    h.release();
  });
});
