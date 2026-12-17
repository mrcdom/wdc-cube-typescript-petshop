/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `num` — a number read leniently, never an error: the implementation ignores what is not valid (`NaN` when the text is
 * not a number or the name came more than once). The image sizes and variants, the task id.
 */
import type { ParamCodec } from '../rest_codec';

export const num: ParamCodec<number> = {
  encode: (value) => String(value),
  decode: (texts) => (texts.length === 0 ? undefined : texts.length === 1 ? Number(texts[0]) : Number.NaN),
};
