/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The base of the generated images (`/img/<kind>/<id>.svg`): an address action (the client only builds the `src`), public and without
 * simulated latency. The Outcome is the SVG as a cacheable `RestBinary`.
 */
import { RestUrlAction } from '../rest_action';
import type { RestBinary, RestOutcome, RestResponse } from '../rest_types';

/** The Outcome of every generated image. */
export interface ImageOutcome extends RestOutcome {
  /** The SVG. */
  image: RestBinary;
}

/** Generated image of a record, by id. */
export abstract class SvgImageAction<O extends ImageOutcome = ImageOutcome> extends RestUrlAction<O> {
  /** The image's record. */
  id(id: number): this {
    return this.file(`${id}.svg`);
  }

  /** The file name as it came in the path (`1.svg`; the server checks it). */
  file(name: string): this {
    this.pathParams['file'] = name;
    return this;
  }

  override encode(outcome: O): RestResponse {
    return { status: outcome.status, body: outcome.image };
  }
}
