/*
 * The guard and the shell: entry by profile, refusal by section, unit and sign-out.
 */
import { SignInScope } from 'petshop-frontend-presentation/account';
import { SessionDelete } from 'petshop-shared-api';
import { HttpClient } from 'petshop-frontend-presentation/infra';
import { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { CustomerListScope } from 'petshop-frontend-presentation/customers';
import { DashboardScope } from 'petshop-frontend-presentation/dashboard';
import { PosScope } from 'petshop-frontend-presentation/pos';
import { ScheduleScope } from 'petshop-frontend-presentation/schedule';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockAction, screenOf, sessionOf, startPetshop } from './harness';

afterEach(() => vi.restoreAllMocks());

describe('in', () => {
  it.each([
    ['manager', '/store/dashboard', DashboardScope],
    ['receptionist', '/store/schedule', ScheduleScope],
    ['veterinarian', '/store/schedule', ScheduleScope],
    ['groomer', '/store/schedule', ScheduleScope],
    ['cashier', '/store/pos', PosScope],
  ] as const)('%s enters %s', async (profile, token, Screen) => {
    const h = await startPetshop('', { session: sessionOf(profile) });
    expect(h.history.token).toBe(token);
    expect(h.scope.body).toBeInstanceOf(RestrictedScope);
    expect(screenOf(h)).toBeInstanceOf(Screen);
    h.release();
  });

  it('the shell shows the user and only the profile\'s sections, with the current one marked', async () => {
    const h = await startPetshop('/store/schedule', { session: sessionOf('receptionist') });
    const shell = h.scope.body as RestrictedScope;
    expect(shell.userName).toBe('Ana Ribeiro');
    expect(shell.profileLabel).toBe('Recepção');
    expect(shell.menu.map((item) => item.label)).toEqual(['Agenda', 'Tutores', 'Pets', 'PDV', 'Vendas']);
    expect(shell.menu.filter((item) => item.current).map((item) => item.label)).toEqual(['Agenda']);
    h.release();
  });

  it('a section outside the profile redirects to the profile\'s entry, without its parameter', async () => {
    const h = await startPetshop('/store/settings?cga=users', { session: sessionOf('receptionist') });
    expect(h.history.token).toBe('/store/schedule');
    expect(screenOf(h)).toBeInstanceOf(ScheduleScope);
    h.release();
  });

  it('the menu leads to the section (the concept opens the list)', async () => {
    const h = await startPetshop('/store/schedule', { session: sessionOf('manager') });
    const shell = h.scope.body as RestrictedScope;
    await shell.menu.find((item) => item.label === 'Tutores')!.onSelect();
    await h.settle();
    expect(h.history.token).toBe('/store/customers/list');
    expect(screenOf(h)).toBeInstanceOf(CustomerListScope);
    expect(shell.menu.find((item) => item.current)!.label).toBe('Tutores');
    h.release();
  });
});

describe('unit', () => {
  it('only one of the user\'s units is valid; the default one stays out of the address', async () => {
    let h = await startPetshop('/store/schedule?lja=2', { session: sessionOf() });
    expect(h.history.token).toBe('/store/schedule?lja=2');
    expect((h.scope.body as RestrictedScope).unitId).toBe(2);
    h.release();

    h = await startPetshop('/store/schedule?lja=9', { session: sessionOf() });
    expect(h.history.token).toBe('/store/schedule');
    expect((h.scope.body as RestrictedScope).unitId).toBe(1);
    h.release();
  });

  it('switching the unit changes the address without changing screen', async () => {
    const h = await startPetshop('/store/schedule?aga=2026-12-04', { session: sessionOf() });
    const shell = h.scope.body as RestrictedScope;
    const schedule = screenOf(h);
    await shell.onSelectUnit(2);
    await h.settle();
    expect(h.history.token).toBe('/store/schedule?lja=2&aga=2026-12-04');
    expect(screenOf(h)).toBe(schedule);
    expect(shell.unitIndex).toBe(1);
    h.release();
  });
});

describe('sign-out', () => {
  it('signing out closes the session and goes back to sign-in', async () => {
    const h = await startPetshop('/store/dashboard', { session: sessionOf() });
    const signOut = mockAction(SessionDelete, () => ({}));
    await (h.scope.body as RestrictedScope).onSignOut();
    await h.settle();
    expect(signOut).toHaveBeenCalled();
    expect(h.history.token).toBe('/account/sign-in');
    expect(h.scope.body).toBeInstanceOf(SignInScope);
    expect(h.app.session).toBeUndefined();
    h.release();
  });

  it('signing out with the server down: the local session is already gone, so it goes to sign-in anyway', async () => {
    const h = await startPetshop('/store/dashboard', { session: sessionOf() });
    mockAction(SessionDelete, () => {
      throw new Error('fora do ar');
    });
    await (h.scope.body as RestrictedScope).onSignOut();
    await h.settle();
    expect(h.history.token).toBe('/account/sign-in');
    expect(h.scope.body).toBeInstanceOf(SignInScope);
    expect(h.app.session).toBeUndefined();
    h.release();
  });

  it('expired session (401): notice and sign-in with the destination', async () => {
    const h = await startPetshop('/store/schedule?aga=2026-12-04', { session: sessionOf() });
    HttpClient.INSTANCE.onUnauthorized?.();
    await h.settle();
    expect(h.scope.alert?.title).toBe('Sessão encerrada');
    expect((h.scope.body as SignInScope).next).toBe('/store/schedule?aga=2026-12-04');
    h.release();
  });
});
