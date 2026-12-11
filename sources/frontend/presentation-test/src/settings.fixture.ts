/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Data and test doubles of the Settings tests: localStorage, the unit, the users and the start with the
 * actions answered.
 */
import {
  DemoConfigGet,
  DemoConfigUpdate,
  DemoRestore,
  DemoStateGet,
  UnitGet,
  UnitUpdate,
  UserCreate,
  UserGet,
  UserQuery,
  UserUpdate,
} from 'petshop-shared-api';
import type { Unit, User } from 'petshop-frontend-presentation/domain';
import { SettingsScope } from 'petshop-frontend-presentation/settings';
import { mockAction, screenOf, sessionOf, startPetshop } from './harness';

/** Test double for localStorage (the test runs with no DOM). */
export function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  };
}
export const UNIT: Unit = {
  id: 1,
  name: 'São Paulo',
  city: 'São Paulo',
  state: 'SP',
  lat: 0,
  long: 0,
  hours: [null, ['08:00', '18:00'], ['08:00', '18:00'], ['08:00', '18:00'], ['08:00', '18:00'], ['08:00', '18:00'], ['08:00', '14:00']],
  holidays: ['2026-12-25'],
  monthlyGoal: 18_000_000,
};

export const USERS: User[] = [
  { id: 1, name: 'Ana Ribeiro', login: 'ana', profile: 'manager', unitIds: [1, 2], initials: 'AR', hue: 1 },
  { id: 2, name: 'Bruno Carvalho', login: 'bruno', profile: 'receptionist', unitIds: [1], initials: 'BC', hue: 2 },
];

export async function start(location: string) {
  const spies = {
    unit: mockAction(UnitGet, () => ({ unit: UNIT })),
    saveUnit: mockAction(UnitUpdate, (action) => ({ unit: { ...UNIT, ...(action.body as object) } })),
    users: mockAction(UserQuery, () => ({ users: USERS })),
    user: mockAction(UserGet, (action) => ({ user: USERS.find((u) => u.id === action.pathParams['id'])! })),
    createUser: mockAction(UserCreate, (action) => ({ user: { ...USERS[1]!, ...(action.body as object), id: 30 } })),
    updateUser: mockAction(UserUpdate, (action) => ({ user: { ...USERS[1]!, ...(action.body as object), id: Number(action.pathParams['id']) } })),
    demoConfig: mockAction(DemoConfigGet, () => ({ config: { latencyMin: 150, latencyMax: 600, failRate: 0.05, anchor: '2026-12-04', seedVersion: 1 } })),
    demoState: mockAction(DemoStateGet, () => ({
      state: {
        anchor: '2026-12-04',
        seedVersion: 1,
        seedMs: 300,
        config: { latencyMin: 150, latencyMax: 600, failRate: 0.05 },
        counts: { customers: 2400, pets: 3600 },
        journal: { changes: 7, blobBytes: 0 },
      },
    })),
    saveDemoConfig: mockAction(DemoConfigUpdate, (action) => ({
      config: { latencyMin: 150, latencyMax: 600, failRate: 0.05, ...(action.body as object), anchor: '2026-12-04', seedVersion: 1 },
    })),
    restore: mockAction(DemoRestore, () => ({ restored: { anchor: '2026-12-04', seedMs: 250, counts: { customers: 2400 } } })),
  };
  const h = await startPetshop(location, { session: sessionOf('manager') });
  return { h, ...spies, screen: () => screenOf(h) as SettingsScope };
}
