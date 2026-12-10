/*
 * Produtos (lote C): lista do servidor no modo controlado (filtros, ordem e página no endereço, do
 * conceito), guarda de leitura (R10), corrida de respostas (R6), ficha com abas, importação de planilha
 * (tarefa do servidor) e o modelo de categorias.
 */
import {
  importTemplateCsv,
  ProductCategoriesScope,
  ProductDetailScope,
  ProductImportScope,
  ProductListScope,
} from 'petshop-frontend-presentation/products';
import { ApiError } from 'petshop-frontend-presentation/domain';
import { CategoryUpdate, ProductCreate, ProductGet, ProductImport, ProductQuery, ProductUpdate, TaskGet, type Category } from 'petshop-shared-api';
import { FileSaver } from 'petshop-frontend-presentation/infra';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CATEGORIES, mockProducts, productDetail, queried } from './catalog.fixture';
import { holdAction, mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

afterEach(() => vi.restoreAllMocks());

const start = (location: string) => startPetshop(location, { session: sessionOf('gerente') });
const listOf = (h: Harness) => screenOf(h) as ProductListScope;

describe('lista de produtos', () => {
  it('partida a frio com filtros: consulta ao servidor e o endereço como veio', async () => {
    const api = mockProducts();
    const h = await start('/loja/produtos/lista?pra=racao&prb=2&prc=caes,premium&prd=10..80&pre=alerta&prf=2&prh=price:desc');
    const list = listOf(h);
    expect(list).toBeInstanceOf(ProductListScope);
    expect(h.history.token).toBe('/loja/produtos/lista?pra=racao&prb=2&prc=caes,premium&prd=10..80&pre=alerta&prf=2&prh=price:desc');
    expect(api.list).toHaveBeenCalledWith(
      queried({ q: 'racao', categoria: 2, tags: 'caes,premium', preco: '10..80', estoque: 'alerta', page: 1, size: 25, sort: 'price:desc', unidade: 1 }),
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
    await list.onQuery({ ...list.query, sorting: [{ id: 'stock', desc: false }, { id: 'imagem', desc: true }] });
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
    await list.onStockFilter('zerado');
    list.onSyncSearch('  osso ');
    await list.onSearch();
    await h.settle();
    expect(h.history.token).toBe('/loja/produtos/lista?pra=osso&prb=3&prc=caes&prd=20..600&pre=zerado');
    expect(list.tags.find((t) => t.tag === 'caes')!.selected).toBe(true);
    // a faixa inteira tira o filtro
    await list.onPriceRange({ min: 0, max: 600 });
    await list.onRemoveFilter('tag:caes');
    await h.settle();
    expect(h.history.token).toBe('/loja/produtos/lista?pra=osso&prb=3&pre=zerado');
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
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 4 }, body: expect.objectContaining({ price: 4590, tags: ['caes', 'grain-free'] }) }));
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

describe('importação de planilha', () => {
  it('abrir e fechar o diálogo não recarrega a lista (R17)', async () => {
    const api = mockProducts();
    const h = await start('/loja/produtos/lista?prb=2');
    const calls = api.list.mock.calls.length;
    await listOf(h).onImport();
    await h.settle();
    expect(h.history.token).toBe('/loja/produtos/lista/importar?prb=2');
    const dialog = h.scope.dialog as ProductImportScope;
    expect(dialog).toBeInstanceOf(ProductImportScope);
    await dialog.onClose();
    await h.settle();
    expect(h.scope.dialog).toBeUndefined();
    expect(h.history.token).toBe('/loja/produtos/lista?prb=2');
    expect(api.list.mock.calls.length).toBe(calls);
    h.release();
  });

  it('envia, acompanha a tarefa e avisa a lista ao terminar', async () => {
    const api = mockProducts();
    const send = mockAction(ProductImport, () => ({ taskId: 77 }));
    let polls = 0;
    mockAction(TaskGet, (action) => {
      const id = Number(action.pathParams['id']);
      polls++;
      return {
        task:
          polls < 2
            ? { id, kind: 'importar-produtos', progress: 0.5, done: false }
            : { id, kind: 'importar-produtos', progress: 1, done: true, result: { created: 2, updated: 1, errors: [{ line: 4, message: 'Preço inválido.' }] } },
      };
    });
    const h = await start('/loja/produtos/lista/importar');
    const dialog = h.scope.dialog as ProductImportScope;
    const before = api.list.mock.calls.length;
    await dialog.onFile('produtos.csv', new Blob(['nome;categoria;preco']));
    await h.settle();
    expect((send.mock.calls[0]![0].body as FormData).get('file')).toBeInstanceOf(Blob);
    expect(dialog.phase).toBe('enviando');
    expect(dialog.progress).toBe(50);
    // a próxima consulta vem pelo relógio (intervalo da consulta): espera a fase mudar
    await vi.waitFor(() => expect(dialog.phase).toBe('concluido'), { timeout: 2000, interval: 50 });
    await h.settle();
    expect(dialog.summary).toBe('2 incluídos, 1 alterado, 1 linha recusada');
    expect(api.list.mock.calls.length).toBe(before + 1);
    h.release();
  });

  it('a planilha de modelo é montada pela apresentação e entregue ao serviço de salvar', async () => {
    mockProducts();
    const saved: { name: string; content: Blob }[] = [];
    FileSaver.INSTANCE.install((name, content) => saved.push({ name, content }));
    const h = await start('/loja/produtos/lista/importar');
    await (h.scope.dialog as ProductImportScope).onTemplate();
    await h.settle();
    expect(saved[0]!.name).toBe('modelo-produtos.csv');
    expect(importTemplateCsv().split('\r\n')[0]).toBe('sku;nome;categoria;preco;custo;fornecedor;ean;tags');
    h.release();
  });
});

describe('modelo de categorias', () => {
  it('partida a frio com foco: formulário e grafo do ramo; ligar dois conceitos cria a relação', async () => {
    mockProducts();
    const save = mockAction(CategoryUpdate, (action) => ({ categories: [...(action.body as Category[])] }));
    const h = await start('/loja/produtos/categorias?pca=2');
    const scope = screenOf(h) as ProductCategoriesScope;
    expect(scope).toBeInstanceOf(ProductCategoriesScope);
    expect(scope.name).toBe('Ração para cães');
    expect(scope.focusLabel).toBe('Ração para cães · 2 produtos');
    expect(scope.graph.concepts.map((c) => c.id).sort()).toEqual(['c1', 'c2']);
    expect(scope.canDelete).toBe(false);

    await scope.onConnect('c2', 'c4');
    await h.settle();
    expect(scope.dirty).toBe(true);
    expect(scope.relations.map((r) => r.label)).toEqual(['compatível com Brinquedos']);
    expect(scope.graph.relations).toContainEqual({ from: 'c2', to: 'c4', label: 'compatível com' });

    scope.onSyncName('Rações caninas');
    expect(scope.items.find((i) => i.id === 2)!.label).toBe('Rações caninas (2)');

    await scope.onSave();
    await h.settle();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ body: expect.arrayContaining([expect.objectContaining({ id: 2, name: 'Rações caninas', relations: [{ kind: 'compativel_com', targetId: 4 }] })]) }));
    h.release();
  });

  it('nova subcategoria vira o foco (no endereço); excluir volta à mãe', async () => {
    mockProducts();
    const h = await start('/loja/produtos/categorias?pca=4');
    const scope = screenOf(h) as ProductCategoriesScope;
    await scope.onAddChild();
    await h.settle();
    expect(h.history.token).toBe(`/loja/produtos/categorias?pca=${CATEGORIES.length + 1}`);
    expect(scope.parentId).toBe(4);
    expect(scope.canDelete).toBe(true);
    await scope.onDelete();
    await h.settle();
    expect(h.history.token).toBe('/loja/produtos/categorias?pca=4');
    expect(scope.items).toHaveLength(CATEGORIES.length);
    h.release();
  });

  it('ver os produtos leva à lista filtrada pela categoria', async () => {
    mockProducts();
    const h = await start('/loja/produtos/categorias?pca=3');
    await (screenOf(h) as ProductCategoriesScope).onShowProducts();
    await h.settle();
    expect(h.history.token).toBe('/loja/produtos/lista?prb=3');
    expect(screenOf(h)).toBeInstanceOf(ProductListScope);
    h.release();
  });
});

