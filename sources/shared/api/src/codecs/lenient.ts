/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `lenient` — the JSON body as an object, leniently: anything that is not an object counts as empty (the missing
 * fields decide: log in, recover the password, a campaign's audience).
 */
import type { BodyCodec } from '../rest_codec';

export const lenient: BodyCodec<object> = {
  encode: (value) => value,
  decode: (body) => (typeof body === 'object' && body !== null && !Array.isArray(body) ? body : {}),
};
