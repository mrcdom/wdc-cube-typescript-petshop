/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /products/import` on the server: reads the spreadsheet (the file in the `file` field of the `multipart/form-data`,
 * or the body text) and imports right away; the task only simulates the time (the progress the screen shows) and
 * carries the result. 202.
 *
 * The CSV has a header: `sku;name;category;price;cost;supplier;ean;tags` (price and cost in reais, with a comma or
 * a dot; category and supplier by id; tags separated by `|`). With an existing `sku`, it updates; without `sku`, it
 * adds. A line's errors do not stop the import: they go into the result, in the request language.
 */
import { ProductImport, type ImportResult } from 'petshop-shared-api';
import { fetchAll, ProductCriteria } from 'petshop-backend-domain';
import { HttpError, invalid } from '../../http';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import type { Translator } from '../../i18n/i18n';
import { productOf, productRecordProjection } from '../shared-data';
import { insertProduct, readProduct, updateProduct } from './catalog_mapping';

/** Reads a CSV line with `;` or `,` (double quotes). */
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
  /** A body that is not a form is the spreadsheet, whatever the `Content-Type` (as it always was). */
  static readonly textBody = true;

  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<ProductImport.Outcome> {
    const result = await this.#import(await this.#csv(), session.i18n);
    const rows = result.created + result.updated + result.errors.length;
    // the import is applied right away; the task only simulates the time (the progress the screen shows)
    const task = this.deps.server.startTask('product_import', Math.min(8000, 800 + rows * 40), result);
    return this.outcome({ taskId: task.id }, 202);
  }

  /** The spreadsheet text: the form's file, or the body as it came (text). */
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
    for (const required of ['name', 'category', 'price'])
      if (col(required) < 0) throw fail(ProductImport.Errors.ColumnMissing, 'catalog.columnMissing', { column: required });
    const money = (text: string) => Math.round(Number(text.replace(/\./g, '').replace(',', '.')) * 100);
    const result: ImportResult = { created: 0, updated: 0, errors: [] };
    // prettier-ignore
    const all = await fetchAll(caller.repo.products, new ProductCriteria()
      .withProjection(productRecordProjection()));

    const bySku = new Map(all.map((p) => [p.sku ?? '', productOf(p)]));
    for (const [index, line] of lines.slice(1).entries()) {
      const cells = csvCells(line, sep);
      const get = (name: string) => (col(name) >= 0 ? (cells[col(name)] ?? '') : '');
      try {
        const current = get('sku') ? bySku.get(get('sku')) : undefined;
        if (get('sku') && !current) throw invalid('catalog.skuMissing', { sku: get('sku') });
        if (!current && !get('price')) throw invalid('catalog.priceEmpty');
        if (!current && !get('name')) throw invalid('catalog.nameEmpty');
        // on update, an empty column keeps the current value
        const body: Record<string, unknown> = {};
        if (get('name')) body['name'] = get('name');
        if (get('category')) body['categoryId'] = Number(get('category'));
        if (get('price')) body['price'] = money(get('price'));
        if (get('cost')) body['cost'] = money(get('cost'));
        else if (!current) body['cost'] = Math.round(Number(body['price']) * 0.6);
        if (!current && !get('category')) throw invalid('catalog.categoryEmpty');
        if (get('supplier')) body['supplierId'] = Number(get('supplier'));
        else if (!current) body['supplierId'] = 1;
        if (get('ean')) body['ean'] = get('ean');
        if (get('tags')) body['tags'] = get('tags').split('|');
        if (body['price'] !== undefined && !Number.isFinite(body['price'] as number)) throw invalid('catalog.priceInvalid');
        if (current) {
          const next = { ...current, ...(await readProduct(caller, body, current)) };
          await updateProduct(caller, current, next);
          bySku.set(next.sku, next);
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
