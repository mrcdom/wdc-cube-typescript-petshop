/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Hands Solid the instrumentation of all scopes, BEFORE any exists: `@Observable` installs
 * the accessors on the first instance of each class. Imported first by main.tsx.
 */
import { useSolidScopes } from 'wdc-cube-solid';

useSolidScopes();
