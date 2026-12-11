/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /products/import` — imports products from a CSV spreadsheet (`multipart/form-data`, field `file`; or the CSV
 * text as the body). The import is applied right away; the task (202 with the id) only simulates the time, and the result
 * (`ImportResult`) comes out in its progress (`/tasks/:id`). Managers only.
 *
 *   const { taskId } = await new ProductImport({ file: { content: blob, name: 'products.csv' } }).run(session);
 */
import { RestAction } from '../rest_action';
import { body, part } from '../rest_fields';
import { Reply } from '../rest_reply';
import { file, rawText } from '../codecs/index';
import type { Upload } from '../rest_codec';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors } from './catalog_types';

/** Imports the product spreadsheet. */
export class ProductImport extends RestAction<ProductImport.Outcome, ProductImport> {
  static override readonly route: RestRoute = { method: 'POST', path: '/products/import' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<ProductImport.Outcome> = Reply.task('taskId');

  // prettier-ignore
  /** The spreadsheet (`multipart/form-data`, field `file`). */
  @part('file', file) file?: Upload;
  // prettier-ignore
  /** Or the CSV text as the body (no form). */
  @body(rawText)      csv?: string;
}

export namespace ProductImport {
  export interface Outcome extends RestOutcome {
    /** The task that tracks the import. */
    taskId: number;
  }

  export const Errors = {
    FileField: CatalogErrors.FileField,
    FileEmpty: CatalogErrors.FileEmpty,
    ColumnMissing: CatalogErrors.ColumnMissing,
  } as const;
}
