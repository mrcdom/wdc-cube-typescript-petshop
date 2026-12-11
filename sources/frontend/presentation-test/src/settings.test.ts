/*
 * Settings: sections as children (the active one in the address, all alive after being visited), appearance as a
 * local preference (out of the address, kept on reload), user as a dialog place, demo API.
 */
import {
  ApiSectionScope,
  AppearanceService,
  AppearanceSectionScope,
  HoursSectionScope,
  readAppearance,
  SettingsUserScope,
  UnitSectionScope,
  UsersSectionScope,
  type Appearance,
} from 'petshop-frontend-presentation/settings';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage, start } from './settings.fixture';

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
describe('settings', () => {
  it('default section (unit) out of the address; data loaded from the shell\'s unit', async () => {
    const { h, unit, screen } = await start('/store/settings');
    expect(h.history.token).toBe('/store/settings');
    expect(unit).toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 1 } }));
    const section = screen().unit as UnitSectionScope;
    expect(section).toBeInstanceOf(UnitSectionScope);
    expect(section.goal).toBe('180000.00');
    section.onSyncGoal('200000.00');
    await section.onSave();
    await h.settle();
    expect(unit).toHaveBeenCalledTimes(1);
    h.release();
  });

  it('switching sections does not change the face; going back to a section does not reload (it stays alive)', async () => {
    const { h, unit, users, screen } = await start('/store/settings');
    const settings = screen();
    await settings.onSelectSection('users');
    await h.settle();
    expect(h.history.token).toBe('/store/settings?cga=users');
    expect((settings.users as UsersSectionScope).rows.map((r) => r.login)).toEqual(['ana', 'bruno']);
    await settings.onSelectSection('unit');
    await h.settle();
    expect(h.history.token).toBe('/store/settings');
    expect(unit).toHaveBeenCalledTimes(1);
    expect(users).toHaveBeenCalledTimes(1);
    h.release();
  });

  it('hours: Sunday closed, Saturday until 14h; a holiday marked and saved', async () => {
    const { h, saveUnit, screen } = await start('/store/settings?cga=hours');
    const hours = screen().hours as HoursSectionScope;
    expect(hours.days[0]!.open).toBe(false);
    expect(hours.days[6]!.end).toBe('14:00');
    await hours.onToggleHoliday('2026-11-15');
    await h.settle();
    expect(hours.holidayLabels).toEqual(['15/11/2026', '25/12/2026']);
    hours.days[1]!.onSyncEnd('07:00');
    await hours.onSave();
    await h.settle();
    expect(hours.messageIsError).toBe(true);
    expect(saveUnit).not.toHaveBeenCalled();
    hours.days[1]!.onSyncEnd('19:00');
    await hours.onSave();
    await h.settle();
    expect(saveUnit).toHaveBeenCalledWith(
      expect.objectContaining({ pathParams: { id: 1 }, body: expect.objectContaining({ holidays: ['2026-11-15', '2026-12-25'] }) }),
    );
    h.release();
  });

  it('appearance: a preference out of the address, stored and read again (the "reload")', async () => {
    const applied: Appearance[] = [];
    AppearanceService.INSTANCE.install((appearance) => applied.push(appearance));
    const { h, screen } = await start('/store/settings?cga=appearance');
    const look = screen().appearance as AppearanceSectionScope;
    expect(look.themeIndex).toBe(0);
    look.onSyncTheme(1);
    look.onSyncLocale(1);
    look.onSyncDensity(1);
    await look.onApply();
    await h.settle();
    expect(h.history.token).toBe('/store/settings?cga=appearance');
    expect(applied.at(-1)).toMatchObject({ theme: 'dark', locale: 'en-US', density: 'compact' });
    expect(readAppearance()).toMatchObject({ theme: 'dark', locale: 'en-US' });
    h.release();

    // another start (F5): the preference remains
    const again = await start('/store/settings?cga=appearance');
    const look2 = again.screen().appearance as AppearanceSectionScope;
    expect(look2.themeIndex).toBe(1);
    expect(look2.localeIndex).toBe(1);
    expect(look2.densityIndex).toBe(1);
    await look2.onReset();
    await again.h.settle();
    expect(localStorage.getItem('petshop:appearance')).toBeNull();
    again.h.release();
  });

  it('demo API: configuration and restore with confirmation', async () => {
    const { h, saveDemoConfig, restore, screen } = await start('/store/settings?cga=api');
    const api = screen().api as ApiSectionScope;
    expect(api.failIndex).toBe(1);
    expect(api.journalLabel).toBe('7 alterações guardadas');
    api.onSyncLatency(0, 2000);
    api.onSyncFail(0);
    await api.onSaveConfig();
    await h.settle();
    expect(saveDemoConfig).toHaveBeenCalledWith(expect.objectContaining({ body: { latencyMin: 0, latencyMax: 2000, failRate: 0 } }));
    await api.onAskRestore();
    await h.settle();
    expect(api.confirmingRestore).toBe(true);
    await api.onRestore();
    await h.settle();
    expect(restore).toHaveBeenCalled();
    expect(api.restoring).toBe(false);
    expect(api.journal).toBe(0);
    h.release();
  });
});

describe('user (dialog)', () => {
  it('pasted link: the user in the address; saving notifies the list; closing goes back', async () => {
    const { h, users, updateUser, screen } = await start('/store/settings/user?cga=users&usa=2');
    expect(h.history.token).toBe('/store/settings/user?cga=users&usa=2');
    const dialog = h.scope.dialog as SettingsUserScope;
    expect(dialog.name).toBe('Bruno Carvalho');
    expect(dialog.isSelf).toBe(false);
    dialog.onSyncPassword('123');
    await dialog.onSave();
    await h.settle();
    expect(dialog.message).toMatch(/6 caracteres/);
    dialog.onSyncPassword('segura123');
    dialog.onSyncUnit(2, true);
    await dialog.onSave();
    await h.settle();
    expect(updateUser).toHaveBeenCalledWith(
      expect.objectContaining({ pathParams: { id: 2 }, body: { name: 'Bruno Carvalho', profile: 'receptionist', unitIds: [1, 2], password: 'segura123' } }),
    );
    expect(users).toHaveBeenCalledTimes(2);
    await dialog.onClose();
    await h.settle();
    expect(h.history.token).toBe('/store/settings?cga=users');
    expect(screen().users).toBeInstanceOf(UsersSectionScope);
    h.release();
  });

  it('new user: valid login and password; gets an id in the address', async () => {
    const { h, createUser } = await start('/store/settings/user?cga=users');
    const dialog = h.scope.dialog as SettingsUserScope;
    expect(dialog.isNew).toBe(true);
    dialog.onSyncName('Zeca Lima');
    dialog.onSyncLogin('Zeca');
    dialog.onSyncPassword('abcdef');
    await dialog.onSave();
    await h.settle();
    expect(createUser).toHaveBeenCalledWith(expect.objectContaining({ body: expect.objectContaining({ login: 'zeca', unitIds: [1] }) }));
    expect(h.history.token).toBe('/store/settings/user?cga=users&usa=30');
    h.release();
  });
});
