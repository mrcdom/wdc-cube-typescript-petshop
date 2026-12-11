/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `id` — a record id (1 to 9 digits). Wrong in the path: 404 (the resource does not exist); in the query: 400
 * `request.param`.
 */
import { RestErrors } from '../rest_error';
import { ParamError, type ParamCodec } from '../rest_codec';
import { firstText } from './first';

export const id: ParamCodec<number> = {
  encode: (value) => String(value),
  decode(texts, name, location) {
    const raw = location === 'path' ? (texts[0] ?? '') : firstText(texts);
    if (raw === undefined) return undefined;
    if (/^\d{1,9}$/.test(raw)) return Number(raw);
    throw location === 'path' ? new ParamError(RestErrors.NotFound, 'server.notFound') : new ParamError(RestErrors.BadRequest, 'request.param', { name });
  },
};
