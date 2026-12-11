/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
/** A user's changed password (no record: the demo password applies). */
export interface PasswordRecord {
  /** User id. */
  id: number;
  hash: string;
}
