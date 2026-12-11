/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `text` — a text parameter (search, a code in the path). Empty is not sent and counts as absent.
 */
import type { ParamCodec } from '../rest_codec';
import { firstText } from './first';

export const text: ParamCodec<string> = {
  encode: (value) => value || undefined,
  decode: (texts) => firstText(texts),
};
