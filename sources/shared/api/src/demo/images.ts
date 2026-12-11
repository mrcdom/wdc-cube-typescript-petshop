/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The base of the generated images (`/img/<kind>/<id>.svg`): an address action (the client only builds the `src`), public and without
 * simulated latency. The Outcome is the SVG as a cacheable `RestBinary`.
 */
import { RestUrlAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { svgFile } from '../codecs/index';
import type { RestBinary, RestOutcome } from '../rest_types';

/** The Outcome of every generated image. */
export interface ImageOutcome extends RestOutcome {
  /** The SVG. */
  image: RestBinary;
}

/** Generated image of a record, by id. */
export abstract class SvgImageAction<O extends ImageOutcome = ImageOutcome, A = unknown> extends RestUrlAction<O, A> {
  static override readonly reply: Reply<ImageOutcome> = Reply.body('image');

  // prettier-ignore
  /** The image's record (`1.svg` in the path; another name, 404 on the server). */
  @path('file', svgFile) id!: number;
}
