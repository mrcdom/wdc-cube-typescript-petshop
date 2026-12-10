/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /produtos/importar` no servidor: lê a planilha (o arquivo do campo `file` do `multipart/form-data`, ou o
 * texto do corpo) e importa já; a tarefa só simula o tempo (o progresso que a tela mostra) e leva o resultado. 202.
 *
 * O CSV tem cabeçalho: `sku;nome;categoria;preco;custo;fornecedor;ean;tags` (preço e custo em reais, com vírgula ou
 * ponto; categoria e fornecedor por id; tags separadas por `|`). Com `sku` existente, altera; sem `sku`, inclui.
 * Os erros de uma linha não param a importação: vão no resultado, no idioma do pedido.
 */
import { ProductImport, type ImportResult } from 'petshop-shared-api';
import { ProductCriteria } from 'petshop-backend-domain';
import { HttpError, invalid } from '../../http';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import type { Translator } from '../../i18n/i18n';
import { insertProduct, readProduct } from './catalog_mapping';

/** Lê uma linha de CSV com `;` ou `,` (aspas duplas). */
function csvCells(line: string, sep: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') ((cell += '"'), i++);
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) (cells.push(cell), (cell = ''));
    else cell += c;
  }
  cells.push(cell);
  return cells.map((s) => s.trim());
}

export class ProductImportResource extends ProductImport {
  /** O corpo que não é formulário é a planilha, qualquer que seja o `Content-Type` (como sempre foi). */
  static readonly textBody = true;

  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<ProductImport.Outcome> {
    const result = await this.#import(await this.#csv(), session.i18n);
    const rows = result.created + result.updated + result.errors.length;
    // a importação é aplicada já; a tarefa só simula o tempo (o progresso que a tela mostra)
    const task = this.deps.server.startTask('importar-produtos', Math.min(8000, 800 + rows * 40), result);
    return this.outcome({ taskId: task.id }, 202);
  }

  /** O texto da planilha: o arquivo do formulário, ou o corpo como veio (texto). */
  async #csv(): Promise<string> {
    const body = this.body;
    if (body instanceof FormData) {
      const file = body.get('file');
      if (!file || typeof file === 'string') throw fail(ProductImport.Errors.FileField, 'catalog.fileField');
      return file.text();
    }
    return typeof body === 'string' ? body : '';
  }

  async #import(csv: string, i18n: Translator): Promise<ImportResult> {
    const caller = this.deps;
    const lines = csv
      .replace(/^﻿/, '')
      .split(/\r?\n/)
      .filter((l) => l.trim());
    if (!lines.length) throw fail(ProductImport.Errors.FileEmpty, 'catalog.fileEmpty');
    const sep = (lines[0]!.match(/;/g)?.length ?? 0) >= (lines[0]!.match(/,/g)?.length ?? 0) ? ';' : ',';
    const header = csvCells(lines[0]!, sep).map((h) => h.toLowerCase());
    const col = (name: string) => header.indexOf(name);
    for (const required of ['nome', 'categoria', 'preco'])
      if (col(required) < 0) throw fail(ProductImport.Errors.ColumnMissing, 'catalog.columnMissing', { column: required });
    const money = (text: string) => Math.round(Number(text.replace(/\./g, '').replace(',', '.')) * 100);
    const result: ImportResult = { created: 0, updated: 0, errors: [] };
    const bySku = new Map((await caller.data.products.list(new ProductCriteria())).map((p) => [p.sku, p]));
    for (const [index, line] of lines.slice(1).entries()) {
      const cells = csvCells(line, sep);
      const get = (name: string) => (col(name) >= 0 ? (cells[col(name)] ?? '') : '');
      try {
        const current = get('sku') ? bySku.get(get('sku')) : undefined;
        if (get('sku') && !current) throw invalid('catalog.skuMissing', { sku: get('sku') });
        if (!current && !get('preco')) throw invalid('catalog.priceEmpty');
        if (!current && !get('nome')) throw invalid('catalog.nameEmpty');
        // na alteração, coluna vazia mantém o valor atual
        const body: Record<string, unknown> = {};
        if (get('nome')) body['name'] = get('nome');
        if (get('categoria')) body['categoryId'] = Number(get('categoria'));
        if (get('preco')) body['price'] = money(get('preco'));
        if (get('custo')) body['cost'] = money(get('custo'));
        else if (!current) body['cost'] = Math.round(Number(body['price']) * 0.6);
        if (!current && !get('categoria')) throw invalid('catalog.categoryEmpty');
        if (get('fornecedor')) body['supplierId'] = Number(get('fornecedor'));
        else if (!current) body['supplierId'] = 1;
        if (get('ean')) body['ean'] = get('ean');
        if (get('tags')) body['tags'] = get('tags').split('|');
        if (body['price'] !== undefined && !Number.isFinite(body['price'] as number)) throw invalid('catalog.priceInvalid');
        if (current) {
          await caller.data.products.save({ ...current, ...(await readProduct(caller, body, current)) });
          result.updated++;
        } else {
          await insertProduct(caller, await readProduct(caller, body));
          result.created++;
        }
      } catch (caught) {
        result.errors.push({
          line: index + 2,
          message: caught instanceof HttpError ? i18n.t(caught.msg) : caught instanceof Error ? caught.message : String(caught),
        });
      }
    }
    return result;
  }
}
