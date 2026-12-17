/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The server's implementations of the actions (`ApiImpl`) and their installation: at its boot, before anything else,
 * a server (the worker's API, Nest) makes each implementation the listener of its action's class, so the actions its
 * own code runs (`new XxxVerb(…).run(serverSession)`) run in the process. The subjects not converted yet are served
 * by their Resources (`actionRoute`).
 */
import type { ApiImpl } from './rest/api-impl';
import { CAMPAIGN_API } from './resources/campaigns/index';

/** Every implementation of an action. */
export const SERVER_API: readonly ApiImpl[] = [...CAMPAIGN_API];

/** Installs every implementation as its action's listener (idempotent: the implementations keep no state). */
export function installServerApi(): void {
  for (const impl of SERVER_API) impl.install();
}
