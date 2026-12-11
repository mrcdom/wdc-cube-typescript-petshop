/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `size(values)` — rows per page, one of the accepted sizes (`PAGE_SIZES`); otherwise, 400 `request.pageSize`.
 */
import { RestErrors } from '../rest_error';
import { ParamError, type ParamCodec } from '../rest_codec';
import { firstText } from './first';

export function size<T extends number>(values: readonly T[]): ParamCodec<T> {
  return {
    encode: (value) => String(value),
    decode(texts) {
      const raw = firstText(texts);
      if (raw === undefined) return undefined;
      const value = Number(raw);
      if (!(values as readonly number[]).includes(value)) throw new ParamError(RestErrors.BadRequest, 'request.pageSize', { sizes: values.join(', ') });
      return value as T;
    },
  };
}
