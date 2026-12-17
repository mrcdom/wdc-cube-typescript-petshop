/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `array` — the JSON body is a list (it replaces the whole set: categories, vaccines, prices): malformed or empty,
 * 400 `request.badJson`; another value, 400 `request.notList`. The items are validated by the implementation.
 */
import { RestErrors } from '../rest_error';
import { BAD_JSON, ParamError, type BodyCodec } from '../rest_codec';

export const array: BodyCodec<readonly unknown[]> = {
  encode: (value) => [...value],
  decode(body) {
    if (body === undefined || body === BAD_JSON) throw new ParamError(RestErrors.BadRequest, 'request.badJson');
    if (!Array.isArray(body)) throw new ParamError(RestErrors.BadRequest, 'request.notList');
    return body;
  },
};
