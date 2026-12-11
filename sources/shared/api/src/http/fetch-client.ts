/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O transporte padrão do `HttpClient`, sobre `fetch`: a sessão vira cabeçalhos (`Authorization`,
 * `Accept-Language`), o corpo vira JSON (ou vai como `FormData`), e a resposta volta lida conforme a ação pede
 * (JSON, texto ou arquivo). Resposta fora de 2xx vira `RestError` com o `{ code, message }` do servidor; sem
 * resposta, `RestError` de estado 0 e código `network`.
 */
import { type RestFile, type RestReply, type RestRequest, type Session } from '../rest_types';
import { RestError, RestErrors, type RestErrorBody } from '../rest_error';

const ACCEPT = { json: 'application/json', text: 'text/html, text/plain, */*', binary: '*/*' } as const;

/** As poucas mensagens que o próprio cliente produz (as do servidor já vêm no idioma do pedido). */
const MESSAGES = {
  pt: { network: (cause: string) => `Sem resposta do servidor (${cause}).`, http: (status: number) => `Falha ${status}.` },
  en: { network: (cause: string) => `No response from the server (${cause}).`, http: (status: number) => `Failure ${status}.` },
  it: { network: (cause: string) => `Nessuna risposta dal server (${cause}).`, http: (status: number) => `Errore ${status}.` },
};

function messagesOf(locale: string | undefined) {
  const language = (locale ?? 'pt').slice(0, 2).toLowerCase();
  return language === 'en' || language === 'it' ? MESSAGES[language] : MESSAGES.pt;
}

function isErrorBody(value: unknown): value is RestErrorBody {
  return (
    typeof value === 'object' && value !== null && typeof (value as RestErrorBody).code === 'string' && typeof (value as RestErrorBody).message === 'string'
  );
}

/** O nome do arquivo de um `Content-Disposition`. */
function fileNameOf(disposition: string | null): string | undefined {
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition ?? '');
  return match ? decodeURIComponent(match[1]!) : undefined;
}

const isFormData = (body: unknown): body is FormData => typeof FormData !== 'undefined' && body instanceof FormData;

/** Envia por `fetch`. */
export async function fetchTransport(request: RestRequest, session: Session, baseUrl: string): Promise<Omit<RestReply, 'elapsedMs'>> {
  const headers: Record<string, string> = { Accept: ACCEPT[request.accept] };
  if (session.locale) headers['Accept-Language'] = session.locale;
  if (session.token) headers['Authorization'] = `Bearer ${session.token}`;
  let body: string | FormData | undefined;
  if (request.body !== undefined) {
    if (isFormData(request.body)) {
      // o fetch põe o Content-Type com a fronteira: não definir à mão
      body = request.body;
    } else {
      body = JSON.stringify(request.body);
      headers['Content-Type'] = 'application/json';
    }
  }
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${request.path}`, { method: request.method, headers, ...(body !== undefined && { body }) });
  } catch (caught) {
    throw RestErrors.Network.error(messagesOf(session.locale).network(String(caught)));
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => undefined);
    const error = isErrorBody(payload) ? payload : { code: 'http', message: messagesOf(session.locale).http(response.status) };
    throw new RestError(response.status, error);
  }
  const replyHeaders: Record<string, string> = {};
  response.headers.forEach((value, name) => (replyHeaders[name.toLowerCase()] = value));
  return { status: response.status, headers: replyHeaders, body: await readBody(response, request) };
}

async function readBody(response: Response, request: RestRequest): Promise<unknown> {
  if (response.status === 204) return undefined;
  switch (request.accept) {
    case 'text':
      return response.text();
    case 'binary': {
      const content = await response.blob();
      const file: RestFile = {
        content,
        contentType: response.headers.get('Content-Type') ?? content.type,
        fileName: fileNameOf(response.headers.get('Content-Disposition')),
      };
      return file;
    }
    default:
      return response.json().catch(() => undefined);
  }
}
