/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * base64url without padding (RFC 4648 §5): how the server's MACs and keys travel in JSON and in addresses.
 */

/** The bytes as base64url, without `=`. */
export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
