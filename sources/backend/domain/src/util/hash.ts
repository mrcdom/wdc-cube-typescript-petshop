/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * 32-bit text hash (FNV-1a): stable ids for drawings, password digests of the demo and the seed's random generators.
 */

/** 32-bit hash of a text (FNV-1a). */
export function hashText(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
