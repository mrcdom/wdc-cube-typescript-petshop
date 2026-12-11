/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Session: who signed in, with which profile and in which units. Loaded at sign-in and when coming back to the
 * application (F5), by the application presenter (rule 15).
 */
import { t } from '../i18n/i18n';
import type { Profile } from 'petshop-shared-api';

/** Name of each profile, for display. */
/** Name of the profile in the current language. */
export function profileLabel(profile: Profile): string {
  return t(`profiles.${profile}`);
}
