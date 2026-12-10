/*
 * Configurações: seções como filhos (a ativa no endereço, todas vivas depois da visita), aparência como
 * preferência local (fora do endereço, mantida no recarregar), usuário como diálogo-place, API da demo; e o tour.
 */
import {
  DemoConfigGet,
  DemoConfigUpdate,
  DemoRestore,
  DemoStateGet,
  SessionGet,
  UnitGet,
  UnitUpdate,
  UserCreate,
  UserGet,
  UserQuery,
  UserUpdate,
} from 'petshop-shared-api';
import type { Session, Unit, User } from 'petshop-frontend-presentation/domain';
import type { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import {
  ApiSectionScope,
  AppearanceService,
  AppearanceSectionScope,
  HoursSectionScope,
  readAppearance,
  SettingsScope,
  SettingsUserScope,
  UnitSectionScope,
  UsersSectionScope,
  type Appearance,
} from 'petshop-frontend-presentation/settings';
import { TourScope } from 'petshop-frontend-presentation/tour';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockAction, screenOf, sessionOf, startPetshop } from './harness';

/** Dublê do localStorage (o teste roda sem DOM). */
function memoryStorage(): Storage {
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

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const UNIT: Unit = {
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

const USERS: User[] = [
  { id: 1, name: 'Ana Ribeiro', login: 'ana', profile: 'gerente', unitIds: [1, 2], initials: 'AR', hue: 1 },
  { id: 2, name: 'Bruno Carvalho', login: 'bruno', profile: 'recepcao', unitIds: [1], initials: 'BC', hue: 2 },
];

async function start(location: string) {
  const spies = {
    unit: mockAction(UnitGet, () => ({ unit: UNIT })),
    saveUnit: mockAction(UnitUpdate, (action) => ({ unit: { ...UNIT, ...(action.body as object) } })),
    users: mockAction(UserQuery, () => ({ users: USERS })),
    user: mockAction(UserGet, (action) => ({ user: USERS.find((u) => u.id === action.pathParams['id'])! })),
    createUser: mockAction(UserCreate, (action) => ({ user: { ...USERS[1]!, ...(action.body as object), id: 30 } })),
    updateUser: mockAction(UserUpdate, (action) => ({ user: { ...USERS[1]!, ...(action.body as object), id: Number(action.pathParams['id']) } })),
    demoConfig: mockAction(DemoConfigGet, () => ({ config: { latencyMin: 150, latencyMax: 600, failRate: 0.05, anchor: '2026-12-04', seedVersion: 1 } })),
    demoState: mockAction(DemoStateGet, () => ({
      state: { anchor: '2026-12-04', seedVersion: 1, seedMs: 300, config: { latencyMin: 150, latencyMax: 600, failRate: 0.05 }, counts: { tutores: 2400, pets: 3600 }, journal: { changes: 7, blobBytes: 0 } },
    })),
    saveDemoConfig: mockAction(DemoConfigUpdate, (action) => ({
      config: { latencyMin: 150, latencyMax: 600, failRate: 0.05, ...(action.body as object), anchor: '2026-12-04', seedVersion: 1 },
    })),
    restore: mockAction(DemoRestore, () => ({ restored: { anchor: '2026-12-04', seedMs: 250, counts: { tutores: 2400 } } })),
  };
  const h = await startPetshop(location, { session: sessionOf('gerente') });
  return { h, ...spies, screen: () => screenOf(h) as SettingsScope };
}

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
      expect.objectContaining({ pathParams: { id: 2 }, body: { name: 'Bruno Carvalho', profile: 'recepcao', unitIds: [1, 2], password: 'segura123' } }),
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

describe('sessão depois de gravar', () => {
  /** A sessão que o servidor devolve depois da gravação (a partida usa `sessionOf('gerente')`). */
  const sessionAfter = (change: (session: Session) => void): Session => {
    const session = sessionOf('gerente');
    change(session);
    return session;
  };
  const shellOf = (h: { scope: { body?: unknown } }) => h.scope.body as RestrictedScope;

  it('gravar a unidade atualiza o seletor da casca e o nome nas Configurações', async () => {
    const { h, screen } = await start('/loja/configuracoes');
    const shell = shellOf(h);
    expect(shell.units[0]!.label).toBe('São Paulo (SP)');
    const changed = sessionAfter((s) => (s.units[0]!.name = 'São Paulo Centro'));
    const current = mockAction(SessionGet, () => ({ session: changed }));
    const section = screen().unidade as UnitSectionScope;
    section.onSyncName('São Paulo Centro');
    await section.onSave();
    await h.settle();
    expect(current).toHaveBeenCalled();
    expect(shell.units[0]!.label).toBe('São Paulo Centro (SP)');
    expect(shell.unitIndex).toBe(0);
    expect(screen().unitLabel).toBe('São Paulo Centro');
    expect(h.history.token).toBe('/loja/configuracoes');
    h.release();
  });

  it('gravar outro usuário não relê a sessão', async () => {
    const { h } = await start('/loja/configuracoes/usuario?cga=usuarios&usa=2');
    const current = mockAction(SessionGet, () => ({ session: sessionOf('gerente') }));
    const dialog = h.scope.dialog as SettingsUserScope;
    await dialog.onSave();
    await h.settle();
    expect(current).not.toHaveBeenCalled();
    h.release();
  });

  it('o próprio usuário: nome novo no cabeçalho; sem a unidade atual, a casca passa à padrão e avisa', async () => {
    const { h } = await start('/loja/configuracoes/usuario?lja=2&cga=usuarios&usa=1');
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
    expect(updateUser).toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 1 }, body: expect.objectContaining({ name: 'Ana R. Lima', unitIds: [1] }) }));
    expect(shell.userLabel).toBe('Ana R. Lima · Gerente');
    expect(shell.units.map((unit) => unit.id)).toEqual([1]);
    expect(shell.unitId).toBe(1);
    expect(h.history.token).toBe('/loja/configuracoes/usuario?cga=usuarios&usa=1');
    expect(h.scope.alert?.title).toBe('Unidade alterada');
    expect(h.scope.dialog).toBe(dialog); // o diálogo continua aberto, na unidade padrão
    expect(dialog.units.map((unit) => unit.id)).toEqual([1]); // as caixas seguem a sessão relida
    h.release();
  });

  it('o próprio perfil mudou: o menu segue o perfil novo e a guarda tira das Configurações', async () => {
    const { h } = await start('/loja/configuracoes/usuario?cga=usuarios&usa=1');
    const shell = shellOf(h);
    const menuBefore = shell.menu;
    mockAction(UserUpdate, (action) => ({ user: { ...USERS[0]!, ...(action.body as object), id: 1 } }));
    const changed = sessionAfter((s) => (s.user.profile = 'recepcao'));
    mockAction(SessionGet, () => ({ session: changed }));
    const dialog = h.scope.dialog as SettingsUserScope;
    dialog.onSyncProfile(1); // recepção
    await dialog.onSave();
    await h.settle();
    expect(shell.profileLabel).toBe('Recepção');
    expect(shell.menu.map((item) => item.identity)).not.toContain('configuracoes');
    // os itens que ficam são os mesmos objetos
    const agenda = shell.menu.find((item) => item.identity === 'agenda');
    expect(menuBefore).toContain(agenda);
    expect(h.history.token.startsWith('/loja/configuracoes')).toBe(false);
    expect(h.scope.dialog).toBeUndefined();
    h.release();
  });
});

describe('tour', () => {
  it('página no endereço (parâmetro da casca); avançar sem flip', async () => {
    const h = await startPetshop('/loja/painel?ljc=5', { session: sessionOf('gerente') });
    const tour = h.scope.dialog as TourScope;
    expect(tour.page).toBe(5);
    expect(tour.pages).toHaveLength(6);
    await tour.onPage(6);
    await h.settle();
    expect(h.history.token).toBe('/loja/painel?ljc=6');
    expect(tour.isLast).toBe(true);
    await tour.onPage(9);
    await h.settle();
    expect(h.history.token).toBe('/loja/painel?ljc=6');
    h.release();
  });
});
