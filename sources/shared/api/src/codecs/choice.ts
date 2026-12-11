/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `choice(values)` — one of a closed list; otherwise, 400 `request.paramChoice` (with the accepted values).
 */
import { RestErrors } from '../rest_error';
import { ParamError, type ParamCodec } from '../rest_codec';
import { firstText } from './first';

export function choice<T extends string>(values: readonly T[]): ParamCodec<T> {
  return {
    encode: (value) => value || undefined,
    decode(texts, name) {
      const raw = firstText(texts);
      if (raw === undefined) return undefined;
      if (!values.includes(raw as T)) throw new ParamError(RestErrors.BadRequest, 'request.paramChoice', { name, allowed: values.join(', ') });
      return raw as T;
    },
  };
}
