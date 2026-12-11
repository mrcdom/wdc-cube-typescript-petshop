/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The signed file addresses, the rule of the `files` subject: `GET /files/:id` is public (an `<img>` does not carry the
 * token), so the server hands out only addresses it signed, and checks the signature when the content is asked for.
 *
 *   files/<id>?exp=<epoch seconds>&sig=<base64url HMAC-SHA256(secret, "<id>.<exp>")>
 *
 * Valid for an hour, with `exp` rounded up to a 10-minute bucket: the same file gets the same address for ten minutes
 * (stable `src`, the browser cache works), and each one lives between 60 and 70 minutes. The client never builds one:
 * the API responses carry them (`url`, `photoUrl`, `photos`, `attachments`).
 */
import type { FileLink } from 'petshop-shared-api';
import type { ServerSecret } from '../../rest/server-secret';

/** How long an address is valid at least (seconds). */
export const FILE_URL_TTL_SECONDS = 60 * 60;

/** The bucket `exp` is rounded up to (seconds): the window in which a file's address does not change. */
export const FILE_URL_BUCKET_SECONDS = 10 * 60;

/** Signs and checks the file addresses. */
export class FileUrls {
  constructor(
    private readonly secret: ServerSecret,
    /** Now, in ms (the server's clock). */
    private readonly clock: () => number,
  ) {}

  /** The file's signed address, relative to the API base. */
  url(id: number): string {
    const now = Math.floor(this.clock() / 1000);
    const exp = Math.ceil((now + FILE_URL_TTL_SECONDS) / FILE_URL_BUCKET_SECONDS) * FILE_URL_BUCKET_SECONDS;
    return `files/${id}?exp=${exp}&sig=${this.secret.mac(`${id}.${exp}`)}`;
  }

  /** The file as the client receives it: the id and the signed address. */
  link(id: number): FileLink {
    return { id, url: this.url(id) };
  }

  /** The record with its signed address (`id` → `url`). */
  withUrl<T extends { id: number }>(file: T): T & { url: string } {
    return { ...file, url: this.url(file.id) };
  }

  /** Was this address signed by the server, for this file, and is it still valid? */
  verify(id: number, exp: number | undefined, sig: string | undefined): boolean {
    if (exp === undefined || sig === undefined || !Number.isSafeInteger(exp)) return false;
    if (exp < Math.floor(this.clock() / 1000)) return false;
    return this.secret.verify(`${id}.${exp}`, sig);
  }
}
