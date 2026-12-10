/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `units` (recursos `/unidades` e `/usuarios`, a seção Configurações): a unidade da rede, o usuário, o que
 * se grava de cada um e os erros comuns às ações do assunto.
 */
import { restError, RestErrors } from '../rest_types';
import type { Profile } from '../session/session_types';

/** Unidade da rede. */
export interface Unit {
  id: number;
  name: string;
  city: string;
  state: string;
  lat: number;
  long: number;
  /** Horário por dia da semana (0 = domingo): `['08:00', '18:00']` ou `null` fechado. */
  hours: ([string, string] | null)[];
  /** Feriados (datas ISO). */
  holidays: string[];
  /** Meta mensal de vendas, em centavos. */
  monthlyGoal: number;
}

/** Usuário (cadastro). */
export interface User {
  id: number;
  name: string;
  login: string;
  profile: Profile;
  unitIds: number[];
  initials: string;
  hue: number;
}

/** O que se altera de uma unidade (os campos ausentes ficam como estão). */
export type UnitChanges = Partial<Pick<Unit, 'name' | 'monthlyGoal' | 'hours' | 'holidays'>>;

/** O que se grava de um usuário. */
export interface UserDraft {
  name: string;
  /** Só na inclusão (não muda depois). */
  login?: string;
  profile: Profile;
  unitIds: number[];
  /** Ausente: na inclusão, a senha da demonstração; na alteração, a de antes. */
  password?: string;
}

/** Erros comuns às ações do assunto. */
export const UnitErrors = {
  /** A unidade não existe. */
  UnitNotFound: RestErrors.NotFound,
  /** O usuário não existe. */
  UserNotFound: RestErrors.NotFound,
  /** Campo inválido (nome, horário, feriado, meta, perfil, unidades, senha). */
  Invalid: RestErrors.Validation,
  /** A unidade não é do usuário, ou quem não é gerente quis alterar outro usuário. */
  Forbidden: RestErrors.Forbidden,
  /** Conflito: login já usado, excluir a si mesmo, usuário com atendimentos futuros. */
  Conflict: restError(409, 'conflito', 'login já usado, excluir a si mesmo ou usuário com atendimentos futuros'),
} as const;
