/*
 * Idioma das respostas: `Accept-Language` escolhe pt-BR, en-US (padrão) ou it-IT; os `code` não mudam.
 */
import { DEMO_PASSWORD } from 'petshop-shared-api';
import { describe, expect, it } from 'vitest';
import { LOCALES } from 'petshop-backend-domain';
import { money, negotiate, ptBR, Translator, type MessageKey } from 'petshop-backend-resources';
import { signedIn, testApi } from '../support/helpers';

async function login(language: string | undefined, password = 'errada') {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (language !== undefined) headers['Accept-Language'] = language;
  const response = await testApi().handle(
    new Request('http://localhost/api/session', { method: 'POST', headers, body: JSON.stringify({ login: 'ana', password }) }),
  );
  return { status: response.status, body: (await response.json()) as { code: string; message: string } };
}

describe('Accept-Language', () => {
  it('escolhe o idioma pelo cabeçalho, pela preferência e pelo idioma principal', () => {
    expect(negotiate(undefined)).toBe('en-US');
    expect(negotiate('')).toBe('en-US');
    expect(negotiate('fr-FR, de')).toBe('en-US');
    expect(negotiate('en')).toBe('en-US');
    expect(negotiate('en-GB,en;q=0.9')).toBe('en-US');
    expect(negotiate('it')).toBe('it-IT');
    expect(negotiate('IT-ch')).toBe('it-IT');
    expect(negotiate('pt-PT')).toBe('pt-BR');
    expect(negotiate('fr;q=1, en;q=0.5, it;q=0.8')).toBe('it-IT');
    expect(negotiate('en;q=0, it')).toBe('it-IT');
  });

  it('todas as mensagens compilam em todos os idiomas', () => {
    const keys = (node: object, prefix = ''): string[] =>
      Object.entries(node).flatMap(([k, v]) => (typeof v === 'string' ? [`${prefix}${k}`] : keys(v as object, `${prefix}${k}.`)));
    const values = { field: 'X', min: 1, max: 2, id: 3, count: 2, parent: 'father', sex: 'M', size: 'S', paid: money(100), total: money(200) };
    for (const locale of LOCALES) for (const key of keys(ptBR)) expect(() => Translator.of(locale).t(key as MessageKey, values)).not.toThrow();
    expect(Translator.of('en-US').t('sales.draftsPending', { count: 1 })).toBe('There is 1 draft sale; finish them or send "force": true.');
    expect(Translator.of('pt-BR').t('sales.paymentSum', { paid: money(1050), total: money(123450) })).toBe(
      'A soma dos pagamentos (R$\u00a010,50) difere do total (R$\u00a01.234,50).',
    );
  });

  it('sem cabeçalho, responde em en-US', async () => {
    expect(await login(undefined)).toEqual({
      status: 401,
      body: { code: 'credentials', message: 'Invalid username or password.', reason: 'session.credentials_invalid' },
    });
    expect(await login('pt-BR')).toEqual({
      status: 401,
      body: { code: 'credentials', message: 'Usuário ou senha inválidos.', reason: 'session.credentials_invalid' },
    });
  });

  it('responde em en-US e it-IT com o mesmo código', async () => {
    expect(await login('en-US')).toEqual({
      status: 401,
      body: { code: 'credentials', message: 'Invalid username or password.', reason: 'session.credentials_invalid' },
    });
    expect(await login('it-IT,it;q=0.9')).toEqual({
      status: 401,
      body: { code: 'credentials', message: 'Utente o password non validi.', reason: 'session.credentials_invalid' },
    });
    expect((await login('en', DEMO_PASSWORD)).status).toBe(200);
  });

  it('traduz as mensagens de validação com o nome do campo', async () => {
    const client = await signedIn();
    const create = async (language: string) =>
      (await (await client.call('POST', '/customers', {}, { headers: { 'Accept-Language': language } })).json()) as { code: string; message: string };
    expect(await create('pt-BR')).toEqual({ code: 'validation', message: 'Informe Nome.' });
    expect(await create('en-US')).toEqual({ code: 'validation', message: 'Name is required.' });
    expect(await create('it-IT')).toEqual({ code: 'validation', message: 'Campo obbligatorio: Nome.' });
  });

  it('traduz o "não encontrado" e as falhas fora das rotas', async () => {
    const client = await signedIn();
    const get = async (path: string, language: string) =>
      (await (await client.call('GET', path, undefined, { headers: { 'Accept-Language': language } })).json()) as { message: string };
    expect((await get('/customers/999999', 'pt-BR')).message).toBe('Tutor não encontrado.');
    expect((await get('/customers/999999', 'en')).message).toBe('Owner not found.');
    expect((await get('/customers/999999', 'it')).message).toBe('Proprietario non trovato.');
    expect((await get('/nada', 'en')).message).toBe('Resource not found: GET /nada.');
  });

  it('o recibo segue o idioma; os dados ficam como estão', async () => {
    const client = await signedIn();
    const { items } = await client.json<{ items: { id: number }[] }>('GET', '/sales?status=paid');
    const receipt = async (language?: string) =>
      (await client.call('GET', `/sales/${items[0]!.id}/receipt`, undefined, { headers: language ? { 'Accept-Language': language } : {} })).text();
    const pt = await receipt();
    expect(pt).toContain('<html lang="pt-BR">');
    expect(pt).toContain(`Recibo nº ${items[0]!.id}`);
    expect(pt).toMatch(/Total: R\$\s\d/);
    const en = await receipt('en-US');
    expect(en).toContain('<html lang="en-US">');
    expect(en).toContain(`Receipt no. ${items[0]!.id}`);
    expect(en).toMatch(/Total: R\$\d/);
    expect(en).toContain('Patas &amp; Cia');
    expect(await receipt('it')).toContain('Documento senza valore fiscale (demo).');
  });
});
