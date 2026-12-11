/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `page` — the page of a list, from 0 (up to 6 digits); otherwise, 400 `request.page`.
 */
import { RestErrors } from '../rest_error';
import { ParamError, type ParamCodec } from '../rest_codec';
import { firstText } from './first';

export const page: ParamCodec<number> = {
  encode: (value) => String(value),
  decode(texts) {
    const raw = firstText(texts);
    if (raw === undefined) return undefined;
    if (!/^\d{1,6}$/.test(raw)) throw new ParamError(RestErrors.BadRequest, 'request.page');
    return Number(raw);
  },
};
