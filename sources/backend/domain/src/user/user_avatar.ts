/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A user's avatar: the initials (from the name) and the hue (from the id).
 */

/** Initials of the first and last names. */
export function initialsOf(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase();
}

/** Avatar hue of an id. */
export function hueOf(id: number): number {
  return ((id - 1) * 67 + 200) % 360;
}
