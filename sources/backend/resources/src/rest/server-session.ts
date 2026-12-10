/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A sessão do lado do servidor: o que um Resource recebe em `run(session)`. É a `Session` das ações (token e
 * idioma, lidos dos cabeçalhos do pedido) mais o usuário já validado (pela rota do worker ou pela guarda do Nest) e
 * o relógio da demonstração. As dependências (dados, servidor) não estão aqui: vão no construtor do Resource.
 */
import type { Session, User } from 'petshop-shared-api';
import { negotiate, Translator } from '../i18n/i18n';

/** O relógio da demonstração (o `Server` o tem). */
export interface ServerClock {
  /** Data de hoje (`AAAA-MM-DD`). */
  today(): string;
  /** Agora (`AAAA-MM-DDTHH:MM`). */
  now(): string;
}

/** Os cabeçalhos de que a sessão precisa. */
export interface SessionHeaders {
  authorization?: string | null | undefined;
  acceptLanguage?: string | null | undefined;
}

/** A sessão de um pedido, no servidor. */
export class ServerSession implements Session {
  /** Token (`Authorization: Bearer <token>`), se veio. */
  readonly token: string | undefined;
  /** Idioma do pedido: mensagens e documentos gerados para a pessoa. */
  readonly i18n: Translator;

  constructor(
    headers: SessionHeaders,
    /** O usuário do token; `null` nas ações públicas. */
    readonly user: User | null,
    readonly clock: ServerClock,
  ) {
    const authorization = headers.authorization ?? '';
    this.token = authorization.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : undefined;
    this.i18n = Translator.of(negotiate(headers.acceptLanguage));
  }

  get locale(): string {
    return this.i18n.locale;
  }

  /** O usuário autenticado. Numa ação pública não há: erro de programação, não do pedido. */
  get currentUser(): User {
    if (!this.user) throw new Error('ação sem usuário: ela é pública (profiles = "public")?');
    return this.user;
  }
}
