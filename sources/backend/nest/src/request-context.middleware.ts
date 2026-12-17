/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Opens the request context (`RequestContext`) and reads the body. Nest's body parser is turned off: the body is
 * read here, whole, so the same rule as the neutral router applies — the JSON is read by the route that asks for it,
 * without looking at `Content-Type`, and a malformed JSON is only an error (400 `request.badJson`) if the route
 * requires an object (the action's body field decides: its codec, `object` or `lenient`). `req.body` holds the parsed value
 * (`FormData` for multipart, or `BAD_FORM`), `BAD_JSON` (from the core) or `undefined` (empty); `req.rawBody`
 * holds the bytes (the import CSV spreadsheet, read as it came).
 */
import { Inject, Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { type PetshopBackend } from 'petshop-backend-domain';
import { BAD_FORM, BAD_JSON, negotiate, Translator, type Server } from 'petshop-backend-business';
import { RequestContext, RequestState } from './request-context';
import { BACKEND, CORE_SERVER } from './tokens';

/** Body size cap (demo photos and attachments). */
const MAX_BODY = 25 * 1024 * 1024;

/** The Express request with the body read. */
export interface PetshopRequest extends Request {
  rawBody?: Buffer;
}

/**
 * The body as the action's fields receive it (the same shape as the worker): `multipart/form-data` becomes a Fetch API
 * `FormData` (read from the bytes by a `Request`; unreadable = `BAD_FORM`), the rest is JSON if it parses
 * (`BAD_JSON` if not).
 */
async function parseBody(raw: Buffer, type: string): Promise<unknown> {
  if (type.startsWith('multipart/form-data')) {
    return new Request('http://localhost/', { method: 'POST', headers: { 'Content-Type': type }, body: new Uint8Array(raw) }).formData().catch(() => BAD_FORM);
  }
  if (!raw.length) return undefined;
  try {
    return JSON.parse(raw.toString('utf8'));
  } catch {
    return BAD_JSON;
  }
}

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  constructor(
    @Inject(BACKEND) private readonly backend: PetshopBackend,
    @Inject(CORE_SERVER) private readonly server: Server,
  ) {}

  use(req: PetshopRequest, res: Response, next: NextFunction): void {
    const state = new RequestState(Translator.of(negotiate(req.headers['accept-language'] ?? null)), this.backend, this.server);
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        res.status(413).json({ code: 'bad_request', message: 'payload too large' });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('error', next);
    req.on('end', () => {
      if (size > MAX_BODY) return;
      req.rawBody = Buffer.concat(chunks);
      parseBody(req.rawBody, req.headers['content-type'] ?? '').then((body) => {
        req.body = body;
        RequestContext.run(state, () => next());
      }, next);
    });
  }
}
