/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `files` (resource `/files`): uploaded photos and attachments. The content is reached through an address the
 * server signs (`files/<id>?exp=…&sig=…`: the `<img>` does not carry the token), handed out in the API responses
 * (`url` fields); the client never builds it. Uploading requires a session.
 */
import { restError } from '../rest_error';

/** Uploaded file (the record) and its signed address. */
export interface UploadedFile {
  id: number;
  name: string;
  type: string;
  size: number;
  /** The content's signed address, relative to the API base (`files/7?exp=…&sig=…`). */
  url: string;
}

/** A file the client shows or opens: the id (for the operations) and its signed address (relative to the API base). */
export interface FileLink {
  id: number;
  url: string;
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
  /** The address is not signed by the server, was tampered with or expired. */
  Forbidden: restError(403, 'forbidden', 'files.forbidden', 'file address not signed, tampered with or expired'),
} as const;
