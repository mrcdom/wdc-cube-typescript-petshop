/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `rawText` — the body as text (the CSV spreadsheet without a form): the server reads it as it came, whatever the
 * `Content-Type`. A `multipart/form-data` body is not text (the file comes in a part); an unreadable one is empty.
 */
import type { BodyCodec } from '../rest_codec';

export const rawText: BodyCodec<string> = {
  text: true,
  encode: (value) => value,
  decode: (body) => (typeof body === 'string' ? body : body instanceof FormData ? undefined : ''),
};
