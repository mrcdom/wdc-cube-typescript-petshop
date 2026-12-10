/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `files` no servidor: os Resources e a regra de guardar envios.
 */
import type { ResourceClass } from '../../rest/resource';
import { FileCreateResource } from './FileCreateResource';
import { FileGetResource } from './FileGetResource';

export { ALLOWED_TYPES, MAX_FILE_BYTES, saveUploads, storeUploads } from './uploads';
export { FileCreateResource, FileGetResource };

/** Os Resources do assunto, na ordem de busca do roteador. */
export const FILE_RESOURCES: readonly ResourceClass[] = [FileCreateResource, FileGetResource];
