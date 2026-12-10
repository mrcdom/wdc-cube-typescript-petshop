/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
/** Senha trocada de um usuário (sem registro: vale a senha da demonstração). */
export interface PasswordRecord {
  /** Id do usuário. */
  id: number;
  hash: string;
}
