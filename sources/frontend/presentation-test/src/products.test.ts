/*
 * Produtos (lote C): lista do servidor no modo controlado (filtros, ordem e página no endereço, do
 * conceito), guarda de leitura (R10), corrida de respostas (R6) e a ficha com abas.
 */
import { ProductDetailScope, ProductImportScope, ProductListScope } from 'petshop-frontend-presentation/products';
import { ApiError } from 'petshop-frontend-presentation/domain';
import { ProductCreate, ProductGet, ProductQuery, ProductUpdate } from 'petshop-shared-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockProducts, productDetail, queried } from './catalog.fixture';
import { holdAction, mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

afterEach(() => vi.restoreAllMocks());

const start = (location: string) => startPetshop(location, { session: sessionOf('manager') });
const listOf = (h: Harness) => screenOf(h) as ProductListScope;

describe('lista de produtos', () => {
  it('partida a frio com filtros: consulta ao servidor e o endereço como veio', async () => {
    const api = mockProducts();
    const h = await start('/loja/produtos/lista?pra=racao&prb=2&prc=caes,premium&prd=10..80&pre=alert&prf=2&prh=price:desc');
    const list = listOf(h);
    expect(list).toBeInstanceOf(ProductListScope);
    expect(h.history.token).toBe('/loja/produtos/lista?pra=racao&prb=2&prc=caes,premium&prd=10..80&pre=alert&prf=2&prh=price:desc');
    expect(api.list).toHaveBeenCalledWith(
      queried({ q: 'racao', categoria: 2, tags: 'caes,premium', preco: '10..80', estoque: 'alert', page: 1, size: 25, sort: 'price:desc', unidade: 1 }),
    );
    expect(list.total).toBe(60);
    expect(list.rows).toHaveLength(25);
    expect(list.query).toMatchObject({ pageIndex: 1, pageSize: 25, sorting: [{ id: 'price', desc: true }] });
    expect(list.categoryLabel).toBe('Alimentação › Ração para cães');
    expect(list.activeFilters.map((f) => f.id)).toEqual(['busca', 'categoria', 'tag:caes', 'tag:premium', 'preco', 'estoque']);
    expect(list.hasAdvancedFilters).toBe(true);
    h.release();
  });

  it('ordem inválida, situação desconhecida e tamanho fora da lista saem do endereço (R10)', async () => {
    const api = mockProducts();
    const h = await start('/loja/produtos/lista?prh=bogus:asc,price:desc,name:up&pre=xyz&prg=7');
    expect(h.history.token).toBe('/loja/produtos/lista?prh=price:desc');
    expect(api.list).toHaveBeenLastCalledWith(queried({ sort: 'price:desc', estoque: undefined, size: 25 }));
    h.release();
  });

  it('faixa de preço do endereço fica nos limites do filtro; a inteira sai (R10)', async () => {
    const api = mockProducts();
    let h = await start('/loja/produtos/lista?prd=0..600');
    expect(h.history.token).toBe('/loja/produtos/lista');
    expect(listOf(h).activeFilters).toEqual([]);
    h.release();
    h = await start('/loja/produtos/lista?prd=500..900');
    expect(h.history.token).toBe('/loja/produtos/lista?prd=500..600');
    expect(api.list).toHaveBeenLastCalledWith(queried({ preco: '500..600' }));
    expect(listOf(h).priceShownLabel.replace(/\u00a0/g, ' ')).toBe('R$ 500,00 a R$ 600,00');
    h.release();
    h = await start('/loja/produtos/lista?prd=700..900');
    expect(h.history.token).toBe('/loja/produtos/lista');
    h.release();
  });

  it('abrir e fechar a importação não apaga a busca digitada e ainda não aplicada', async () => {
    mockProducts();
    const h = await start('/loja/produtos/lista?pra=racao');
    const list = listOf(h);
    list.onSyncSearch('osso');
    await list.onImport();
    await h.settle();
    expect(h.scope.dialog).toBeInstanceOf(ProductImportScope);
    expect(list.searchText).toBe('osso');
    await (h.scope.dialog as ProductImportScope).onClose();
    await h.settle();
    expect(listOf(h)).toBe(list);
    expect(list.searchText).toBe('osso');
    expect(h.history.token).toBe('/loja/produtos/lista?pra=racao');
    // aplicar e tirar a busca reescrevem o campo
    await list.onRemoveFilter('busca');
    await h.settle();
    expect(list.searchText).toBe('');
    h.release();
  });

  it('página além da última: o servidor dá a última e o endereço acompanha', async () => {
    mockProducts(60);
    const h = await start('/loja/produtos/lista?prf=99');
    expect(listOf(h).query.pageIndex).toBe(2);
    expect(h.history.token).toBe('/loja/produtos/lista?prf=3');
    h.release();
  });

  it('a grade pede outra ordem: volta à primeira página e o endereço muda, sem flip', async () => {
    const api = mockProducts();
    const h = await start('/loja/produtos/lista?prf=2');
    const list = listOf(h);
    await list.onQuery({
      ...list.query,
      sorting: [
        { id: 'stock', desc: false },
        { id: 'imagem', desc: true },
      ],
    });
    await h.settle();
    expect(h.history.token).toBe('/loja/produtos/lista?prh=stock:asc');
    expect(listOf(h)).toBe(list);
    expect(api.list).toHaveBeenLastCalledWith(queried({ page: 0, sort: 'stock:asc' }));

    await list.onQuery({ ...list.query, pageIndex: 3 });
    await h.settle();
    expect(h.history.token).toBe('/loja/produtos/lista?prf=3&prh=stock:asc');
    h.release();
  });

  it('filtros: categoria, tag, faixa de preço, estoque, busca e limpar', async () => {
    mockProducts();
    const h = await start('/loja/produtos/lista?prf=3');
    const list = listOf(h);
    await list.onSelectCategory(3);
    await h.settle();
    expect(h.history.token).toBe('/loja/produtos/lista?prb=3');
    await list.onToggleTag('caes');
    await list.onPriceRange({ min: 20, max: 600 });
    await list.onStockFilter('out_of_stock');
    list.onSyncSearch('  osso ');
    await list.onSearch();
    await h.settle();
    expect(h.history.token).toBe('/loja/produtos/lista?pra=osso&prb=3&prc=caes&prd=20..600&pre=out_of_stock');
    expect(list.tags.find((t) => t.tag === 'caes')!.selected).toBe(true);
    // a faixa inteira tira o filtro
    await list.onPriceRange({ min: 0, max: 600 });
    await list.onRemoveFilter('tag:caes');
    await h.settle();
    expect(h.history.token).toBe('/loja/produtos/lista?pra=osso&prb=3&pre=out_of_stock');
    await list.onClearFilters();
    await h.settle();
    expect(h.history.token).toBe('/loja/produtos/lista');
    h.release();
  });

  it('a resposta de um filtro antigo que chega por último fica quieta (R6)', async () => {
    mockProducts();
    const h = await start('/loja/produtos/lista');
    const list = listOf(h);
    const held = holdAction(ProductQuery);
    await list.onSelectCategory(2);
    await list.onSelectCategory(3);
    expect(held.calls).toHaveLength(2);
    held.calls[1]!.release();
    await h.settle();
    held.calls[0]!.release();
    await h.settle();
    expect(list.loading).toBe(false);
    expect(h.history.token).toBe('/loja/produtos/lista?prb=3');
    held.restore();
    h.release();
  });

  it('abre a ficha com a linha em mãos e volta à lista filtrada', async () => {
    const api = mockProducts();
    const h = await start('/loja/produtos/lista?prb=2&prf=2');
    await listOf(h).onOpen(27);
    await h.settle();
    const detail = screenOf(h) as ProductDetailScope;
    expect(detail).toBeInstanceOf(ProductDetailScope);
    expect(h.history.token).toBe('/loja/produtos/ficha?prb=2&prf=2&pda=27');
    expect(detail.title).toBe('Produto 27');
    expect(detail.priceText).toBe('270.00');
    await detail.onBack();
    await h.settle();
    expect(h.history.token).toBe('/loja/produtos/lista?prb=2&prf=2');
    expect(api.list).toHaveBeenLastCalledWith(queried({ categoria: 2, page: 1 }));
    h.release();
  });
});

describe('ficha do produto', () => {
  it('partida a frio na aba de estoque; trocar de aba muda só o endereço', async () => {
    mockProducts();
    const h = await start('/loja/produtos/ficha?pda=4&pdb=estoque');
    const detail = screenOf(h) as ProductDetailScope;
    expect(detail.tab).toBe('estoque');
    expect(detail.levels.map((l) => l.statusLabel)).toEqual(['Em dia', 'Zerado']);
    expect(detail.categoryOptions.map((o) => o.label)).toEqual(['Alimentação › Petiscos', 'Alimentação › Ração para cães', 'Brinquedos']);
    await detail.onSelectTab('dados');
    await h.settle();
    expect(h.history.token).toBe('/loja/produtos/ficha?pda=4');
    expect(screenOf(h)).toBe(detail);
    h.release();
  });

  it('edita e grava; a validação segura o que falta', async () => {
    mockProducts();
    const update = mockAction(ProductUpdate, (action) => ({ product: productDetail(Number(action.pathParams['id'])) }));
    const h = await start('/loja/produtos/ficha?pda=4');
    const detail = screenOf(h) as ProductDetailScope;
    expect(detail.dirty).toBe(false);
    detail.onSyncPrice('');
    expect(detail.dirty).toBe(true);
    await detail.onSave();
    await h.settle();
    expect(update).not.toHaveBeenCalled();
    expect(detail.priceError).toBe('Informe o preço.');
    detail.onSyncPrice('45.90');
    detail.onSyncTags('Cães, Grain free');
    expect(detail.marginLabel).toBe('47,7%');
    await detail.onSave();
    await h.settle();
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ pathParams: { id: 4 }, body: expect.objectContaining({ price: 4590, tags: ['caes', 'grain-free'] }) }),
    );
    expect(detail.notice).toBe('Alterações gravadas.');
    h.release();
  });

  it('inclusão: sem id, formulário vazio; gravar põe o id no endereço', async () => {
    mockProducts();
    const create = mockAction(ProductCreate, (action) => ({ product: { ...productDetail(50), ...(action.body as object) } }));
    const h = await start('/loja/produtos/ficha');
    const detail = screenOf(h) as ProductDetailScope;
    expect(detail.isNew).toBe(true);
    expect(detail.heading).toBe('Novo produto');
    detail.onSyncName('Ração Nova');
    detail.onPickCategory(2);
    detail.onPickSupplier(7);
    detail.onSyncPrice('10.00');
    detail.onSyncCost('6.00');
    await detail.onSave();
    await h.settle();
    expect(create).toHaveBeenCalled();
    expect(h.history.token).toBe('/loja/produtos/ficha?pda=50');
    h.release();
  });

  it('produto que não existe: aviso na tela, sem erro inesperado', async () => {
    mockProducts();
    mockAction(ProductGet, () => {
      throw new ApiError(404, { code: 'nao_encontrado', message: 'Produto não encontrado.', reason: 'catalog.product_not_found' });
    });
    const h = await start('/loja/produtos/ficha?pda=999');
    expect((screenOf(h) as ProductDetailScope).error).toBe('O produto 999 não existe (ou foi excluído).');
    h.release();
  });
});
