/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
/** An uploaded file as the seed and the generic repository store it (the content lives in the blob storage). */
export interface StoredFile {
  id: number;
  name: string;
  type: string;
  size: number;
  createdAt: string;
  userId: number | null;
}
