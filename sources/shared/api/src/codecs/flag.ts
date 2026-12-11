/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `flag` — a yes/no: sent as `1`/`0`; read as yes when `1` or `true`, no for any other text.
 * `flagOn` sends only the yes (`1`): no, like absent, is not sent.
 */
import type { ParamCodec } from '../rest_codec';
import { firstText } from './first';

export const flag: ParamCodec<boolean> = {
  encode: (value) => (value ? '1' : '0'),
  decode(texts) {
    const raw = firstText(texts);
    return raw === undefined ? undefined : raw === '1' || raw === 'true';
  },
};

export const flagOn: ParamCodec<boolean> = {
  encode: (value) => (value ? '1' : undefined),
  decode: (texts) => flag.decode(texts, '', 'query'),
};
