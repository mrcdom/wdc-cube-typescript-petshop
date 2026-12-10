/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /arquivos/:id` — o conteúdo de um arquivo enviado. Ação de endereço: o cliente não a executa, só monta o
 * `src` do `<img>` ou o link (`new FileGet().id(9).url(session)`). Pública e sem latência simulada. Imagens saem
 * para exibir no lugar; os demais tipos, para baixar com o nome original.
 */
import { RestUrlAction } from '../rest_action';
import type { RestBinary, RestOutcome, RestResponse, RestRoute } from '../rest_types';
import { FileErrors } from './file_types';

/** O conteúdo de um arquivo. */
export class FileGet extends RestUrlAction<FileGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/arquivos/:id' };

  /** O arquivo. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  override encode(outcome: FileGet.Outcome): RestResponse {
    const { content, name } = outcome;
    const inline = content.contentType.startsWith('image/');
    return {
      status: outcome.status,
      headers: {
        'Content-Disposition': inline ? 'inline' : `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
        'Cache-Control': 'private, max-age=86400',
        // um SVG enviado não roda script na origem do aplicativo
        'Content-Security-Policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox",
      },
      body: content,
    };
  }
}

export namespace FileGet {
  export interface Outcome extends RestOutcome {
    /** Os bytes e o tipo. */
    content: RestBinary;
    /** O nome original. */
    name: string;
  }

  export const Errors = { NotFound: FileErrors.NotFound } as const;
}
