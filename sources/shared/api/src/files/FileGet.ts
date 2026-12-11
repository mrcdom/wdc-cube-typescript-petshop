/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /files/:id?exp=<epoch seconds>&sig=<HMAC>` — the content of an uploaded file. Address action, public (the `<img>`
 * does not carry the token) and without simulated latency, but the address is signed by the server: `sig` is the
 * HMAC-SHA256 of `<id>.<exp>` under the server secret (base64url), valid until `exp`. The client does not build it:
 * the API responses carry it (`url` fields, relative to the API base). Missing, tampered with or expired: 403
 * `files.forbidden`. Images are served to display inline; other types, to download with the original name.
 */
import { RestUrlAction } from '../rest_action';
import { path, query } from '../rest_fields';
import { id, num, text } from '../codecs/index';
import type { RestBinary, RestOutcome, RestResponse, RestRoute } from '../rest_types';
import { FileErrors } from './file_types';

/** The content of a file. */
export class FileGet extends RestUrlAction<FileGet.Outcome, FileGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/files/:id' };

  /** The file. */
  @path('id', id)     id!: number;
  /** Until when the address is valid (epoch seconds). */
  @query('exp', num)  exp?: number;
  /** The server's signature of `<id>.<exp>`. */
  @query('sig', text) sig?: string;

  override encode(outcome: FileGet.Outcome): RestResponse {
    const { content, name } = outcome;
    const inline = content.contentType.startsWith('image/');
    return {
      status: outcome.status,
      headers: {
        'Content-Disposition': inline ? 'inline' : `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
        // no longer than the signed address lives
        'Cache-Control': 'private, max-age=3600',
        // an uploaded SVG does not run script in the application's origin
        'Content-Security-Policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox",
      },
      body: content,
    };
  }
}

export namespace FileGet {
  export interface Outcome extends RestOutcome {
    /** The bytes and the type. */
    content: RestBinary;
    /** The original name. */
    name: string;
  }

  export const Errors = { NotFound: FileErrors.NotFound, Forbidden: FileErrors.Forbidden } as const;
}
