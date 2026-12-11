/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /files/:id` — the content of an uploaded file. Address action: the client does not run it, it only builds the
 * `src` of the `<img>` or the link (`new FileGet({ id: 9 }).url(session)`). Public and without simulated latency. Images are
 * served to display inline; other types, to download with the original name.
 */
import { RestUrlAction } from '../rest_action';
import { path } from '../rest_fields';
import { id } from '../codecs/index';
import type { RestBinary, RestOutcome, RestResponse, RestRoute } from '../rest_types';
import { FileErrors } from './file_types';

/** The content of a file. */
export class FileGet extends RestUrlAction<FileGet.Outcome, FileGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/files/:id' };

  // prettier-ignore
  /** The file. */
  @path('id', id) id!: number;

  override encode(outcome: FileGet.Outcome): RestResponse {
    const { content, name } = outcome;
    const inline = content.contentType.startsWith('image/');
    return {
      status: outcome.status,
      headers: {
        'Content-Disposition': inline ? 'inline' : `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
        'Cache-Control': 'private, max-age=86400',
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

  export const Errors = { NotFound: FileErrors.NotFound } as const;
}
