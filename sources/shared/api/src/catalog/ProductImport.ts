/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /produtos/importar` — importa produtos de uma planilha CSV (`multipart/form-data`, campo `file`; ou o texto
 * do CSV como corpo). A importação é aplicada já; a tarefa (202 com o id) só simula o tempo, e o resultado
 * (`ImportResult`) sai no andamento dela (`/tarefas/:id`). Só gerentes.
 *
 *   const { taskId } = await new ProductImport().file(blob, 'produtos.csv').run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute, TaskStarted } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors } from './catalog_types';

/** Importa a planilha de produtos. */
export class ProductImport extends RestAction<ProductImport.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/produtos/importar' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** A planilha (`multipart/form-data`, campo `file`). */
  file(content: Blob, fileName: string): this {
    return this.fileField('file', content, fileName);
  }

  /** O formulário inteiro (substitui o corpo; o servidor passa o que recebeu por aqui). */
  form(form: FormData): this {
    this.body = form;
    return this;
  }

  /** O texto do CSV como corpo (sem formulário). */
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
    /** A tarefa que acompanha a importação. */
    taskId: number;
  }

  export const Errors = {
    FileField: CatalogErrors.FileField,
    FileEmpty: CatalogErrors.FileEmpty,
    ColumnMissing: CatalogErrors.ColumnMissing,
  } as const;
}
