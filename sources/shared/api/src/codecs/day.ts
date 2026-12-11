/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `day` — an ISO date (`2026-12-04`); otherwise, 400 `request.paramDate`.
 */
import { RestErrors } from '../rest_error';
import { ParamError, type ParamCodec } from '../rest_codec';
import { firstText } from './first';

export const day: ParamCodec<string> = {
  encode: (value) => value || undefined,
  decode(texts, name) {
    const raw = firstText(texts);
    if (raw === undefined) return undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw))) throw new ParamError(RestErrors.BadRequest, 'request.paramDate', { name });
    return raw;
  },
};
