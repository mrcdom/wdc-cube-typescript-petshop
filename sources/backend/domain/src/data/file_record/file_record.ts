/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
/** Arquivo enviado (foto, anexo, logo); o conteúdo fica no armazenamento de blobs. */
export interface FileRecord {
  id: number;
  name: string;
  type: string;
  size: number;
  createdAt: string;
  userId: number | null;
}
