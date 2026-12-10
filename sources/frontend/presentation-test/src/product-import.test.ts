/*
 * Produtos (lote C): importação de planilha (tarefa do servidor).
 */
import { importTemplateCsv, ProductImportScope, ProductListScope } from 'petshop-frontend-presentation/products';
import { ProductImport, TaskGet } from 'petshop-shared-api';
import { FileSaver } from 'petshop-frontend-presentation/infra';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockProducts } from './catalog.fixture';
import { mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

afterEach(() => vi.restoreAllMocks());

const start = (location: string) => startPetshop(location, { session: sessionOf('gerente') });
const listOf = (h: Harness) => screenOf(h) as ProductListScope;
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
