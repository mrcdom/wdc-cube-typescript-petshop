/*
 * Configurações: a sessão depois de gravar.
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
describe('sessão depois de gravar', () => {
  /** A sessão que o servidor devolve depois da gravação (a partida usa `sessionOf('manager')`). */
  const sessionAfter = (change: (session: Session) => void): Session => {
    const session = sessionOf('manager');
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
    const current = mockAction(SessionGet, () => ({ session: sessionOf('manager') }));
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
    expect(updateUser).toHaveBeenCalledWith(
      expect.objectContaining({ pathParams: { id: 1 }, body: expect.objectContaining({ name: 'Ana R. Lima', unitIds: [1] }) }),
    );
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
    const changed = sessionAfter((s) => (s.user.profile = 'receptionist'));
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
