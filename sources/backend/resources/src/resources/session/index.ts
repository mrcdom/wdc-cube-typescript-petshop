/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `session` no servidor: os Resources (a tabela que o roteador do worker usa) e as regras comuns.
 */
import type { ResourceClass } from '../../rest/resource';
import { SessionCreateResource } from './SessionCreateResource';
import { SessionDeleteResource } from './SessionDeleteResource';
import { SessionGetResource } from './SessionGetResource';
import { SessionRecoverResource } from './SessionRecoverResource';

export { checkPassword, newToken, passwordHash, userIdOfToken } from './credentials';
export { sessionOf } from './session_mapping';
export { SessionCreateResource, SessionDeleteResource, SessionGetResource, SessionRecoverResource };

/** Os Resources do assunto, na ordem de busca do roteador. */
export const SESSION_RESOURCES: readonly ResourceClass[] = [SessionCreateResource, SessionGetResource, SessionDeleteResource, SessionRecoverResource];
