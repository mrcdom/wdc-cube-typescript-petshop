/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The server's secret: the key of the MACs the server hands out and checks later — the signature of the file
 * addresses (`/files/:id?exp=…&sig=…`) and the key that seals a session's screen addresses (derived from the token).
 * It never leaves the server.
 *
 * Where it comes from is the host's decision: Nest reads `PETSHOP_URL_SECRET`; the service worker keeps one in its
 * IndexedDB (the browser shuts the worker down when idle, and the addresses handed out before must keep opening);
 * without one, a random secret per process (tests, a quick run) — then whatever was signed dies with the process.
 */
import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { toBase64Url } from './base64url';

/** A secret: text (UTF-8, at least 16 bytes), the bytes, or a loader (read once, before the first request). */
export type SecretSource = string | Uint8Array | (() => Promise<string | Uint8Array>);

const encoder = new TextEncoder();

/** 32 random bytes (the default secret, and a new one to keep). */
export function randomSecret(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(32));
}

function bytesOf(secret: string | Uint8Array): Uint8Array {
  const bytes = typeof secret === 'string' ? encoder.encode(secret) : secret;
  if (bytes.length < 16) throw new Error(`The server secret has at least 16 bytes; received ${bytes.length}`);
  return bytes;
}

/** The server's secret and the MACs made with it (HMAC-SHA256). */
export class ServerSecret {
  #key: Uint8Array | undefined;
  #loading: Promise<void> | undefined;

  constructor(source: SecretSource = randomSecret()) {
    if (typeof source === 'function') {
      this.#loading = source().then((loaded) => {
        this.#key = bytesOf(loaded);
      });
    } else {
      this.#key = bytesOf(source);
    }
  }

  /** Resolves once the secret is known (immediately, unless it comes from a loader). */
  async ready(): Promise<void> {
    await this.#loading;
  }

  /** HMAC-SHA256 of the text, base64url (43 characters). */
  mac(message: string): string {
    return toBase64Url(this.macBytes(message));
  }

  /** HMAC-SHA256 of the text (32 bytes). */
  macBytes(message: string): Uint8Array {
    if (!this.#key) throw new Error('The server secret is still loading: await ready() before serving');
    return hmac(sha256, this.#key, encoder.encode(message));
  }

  /** Does `given` equal the text's MAC? Compared in constant time. */
  verify(message: string, given: string): boolean {
    const expected = this.mac(message);
    if (given.length !== expected.length) return false;
    let difference = 0;
    for (let index = 0; index < expected.length; index++) difference |= expected.charCodeAt(index) ^ given.charCodeAt(index);
    return difference === 0;
  }
}
