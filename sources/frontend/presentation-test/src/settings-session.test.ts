/*
 * Settings: the session after saving.
 */
import { SessionGet, UserUpdate } from 'petshop-shared-api';
import type { Session } from 'petshop-frontend-presentation/domain';
import type { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { SettingsUserScope, UnitSectionScope } from 'petshop-frontend-presentation/settings';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockAction, sessionOf } from './harness';
import { memoryStorage, USERS, start } from './settings.fixture';

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
describe('session after saving', () => {
  /** The session the server returns after saving (the start uses `sessionOf('manager')`). */
  const sessionAfter = (change: (session: Session) => void): Session => {
    const session = sessionOf('manager');
    change(session);
    return session;
  };
  const shellOf = (h: { scope: { body?: unknown } }) => h.scope.body as RestrictedScope;

  it('saving the unit updates the shell\'s picker and the name in Settings', async () => {
    const { h, screen } = await start('/store/settings');
    const shell = shellOf(h);
    expect(shell.units[0]!.label).toBe('São Paulo (SP)');
    const changed = sessionAfter((s) => (s.units[0]!.name = 'São Paulo Centro'));
    const current = mockAction(SessionGet, () => ({ session: changed }));
    const section = screen().unit as UnitSectionScope;
    section.onSyncName('São Paulo Centro');
    await section.onSave();
    await h.settle();
    expect(current).toHaveBeenCalled();
    expect(shell.units[0]!.label).toBe('São Paulo Centro (SP)');
    expect(shell.unitIndex).toBe(0);
    expect(screen().unitLabel).toBe('São Paulo Centro');
    expect(h.history.token).toBe('/store/settings');
    h.release();
  });

  it('saving another user does not reread the session', async () => {
    const { h } = await start('/store/settings/user?cga=users&usa=2');
    const current = mockAction(SessionGet, () => ({ session: sessionOf('manager') }));
    const dialog = h.scope.dialog as SettingsUserScope;
    await dialog.onSave();
    await h.settle();
    expect(current).not.toHaveBeenCalled();
    h.release();
  });

  it('the user themselves: new name in the header; without the current unit, the shell moves to the default one and warns', async () => {
    const { h } = await start('/store/settings/user?lja=2&cga=users&usa=1');
    const shell = shellOf(h);
    expect(shell.unitId).toBe(2);
    const updateUser = mockAction(UserUpdate, (action) => ({ user: { ...USERS[0]!, ...(action.body as object), id: 1 } }));
    const changed = sessionAfter((s) => {
      s.user.name = 'Ana R. Lima';
      s.user.unitIds = [1];
      s.units = s.units.slice(0, 1);
    });
    mockAction(SessionGet, () => ({ session: changed }));
    const dialog = h.scope.dialog as SettingsUserScope;
    expect(dialog.isSelf).toBe(true);
    dialog.onSyncName('Ana R. Lima');
    dialog.onSyncUnit(2, false);
    await dialog.onSave();
    await h.settle();
    expect(updateUser).toHaveBeenCalledWith(
      expect.objectContaining({ pathParams: { id: 1 }, body: expect.objectContaining({ name: 'Ana R. Lima', unitIds: [1] }) }),
    );
    expect(shell.userLabel).toBe('Ana R. Lima · Gerente');
    expect(shell.units.map((unit) => unit.id)).toEqual([1]);
    expect(shell.unitId).toBe(1);
    expect(h.history.token).toBe('/store/settings/user?cga=users&usa=1');
    expect(h.scope.alert?.title).toBe('Unidade alterada');
    expect(h.scope.dialog).toBe(dialog); // the dialog stays open, on the default unit
    expect(dialog.units.map((unit) => unit.id)).toEqual([1]); // the checkboxes follow the reread session
    h.release();
  });

  it('the user\'s own profile changed: the menu follows the new profile and the guard leaves Settings', async () => {
    const { h } = await start('/store/settings/user?cga=users&usa=1');
    const shell = shellOf(h);
    const menuBefore = shell.menu;
    mockAction(UserUpdate, (action) => ({ user: { ...USERS[0]!, ...(action.body as object), id: 1 } }));
    const changed = sessionAfter((s) => (s.user.profile = 'receptionist'));
    mockAction(SessionGet, () => ({ session: changed }));
    const dialog = h.scope.dialog as SettingsUserScope;
    dialog.onSyncProfile(1); // receptionist
    await dialog.onSave();
    await h.settle();
    expect(shell.profileLabel).toBe('Recepção');
    expect(shell.menu.map((item) => item.identity)).not.toContain('settings');
    // the items that stay are the same objects
    const schedule = shell.menu.find((item) => item.identity === 'schedule');
    expect(menuBefore).toContain(schedule);
    expect(h.history.token.startsWith('/store/settings')).toBe(false);
    expect(h.scope.dialog).toBeUndefined();
    h.release();
  });
});
