/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `files` (recurso `/files`): fotos, anexos e logos enviados. O conteúdo é público pelo id (o `<img>`
 * não leva o token); enviar pede sessão.
 */
import { restError } from '../rest_error';

/** Arquivo enviado (o registro). */
export interface UploadedFile {
  id: number;
  name: string;
  type: string;
  size: number;
}

/** Erros do assunto. */
export const FileErrors = {
  /** O corpo não é `multipart/form-data`. */
  NotMultipart: restError(400, 'bad_request', 'files.not_multipart', 'corpo não é multipart/form-data'),
  /** Nenhum arquivo no campo. */
  NoFile: restError(400, 'bad_request', 'files.no_file', 'nenhum arquivo no campo'),
  /** Tipo de arquivo não aceito. */
  BadType: restError(400, 'bad_request', 'files.bad_type', 'tipo não aceito'),
  /** Arquivo grande demais (5 MB). */
  TooLarge: restError(400, 'bad_request', 'files.too_large', 'arquivo grande demais'),
  /** O arquivo não existe. */
  NotFound: restError(404, 'not_found', 'files.not_found', 'arquivo inexistente'),
} as const;
