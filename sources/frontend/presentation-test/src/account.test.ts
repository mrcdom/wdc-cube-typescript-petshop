/*
 * A porta: o login, o destino guardado e a recuperação de senha.
 */
import { ApiError } from 'petshop-frontend-presentation/domain';
import { ForgotPasswordScope, SignInScope } from 'petshop-frontend-presentation/account';
import { SessionCreate, SessionRecover } from 'petshop-shared-api';
import { ScheduleScope } from 'petshop-frontend-presentation/schedule';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockAction, screenOf, sessionOf, startPetshop } from './harness';

afterEach(() => vi.restoreAllMocks());

describe('login', () => {
  it('sem sessão, a raiz leva ao login', async () => {
    const h = await startPetshop('');
    expect(h.history.token).toBe('/account/sign-in');
    expect(h.scope.body).toBeInstanceOf(SignInScope);
    h.release();
  });

  it('um link para dentro da loja, sem sessão, vai ao login levando o destino; entrar volta a ele', async () => {
    const h = await startPetshop('/store/schedule?aga=2026-12-04&agb=week');
    const signIn = h.scope.body as SignInScope;
    expect(signIn).toBeInstanceOf(SignInScope);
    expect(signIn.next).toBe('/store/schedule?aga=2026-12-04&agb=week');
    expect(h.history.token.startsWith('/account/sign-in?ena=')).toBe(true);

    const request = mockAction(SessionCreate, () => ({ session: sessionOf('receptionist') }));
    signIn.onSyncLogin(' ana ');
    signIn.onSyncPassword('petshop');
    await signIn.onSignIn();
    await h.settle();

    expect(request).toHaveBeenCalledWith(expect.objectContaining({ body: { login: 'ana', password: 'petshop' } }));
    expect(h.history.token).toBe('/store/schedule?aga=2026-12-04&agb=week');
    const schedule = screenOf(h) as ScheduleScope;
    expect(schedule).toBeInstanceOf(ScheduleScope);
    expect(schedule.date).toBe('2026-12-04');
    expect(schedule.view).toBe('week');
    h.release();
  });

  it('credenciais erradas: a mensagem aparece e ninguém sai do lugar', async () => {
    const h = await startPetshop('/account/sign-in');
    const signIn = h.scope.body as SignInScope;
    mockAction(SessionCreate, () => {
      throw new ApiError(401, { code: 'credentials', message: 'Usuário ou senha inválidos.' });
    });
    signIn.onSyncLogin('ana');
    signIn.onSyncPassword('errada');
    await signIn.onSignIn();
    await h.settle();
    expect(signIn.error).toBe('Usuário ou senha inválidos.');
    expect(signIn.busy).toBe(false);
    expect(h.history.token).toBe('/account/sign-in');
    expect(h.app.session).toBeUndefined();
    h.release();
  });

  it('um next que não é do aplicativo é descartado na leitura', async () => {
    const h = await startPetshop('/account/sign-in?ena=https%3A%2F%2Fexemplo.com');
    expect((h.scope.body as SignInScope).next).toBeUndefined();
    expect(h.history.token).toBe('/account/sign-in');
    h.release();
  });

  it('parar em /conta leva ao login', async () => {
    const h = await startPetshop('/account');
    expect(h.history.token).toBe('/account/sign-in');
    h.release();
  });
});

describe('recuperar a senha', () => {
  it('leva o login digitado, pede à API, avisa e volta', async () => {
    const h = await startPetshop('/account/sign-in');
    const signIn = h.scope.body as SignInScope;
    signIn.onSyncLogin('bruno');
    await signIn.onForgot();
    await h.settle();
    expect(h.history.token).toBe('/account/forgot-password?rsa=bruno');

    const forgot = h.scope.body as ForgotPasswordScope;
    expect(forgot).toBeInstanceOf(ForgotPasswordScope);
    expect(forgot.login).toBe('bruno');
    const recover = mockAction(SessionRecover, () => ({}));
    await forgot.onSend();
    await h.settle();
    expect(recover).toHaveBeenCalledWith(expect.objectContaining({ body: { login: 'bruno' } }));
    expect(forgot.message).toContain('bruno');

    await forgot.onBack();
    await h.settle();
    expect(h.history.token).toBe('/account/sign-in');
    h.release();
  });
});
