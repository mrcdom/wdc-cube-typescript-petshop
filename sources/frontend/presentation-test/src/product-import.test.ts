/*
 * Products (batch C): spreadsheet import (a server task).
 */
import { IMPORT_POLL_MS, importTemplateCsv, ProductImportScope, ProductListScope } from 'petshop-frontend-presentation/products';
import { ProductImport, TaskGet } from 'petshop-shared-api';
import { FileSaver } from 'petshop-frontend-presentation/infra';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockProducts } from './catalog.fixture';
import { holdAction, mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

afterEach(() => vi.restoreAllMocks());

const start = (location: string) => startPetshop(location, { session: sessionOf('manager') });
const listOf = (h: Harness) => screenOf(h) as ProductListScope;
describe('spreadsheet import', () => {
  it('opening and closing the dialog does not reload the list (R17)', async () => {
    const api = mockProducts();
    const h = await start('/store/products/list?prb=2');
    const calls = api.list.mock.calls.length;
    await listOf(h).onImport();
    await h.settle();
    expect(h.history.token).toBe('/store/products/list/import?prb=2');
    const dialog = h.scope.dialog as ProductImportScope;
    expect(dialog).toBeInstanceOf(ProductImportScope);
    await dialog.onClose();
    await h.settle();
    expect(h.scope.dialog).toBeUndefined();
    expect(h.history.token).toBe('/store/products/list?prb=2');
    expect(api.list.mock.calls.length).toBe(calls);
    h.release();
  });

  it('sends, follows the task and notifies the list when it finishes', async () => {
    const api = mockProducts();
    const send = mockAction(ProductImport, () => ({ taskId: 77 }));
    let polls = 0;
    mockAction(TaskGet, (action) => {
      const id = action.id;
      polls++;
      return {
        task:
          polls < 2
            ? { id, kind: 'product_import', progress: 0.5, done: false }
            : { id, kind: 'product_import', progress: 1, done: true, result: { created: 2, updated: 1, errors: [{ line: 4, message: 'Preço inválido.' }] } },
      };
    });
    const h = await start('/store/products/list/import');
    const dialog = h.scope.dialog as ProductImportScope;
    const before = api.list.mock.calls.length;
    await dialog.onFile('produtos.csv', new Blob(['name;category;price']));
    await h.settle();
    expect((send.mock.calls[0]![0].request().body as FormData).get('file')).toBeInstanceOf(Blob);
    expect(dialog.phase).toBe('uploading');
    expect(dialog.progress).toBe(50);
    // the next query comes by the clock (the query interval): waits for the phase to change
    await vi.waitFor(() => expect(dialog.phase).toBe('done'), { timeout: 2000, interval: 50 });
    await h.settle();
    expect(dialog.summary).toBe('2 incluídos, 1 alterado, 1 linha recusada');
    expect(api.list.mock.calls.length).toBe(before + 1);
    h.release();
  });

  it('the dialog answers while the spreadsheet uploads: closing it ends the import, and the answer writes nothing', async () => {
    const api = mockProducts();
    mockAction(ProductImport, () => ({ taskId: 77 }));
    const poll = mockAction(TaskGet, (action) => ({ task: { id: action.id, kind: 'product_import', progress: 0.1, done: false } }));
    const h = await start('/store/products/list/import');
    const dialog = h.scope.dialog as ProductImportScope;
    const held = holdAction(ProductImport);
    try {
      // the action ends at once: the upload waits outside the turns
      await dialog.onFile('produtos.csv', new Blob(['name;category;price']));
      await h.settle();
      expect(dialog.phase).toBe('uploading');
      expect(held.calls).toHaveLength(1);
      const before = api.list.mock.calls.length;
      // and the dialog answers in the meantime (before, Close waited for the upload)
      await dialog.onClose();
      await h.settle();
      expect(h.scope.dialog).toBeUndefined();
      expect(h.history.token).toBe('/store/products/list');

      held.releaseAll();
      await h.settle();
      // the presenter left: the answer of the upload is dropped, so nobody follows the task
      expect(poll).not.toHaveBeenCalled();
      expect(dialog.phase).toBe('uploading');
      expect(api.list.mock.calls.length).toBe(before);
    } finally {
      held.restore();
    }
    h.release();
  });

  it('stopping while the task runs: the next query of the progress is never sent', async () => {
    mockProducts();
    mockAction(ProductImport, () => ({ taskId: 77 }));
    const poll = mockAction(TaskGet, (action) => ({ task: { id: action.id, kind: 'product_import', progress: 0.5, done: false } }));
    const h = await start('/store/products/list/import');
    const dialog = h.scope.dialog as ProductImportScope;
    await dialog.onFile('produtos.csv', new Blob(['name;category;price']));
    await h.settle();
    expect(dialog.progress).toBe(50);
    expect(poll).toHaveBeenCalledTimes(1);
    await dialog.onStopWatching();
    await h.settle();
    expect(dialog.phase).toBe('failed');
    // the wait for the next query is a deliver under the key: the stop dropped it, and the clock finds nothing to run
    await new Promise((resolve) => setTimeout(resolve, IMPORT_POLL_MS * 2));
    await h.settle();
    expect(poll).toHaveBeenCalledTimes(1);
    expect(dialog.phase).toBe('failed');
    h.release();
  });

  it('the template spreadsheet is built by the presentation and handed to the save service', async () => {
    mockProducts();
    const saved: { name: string; content: Blob }[] = [];
    FileSaver.INSTANCE.install((name, content) => saved.push({ name, content }));
    const h = await start('/store/products/list/import');
    await (h.scope.dialog as ProductImportScope).onTemplate();
    await h.settle();
    expect(saved[0]!.name).toBe('modelo-produtos.csv');
    expect(importTemplateCsv().split('\r\n')[0]).toBe('sku;name;category;price;cost;supplier;ean;tags');
    h.release();
  });
});
