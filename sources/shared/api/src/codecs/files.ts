/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `files` — the files of a `multipart/form-data` body under a name (one or more parts). A body that is not a form:
 * 400 `files.multipart`. Whether there must be at least one, and of which type, the implementation decides.
 * `file` — the single, optional file of a body that may also come as text (the spreadsheet import).
 */
import { FileErrors } from '../files/file_types';
import { ParamError, type PartCodec, type Upload } from '../rest_codec';

/** A form part that is a file (not a text field). */
function uploadOf(value: string | Blob): Upload | undefined {
  return typeof value === 'string' ? undefined : { content: value, name: (value as Blob & { name?: string }).name ?? '' };
}

export const files: PartCodec<readonly Upload[]> = {
  encode: (value) => value,
  decode(body, name) {
    if (!(body instanceof FormData)) throw new ParamError(FileErrors.NotMultipart, 'files.multipart');
    return body.getAll(name).flatMap((value) => uploadOf(value) ?? []);
  },
};

export const file: PartCodec<Upload> = {
  encode: (value) => [value],
  decode: (body, name) => {
    const value = body instanceof FormData ? body.get(name) : null;
    return value === null ? undefined : uploadOf(value);
  },
};
