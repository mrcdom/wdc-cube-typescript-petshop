/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `session` subject on the server: the action implementations (the listeners installed at the server's boot, and the routes the worker's router uses) and the common rules.
 */
import type { ApiImpl } from '../../rest/api-impl';
import { SessionCreateImpl } from './SessionCreateImpl';
import { SessionDeleteImpl } from './SessionDeleteImpl';
import { SessionGetImpl } from './SessionGetImpl';
import { SessionRecoverImpl } from './SessionRecoverImpl';

export { addressKeyOf, checkPassword, newToken, passwordHash, userIdOfToken } from './credentials';
export { sessionOf } from './session_mapping';
export { SessionCreateImpl, SessionDeleteImpl, SessionGetImpl, SessionRecoverImpl };

/** The subject's implementations, in the router's lookup order. */
export const SESSION_API: readonly ApiImpl[] = [new SessionCreateImpl(), new SessionGetImpl(), new SessionDeleteImpl(), new SessionRecoverImpl()];
