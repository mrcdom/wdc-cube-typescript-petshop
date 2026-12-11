/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `session` subject on the server: the Resources (the table the worker router uses) and the common rules.
 */
import type { ResourceClass } from '../../rest/resource';
import { SessionCreateResource } from './SessionCreateResource';
import { SessionDeleteResource } from './SessionDeleteResource';
import { SessionGetResource } from './SessionGetResource';
import { SessionRecoverResource } from './SessionRecoverResource';

export { addressKeyOf, checkPassword, newToken, passwordHash, userIdOfToken } from './credentials';
export { sessionOf } from './session_mapping';
export { SessionCreateResource, SessionDeleteResource, SessionGetResource, SessionRecoverResource };

/** The subject's Resources, in the router's lookup order. */
export const SESSION_RESOURCES: readonly ResourceClass[] = [SessionCreateResource, SessionGetResource, SessionDeleteResource, SessionRecoverResource];
