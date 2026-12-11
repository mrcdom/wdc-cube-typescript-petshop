/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `session` (recurso `/session`): quem entrou, com que perfil e em quais unidades, e os erros comuns às
 * ações do assunto. Carregada no login e na volta ao aplicativo (F5), pelo presenter da aplicação (regra 15).
 *
 * Não confundir `UserSession` (o que a API devolve ao entrar: token, usuário, unidades) com `Session` de
 * `rest_types` (o que uma ação precisa para executar: token e idioma).
 */
import { restError } from '../rest_error';

/** Perfis de usuário. */
export const PROFILES = ['manager', 'receptionist', 'veterinarian', 'groomer', 'cashier'] as const;

/** Perfil de usuário. */
export type Profile = (typeof PROFILES)[number];

/** Unidade da rede, como a sessão a conhece. */
export interface UnitSummary {
  /** Id. */
  id: number;
  /** Nome curto ("São Paulo"). */
  name: string;
  /** Cidade. */
  city: string;
  /** Sigla do estado. */
  state: string;
}

/** Usuário da sessão. */
export interface SessionUser {
  /** Id. */
  id: number;
  /** Nome completo. */
  name: string;
  /** Login. */
  login: string;
  /** Perfil. */
  profile: Profile;
  /** Iniciais (avatar). */
  initials: string;
  /** Matiz da cor do avatar (0–359). */
  hue: number;
  /** Ids das unidades em que trabalha (a primeira é a padrão). */
  unitIds: number[];
}

/** Sessão aberta: o que `SessionCreate` e `SessionGet` devolvem. */
export interface UserSession {
  /** Token de acesso (`Authorization: Bearer`). */
  token: string;
  /** Usuário. */
  user: SessionUser;
  /** Unidades do usuário, na ordem de `user.unitIds`. */
  units: UnitSummary[];
}

/** Pedido de login. */
export interface SignInRequest {
  /** Login. */
  login: string;
  /** Senha. */
  password: string;
}

/** Senha de todos os usuários da demonstração (mostrada na tela de login). */
export const DEMO_PASSWORD = 'petshop';

/** Usuário de demonstração (a API gera o cadastro a partir desta lista). */
export interface DemoUser {
  /** Login. */
  login: string;
  /** Nome completo. */
  name: string;
  /** Perfil. */
  profile: Profile;
  /** Ids das unidades (a primeira é a padrão). */
  unitIds: number[];
}

/** Um usuário de cada perfil, mostrados na tela de login. */
export const DEMO_USERS: readonly DemoUser[] = [
  { login: 'ana', name: 'Ana Ribeiro', profile: 'manager', unitIds: [1, 2, 3, 4] },
  { login: 'bruno', name: 'Bruno Carvalho', profile: 'receptionist', unitIds: [1] },
  { login: 'carla', name: 'Carla Menezes', profile: 'veterinarian', unitIds: [1, 2] },
  { login: 'davi', name: 'Davi Nogueira', profile: 'groomer', unitIds: [2] },
  { login: 'elisa', name: 'Elisa Prado', profile: 'cashier', unitIds: [3] },
];

/** Erros comuns às ações do assunto. */
export const SessionErrors = {
  /** Faltou o login e a senha ao entrar. Estado e código históricos da API: 422 `bad_request`. */
  CredentialsRequired: restError(422, 'bad_request', 'session.credentials_required', 'faltou o login ou a senha'),
  /** Faltou o login ao pedir a recuperação da senha. */
  LoginRequired: restError(422, 'bad_request', 'session.login_required', 'faltou o login'),
} as const;
