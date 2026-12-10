/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O slot com uma reserva visível: um scope sem view registrada diz na tela o que falta, em vez de
 * deixar a área em branco.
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

/** Desenha a view do scope (ou a reserva visível, se não houver view). */
export function Slot(props: { scope?: Scope | null | undefined }): Element {
  return <ViewSlot scope={props.scope ?? null} fallback={props.scope ? <MissingView scope={props.scope} /> : null} />;
}
