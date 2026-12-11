/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The slot with a visible fallback: a scope with no registered view says on screen what is missing, instead of
 * leaving the area blank.
 */
import type { Element } from 'solid-js';
import type { Scope } from 'wdc-cube';
import { ViewSlot } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';

function scopeName(scope: Scope): string {
  return scope.constructor.name.replace(/^Observable/, '') || 'Scope';
}

function MissingView(props: { scope: Scope }): Element {
  return (
    <div class="missing-view">
      <b>{t('components.ui.noView')}</b> {t('components.ui.noViewFor', { name: scopeName(props.scope) })}
    </div>
  );
}

/** Renders the scope's view (or the visible fallback, if there is no view). */
export function Slot(props: { scope?: Scope | null | undefined }): Element {
  return <ViewSlot scope={props.scope ?? null} fallback={props.scope ? <MissingView scope={props.scope} /> : null} />;
}
