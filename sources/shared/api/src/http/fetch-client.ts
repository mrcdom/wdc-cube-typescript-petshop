/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The default transport of the `HttpClient`, over `fetch`: the session becomes headers (`Authorization`,
 * `Accept-Language`), the body becomes JSON (or goes as `FormData`), and the response comes back read as the action asks
 * (JSON, text or file). A response outside 2xx becomes a `RestError` with the server's `{ code, message }`; with no
 * response, a `RestError` with status 0 and code `network`.
 */
import { type RestFile, type RestReply, type RestRequest, type Session } from '../rest_types';
import { RestError, RestErrors, type RestErrorBody } from '../rest_error';

const ACCEPT = { json: 'application/json', text: 'text/html, text/plain, */*', binary: '*/*' } as const;

/** The few messages the client itself produces (the server's already come in the request's language). */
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

/** The file name of a `Content-Disposition`. */
function fileNameOf(disposition: string | null): string | undefined {
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition ?? '');
  return match ? decodeURIComponent(match[1]!) : undefined;
}

const isFormData = (body: unknown): body is FormData => typeof FormData !== 'undefined' && body instanceof FormData;

/** Sends through `fetch`. */
export async function fetchTransport(request: RestRequest, session: Session, baseUrl: string): Promise<Omit<RestReply, 'elapsedMs'>> {
  const headers: Record<string, string> = { Accept: ACCEPT[request.accept] };
  if (session.locale) headers['Accept-Language'] = session.locale;
  if (session.token) headers['Authorization'] = `Bearer ${session.token}`;
  let body: string | FormData | undefined;
  if (request.body !== undefined) {
    if (isFormData(request.body)) {
      // fetch sets the Content-Type with the boundary: do not set it by hand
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
