/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A base das imagens geradas (`/img/<tipo>/<id>.svg`): ação de endereço (o cliente só monta o `src`), pública e sem
 * latência simulada. O Outcome é o SVG como `RestBinary`, em cache.
 */
import { RestUrlAction } from '../rest_action';
import type { RestBinary, RestOutcome, RestResponse } from '../rest_types';

/** O Outcome de toda imagem gerada. */
export interface ImageOutcome extends RestOutcome {
  /** O SVG. */
  image: RestBinary;
}

/** Imagem gerada de um registro pelo id. */
export abstract class SvgImageAction<O extends ImageOutcome = ImageOutcome> extends RestUrlAction<O> {
  /** O registro da imagem. */
  id(id: number): this {
    return this.file(`${id}.svg`);
  }

  /** O nome do arquivo como veio no caminho (`1.svg`; o servidor o confere). */
  file(name: string): this {
    this.pathParams['file'] = name;
    return this;
  }

  override encode(outcome: O): RestResponse {
    return { status: outcome.status, body: outcome.image };
  }
}
