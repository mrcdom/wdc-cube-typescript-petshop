/*
 * The options a test gives its API.
 */
import type { ServerOptions } from 'petshop-backend-business';
import type { PersistenceBackendOptions } from 'petshop-backend-persistence';

/**
 * Test API options beyond the fixed ones (clock, sleep, secret; the demo's today and now, the fixed ones by default),
 * and the outbox's drains (`searchOutbox`: the SQL backends only, not Nest's).
 */
export type TestOptions = Pick<ServerOptions, 'clock' | 'sleep' | 'secret' | 'today' | 'now'> & Pick<PersistenceBackendOptions, 'searchOutbox'>;
