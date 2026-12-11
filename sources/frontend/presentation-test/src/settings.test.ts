/*
 * Configurações: seções como filhos (a ativa no endereço, todas vivas depois da visita), aparência como
 * preferência local (fora do endereço, mantida no recarregar), usuário como diálogo-place, API da demo.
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
describe('configurações', () => {
  it('seção padrão (unidade) fora do endereço; dados carregados da unidade da casca', async () => {
    const { h, unit, screen } = await start('/loja/configuracoes');
    expect(h.history.token).toBe('/loja/configuracoes');
    expect(unit).toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 1 } }));
    const section = screen().unidade as UnitSectionScope;
    expect(section).toBeInstanceOf(UnitSectionScope);
    expect(section.goal).toBe('180000.00');
    section.onSyncGoal('200000.00');
    await section.onSave();
    await h.settle();
    expect(unit).toHaveBeenCalledTimes(1);
    h.release();
  });

  it('trocar de seção não troca de face; voltar a uma seção não recarrega (fica viva)', async () => {
    const { h, unit, users, screen } = await start('/loja/configuracoes');
    const settings = screen();
    await settings.onSelectSection('usuarios');
    await h.settle();
    expect(h.history.token).toBe('/loja/configuracoes?cga=usuarios');
    expect((settings.usuarios as UsersSectionScope).rows.map((r) => r.login)).toEqual(['ana', 'bruno']);
    await settings.onSelectSection('unidade');
    await h.settle();
    expect(h.history.token).toBe('/loja/configuracoes');
    expect(unit).toHaveBeenCalledTimes(1);
    expect(users).toHaveBeenCalledTimes(1);
    h.release();
  });

  it('horários: domingo fechado, sábado até as 14h; feriado marcado e gravado', async () => {
    const { h, saveUnit, screen } = await start('/loja/configuracoes?cga=horarios');
    const hours = screen().horarios as HoursSectionScope;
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

  it('aparência: preferência fora do endereço, guardada e lida de novo (o "recarregar")', async () => {
    const applied: Appearance[] = [];
    AppearanceService.INSTANCE.install((appearance) => applied.push(appearance));
    const { h, screen } = await start('/loja/configuracoes?cga=aparencia');
    const look = screen().aparencia as AppearanceSectionScope;
    expect(look.themeIndex).toBe(0);
    look.onSyncTheme(1);
    look.onSyncLocale(1);
    look.onSyncDensity(1);
    await look.onApply();
    await h.settle();
    expect(h.history.token).toBe('/loja/configuracoes?cga=aparencia');
    expect(applied.at(-1)).toMatchObject({ theme: 'escuro', locale: 'en-US', density: 'compacta' });
    expect(readAppearance()).toMatchObject({ theme: 'escuro', locale: 'en-US' });
    h.release();

    // outra partida (F5): a preferência continua
    const again = await start('/loja/configuracoes?cga=aparencia');
    const look2 = again.screen().aparencia as AppearanceSectionScope;
    expect(look2.themeIndex).toBe(1);
    expect(look2.localeIndex).toBe(1);
    expect(look2.densityIndex).toBe(1);
    await look2.onReset();
    await again.h.settle();
    expect(localStorage.getItem('petshop:aparencia')).toBeNull();
    again.h.release();
  });

  it('API da demo: configuração e restaurar com confirmação', async () => {
    const { h, saveDemoConfig, restore, screen } = await start('/loja/configuracoes?cga=api');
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

describe('usuário (diálogo)', () => {
  it('link colado: o usuário no endereço; gravar avisa a lista; fechar volta', async () => {
    const { h, users, updateUser, screen } = await start('/loja/configuracoes/usuario?cga=usuarios&usa=2');
    expect(h.history.token).toBe('/loja/configuracoes/usuario?cga=usuarios&usa=2');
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
    expect(h.history.token).toBe('/loja/configuracoes?cga=usuarios');
    expect(screen().usuarios).toBeInstanceOf(UsersSectionScope);
    h.release();
  });

  it('novo usuário: login válido e senha; ganha id no endereço', async () => {
    const { h, createUser } = await start('/loja/configuracoes/usuario?cga=usuarios');
    const dialog = h.scope.dialog as SettingsUserScope;
    expect(dialog.isNew).toBe(true);
    dialog.onSyncName('Zeca Lima');
    dialog.onSyncLogin('Zeca');
    dialog.onSyncPassword('abcdef');
    await dialog.onSave();
    await h.settle();
    expect(createUser).toHaveBeenCalledWith(expect.objectContaining({ body: expect.objectContaining({ login: 'zeca', unitIds: [1] }) }));
    expect(h.history.token).toBe('/loja/configuracoes/usuario?cga=usuarios&usa=30');
    h.release();
  });
});
