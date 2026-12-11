/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /products/import` — imports products from a CSV spreadsheet (`multipart/form-data`, field `file`; or the CSV
 * text as the body). The import is applied right away; the task (202 with the id) only simulates the time, and the result
 * (`ImportResult`) comes out in its progress (`/tasks/:id`). Managers only.
 *
 *   const { taskId } = await new ProductImport().file(blob, 'products.csv').run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute, TaskStarted } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors } from './catalog_types';

/** Imports the product spreadsheet. */
export class ProductImport extends RestAction<ProductImport.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/products/import' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The spreadsheet (`multipart/form-data`, field `file`). */
  file(content: Blob, fileName: string): this {
    return this.fileField('file', content, fileName);
  }

  /** The whole form (replaces the body; the server passes what it received through here). */
  form(form: FormData): this {
    this.body = form;
    return this;
  }

  /** The CSV text as the body (no form). */
  csv(text: string): this {
    this.body = text;
    return this;
  }

  protected override decode(reply: RestReply): ProductImport.Outcome {
    return this.decoded(reply, { taskId: (reply.body as TaskStarted).taskId });
  }

  override encode(outcome: ProductImport.Outcome): RestResponse {
    return { status: outcome.status, body: { taskId: outcome.taskId } satisfies TaskStarted };
  }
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
