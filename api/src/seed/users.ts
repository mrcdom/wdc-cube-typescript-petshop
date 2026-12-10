/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os 24 usuários da demonstração: os 5 da tela de login (`DEMO_USERS`, ids 1 a 5) e mais 19, para
 * cada unidade ter gerente, recepção, caixa, veterinário e banho e tosa.
 */
import { DEMO_USERS, type DemoUser, type User } from 'petshop-presentation/domain';

const MORE_USERS: readonly DemoUser[] = [
  { login: 'fernanda', name: 'Fernanda Lima', profile: 'gerente', unitIds: [2, 3] },
  { login: 'gustavo', name: 'Gustavo Rocha', profile: 'gerente', unitIds: [4] },
  { login: 'helena', name: 'Helena Duarte', profile: 'recepcao', unitIds: [2] },
  { login: 'igor', name: 'Igor Tavares', profile: 'recepcao', unitIds: [3] },
  { login: 'julia', name: 'Júlia Farias', profile: 'recepcao', unitIds: [4] },
  { login: 'kleber', name: 'Kléber Santana', profile: 'caixa', unitIds: [1] },
  { login: 'laura', name: 'Laura Bezerra', profile: 'caixa', unitIds: [2] },
  { login: 'marcos', name: 'Marcos Teixeira', profile: 'caixa', unitIds: [4] },
  { login: 'natalia', name: 'Natália Campos', profile: 'veterinario', unitIds: [1] },
  { login: 'otavio', name: 'Otávio Moura', profile: 'veterinario', unitIds: [2] },
  { login: 'paula', name: 'Paula Cavalcanti', profile: 'veterinario', unitIds: [3] },
  { login: 'rafael', name: 'Rafael Monteiro', profile: 'veterinario', unitIds: [4] },
  { login: 'sandra', name: 'Sandra Batista', profile: 'banho_tosa', unitIds: [1] },
  { login: 'tiago', name: 'Tiago Correia', profile: 'banho_tosa', unitIds: [1] },
  { login: 'ursula', name: 'Úrsula Pinto', profile: 'banho_tosa', unitIds: [2] },
  { login: 'vanessa', name: 'Vanessa Araújo', profile: 'banho_tosa', unitIds: [3] },
  { login: 'wesley', name: 'Wesley Ramos', profile: 'banho_tosa', unitIds: [3] },
  { login: 'yasmin', name: 'Yasmin Freitas', profile: 'banho_tosa', unitIds: [4] },
  { login: 'zeca', name: 'Zeca Machado', profile: 'banho_tosa', unitIds: [4] },
];

/** Iniciais do primeiro e do último nome. */
export function initialsOf(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase();
}

/** Matiz do avatar de um id. */
export function hueOf(id: number): number {
  return ((id - 1) * 67 + 200) % 360;
}

/** Os usuários (ids a partir de 1). */
export const USERS: readonly User[] = [...DEMO_USERS, ...MORE_USERS].map((demo, index) => ({
  id: index + 1,
  name: demo.name,
  login: demo.login,
  profile: demo.profile,
  unitIds: [...demo.unitIds],
  initials: initialsOf(demo.name),
  hue: hueOf(index + 1),
}));
