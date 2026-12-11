/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Sessão: quem entrou, com que perfil e em quais unidades. Carregada no login e na volta ao
 * aplicativo (F5), pelo presenter da aplicação (regra 15).
 */
import { t } from '../i18n/i18n';
import type { Profile } from 'petshop-shared-api';

/** Nome de cada perfil, para leitura. */
/** Nome do perfil no idioma atual. */
export function profileLabel(profile: Profile): string {
  return t(`profiles.${profile}`);
}
