/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `files` (resource `/files`): uploaded photos, attachments and logos. The content is public by id (the `<img>`
 * does not carry the token); uploading requires a session.
 */
import { restError } from '../rest_error';

/** Uploaded file (the record). */
export interface UploadedFile {
  id: number;
  name: string;
  type: string;
  size: number;
}

/** The subject's errors. */
export const FileErrors = {
  /** The body is not `multipart/form-data`. */
  NotMultipart: restError(400, 'bad_request', 'files.not_multipart', 'body is not multipart/form-data'),
  /** No file in the field. */
  NoFile: restError(400, 'bad_request', 'files.no_file', 'no file in the field'),
  /** File type not accepted. */
  BadType: restError(400, 'bad_request', 'files.bad_type', 'type not accepted'),
  /** File too large (5 MB). */
  TooLarge: restError(400, 'bad_request', 'files.too_large', 'file too large'),
  /** The file does not exist. */
  NotFound: restError(404, 'not_found', 'files.not_found', 'file does not exist'),
} as const;
