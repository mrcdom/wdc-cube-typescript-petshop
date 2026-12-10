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

/**
 * Erros do assunto. Os específicos têm `reason` (distinguíveis no cliente); os de validação de campo são o genérico
 * `RestErrors.Validation` (a mensagem diz qual campo).
 */
export const UnitErrors = {
  /** A unidade não existe. */
  UnitNotFound: restError(404, 'nao_encontrado', 'units.unit_not_found', 'unidade inexistente'),
  /** A unidade não é do usuário. */
  NotYourUnit: restError(403, 'acesso', 'units.not_your_unit', 'unidade de outro usuário'),
  /** O usuário não existe. */
  UserNotFound: restError(404, 'nao_encontrado', 'users.user_not_found', 'usuário inexistente'),
  /** Quem não é gerente quis alterar outro usuário. */
  NotYourself: restError(403, 'acesso', 'users.not_yourself', 'alterar outro usuário sem ser gerente'),
  /** Ninguém muda o próprio perfil. */
  OwnProfile: restError(422, 'validacao', 'users.own_profile', 'mudar o próprio perfil'),
  /** O login já é de outro usuário. */
  LoginTaken: restError(409, 'conflito', 'users.login_taken', 'login já usado'),
  /** Excluir a si mesmo. */
  DeleteSelf: restError(409, 'conflito', 'users.delete_self', 'excluir a si mesmo'),
  /** O usuário tem atendimentos futuros. */
  HasVisits: restError(409, 'conflito', 'users.has_visits', 'usuário com atendimentos futuros'),
  /** Campo inválido (nome, horário, feriado, meta, perfil, unidades, senha): genérico. */
  Invalid: RestErrors.Validation,
} as const;
