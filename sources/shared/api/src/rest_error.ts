/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Erros da API: o corpo de erro, a definição estruturada (`RestErrorDef`), a falha lançada (`RestError`) e os erros
 * comuns (`RestErrors`). `RestErrorDef` e `RestError` se referem um ao outro e ficam juntos.
 */

/** Corpo de erro devolvido pela API: `{ code, message, reason? }` com o estado HTTP. */
export interface RestErrorBody {
  /** Código estável e genérico (`credentials`, `conflict`...). */
  code: string;
  /** Mensagem para a pessoa, no idioma do pedido. */
  message: string;
  /**
   * Identificador específico do erro declarado (`users.login_taken`), quando o servidor lançou um erro com
   * `reason`. Opcional: quem só lê `code` não muda.
   */
  reason?: string | undefined;
}

/**
 * Definição estruturada de um erro: o estado HTTP, o código genérico e, nos erros declarados por um assunto ou
 * ação, a `reason` (identificador específico, `users.login_taken`). Declarada como constante no assunto
 * (`UnitErrors.UserNotFound`) ou na ação (`UserCreate.Errors.LoginTaken`), e usada dos dois lados: o servidor
 * lança com ela (`fail(def, chave)`: a resposta leva a `reason`), o cliente pergunta `error.is(def)`.
 *
 * `is` compara pela `reason` quando a definição tem uma; senão, por estado e código (os erros genéricos de
 * `RestErrors`, que valem para qualquer erro daquele tipo).
 */
export class RestErrorDef {
  constructor(
    readonly status: number,
    readonly code: string,
    /** Identificador específico (`assunto.caso`, em minúsculas com `_`); ausente nos erros genéricos. */
    readonly reason?: string | undefined,
    /** Para quem lê o código: quando acontece. */
    readonly description = '',
  ) {}

  /** O erro é desta definição? (aceita qualquer valor: serve direto no `catch`) */
  is(error: unknown): error is RestError {
    if (!(error instanceof RestError) || error.status !== this.status || error.code !== this.code) return false;
    return this.reason === undefined || error.reason === this.reason;
  }

  /** Um `RestError` desta definição, com a mensagem já pronta (no idioma da sessão). */
  error(message: string): RestError {
    return new RestError(this.status, { code: this.code, message, reason: this.reason }, this);
  }
}

/** Declara um erro estruturado (`reason` nos erros de assunto e de ação). */
export function restError(status: number, code: string, reason?: string, description?: string): RestErrorDef {
  return new RestErrorDef(status, code, reason, description);
}

/**
 * Falha de uma ação, lançada por `run`: de negócio (o servidor respondeu 4xx/5xx com `{ code, message }`) ou de
 * rede (estado 0, código `network`). A mensagem já está no idioma da sessão e serve para mostrar à pessoa.
 */
export class RestError extends Error {
  /** Estado HTTP (0: sem resposta). */
  readonly status: number;
  /** Código do corpo de erro. */
  readonly code: string;
  /** Identificador específico, se o servidor mandou. */
  readonly reason: string | undefined;
  /** A definição com que foi criado, quando se sabe (no servidor; no cliente, ver `is`). */
  readonly definition: RestErrorDef | undefined;

  constructor(status: number, body: RestErrorBody, definition?: RestErrorDef) {
    super(body.message);
    this.name = 'RestError';
    this.status = status;
    this.code = body.code;
    this.reason = body.reason;
    this.definition = definition;
  }

  /** É da definição dada (mesmo estado e código)? */
  is(definition: RestErrorDef): boolean {
    return definition.is(this);
  }

  /** O corpo da resposta de erro. */
  toBody(): RestErrorBody {
    return { code: this.code, message: this.message, ...(this.reason !== undefined && { reason: this.reason }) };
  }
}

/** Os erros comuns a toda a API (os que qualquer ação pode receber). */
export const RestErrors = {
  /** Pedido malformado: JSON inválido, parâmetro fora do formato. */
  BadRequest: restError(400, 'bad_request', undefined, 'pedido malformado (JSON, parâmetro)'),
  /** Sem sessão, ou sessão vencida. */
  Session: restError(401, 'session', undefined, 'sem sessão ou sessão vencida'),
  /** O perfil não tem acesso, ou a unidade não é do usuário. */
  Forbidden: restError(403, 'forbidden', undefined, 'perfil sem acesso ou unidade de outro usuário'),
  /** O recurso (ou a rota) não existe. */
  NotFound: restError(404, 'not_found', undefined, 'recurso ou rota inexistente'),
  /** A rota existe com outro método. */
  Method: restError(405, 'method_not_allowed', undefined, 'rota existe com outro método'),
  /** Conflito com o estado dos dados (duplicado, situação que não permite). */
  Conflict: restError(409, 'conflict', undefined, 'conflito com o estado dos dados'),
  /** Campo inválido. */
  Validation: restError(422, 'validation', undefined, 'campo inválido'),
  /** Falha inesperada do servidor. */
  Internal: restError(500, 'internal', undefined, 'falha inesperada do servidor'),
  /** Falha simulada da demonstração (`/_demo/config`). */
  Simulated: restError(500, 'simulated_failure', undefined, 'falha simulada da demonstração'),
  /** A unidade pedida não existe. */
  UnitMissing: restError(400, 'bad_request', 'request.unit_missing', 'unidade inexistente'),
  /** A unidade pedida não é do usuário. */
  NotYourUnit: restError(403, 'forbidden', 'request.not_your_unit', 'unidade de outro usuário'),
  /** Sem resposta do servidor (rede). Só o cliente produz. */
  Network: restError(0, 'network', undefined, 'sem resposta do servidor'),
} as const;
