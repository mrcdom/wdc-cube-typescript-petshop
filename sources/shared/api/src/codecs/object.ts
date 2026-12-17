/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `object` — the JSON body is an object: malformed or empty, 400 `request.badJson`; another value, 400
 * `request.notObject`. The fields are validated by the implementation (422 with the field's name).
 */
import { RestErrors } from '../rest_error';
import { BAD_JSON, ParamError, type BodyCodec } from '../rest_codec';

export const object: BodyCodec<object> = {
  encode: (value) => value,
  decode(body) {
    if (body === undefined || body === BAD_JSON) throw new ParamError(RestErrors.BadRequest, 'request.badJson');
    if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new ParamError(RestErrors.BadRequest, 'request.notObject');
    return body;
  },
};
