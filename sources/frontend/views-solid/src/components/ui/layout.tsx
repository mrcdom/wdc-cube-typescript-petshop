/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Peças de página: cabeçalho, cartão, grupo de campos, selo e o quadro de diálogo.
 */
import { Dialog as KDialog } from '@kobalte/core/dialog';
import { Show, type Element } from 'solid-js';
import { Icon } from './icon';
import { t } from 'petshop-frontend-presentation/i18n';

/** Cabeçalho de página: título, subtítulo e ações à direita. */
export function PageHeader(props: { title: string; subtitle?: string | undefined; actions?: Element; children?: Element }): Element {
  return (
    <header class="page-header">
      <div class="page-header-text">
        <h1 class="page-title">{props.title}</h1>
        <Show when={props.subtitle}>
          <p class="page-subtitle">{props.subtitle}</p>
        </Show>
      </div>
      {props.children}
      <Show when={props.actions}>
        <div class="page-actions">{props.actions}</div>
      </Show>
    </header>
  );
}

/** Cartão com título opcional e ações no canto. */
export function Card(props: { title?: string | undefined; actions?: Element; class?: string; children?: Element }): Element {
  return (
    <section class={['card', props.class]}>
      <Show when={props.title || props.actions}>
        <header class="card-header">
          <h2 class="card-title">{props.title}</h2>
          <div class="spacer" />
          {props.actions}
        </header>
      </Show>
      {props.children}
    </section>
  );
}

/** Grupo de campos com legenda. */
export function Fieldset(props: { legend: string; class?: string; children?: Element }): Element {
  return (
    <fieldset class={['fieldset', props.class]}>
      <legend class="fieldset-legend">{props.legend}</legend>
      {props.children}
    </fieldset>
  );
}

export type Tone = 'ok' | 'warn' | 'danger' | 'info' | 'neutral' | 'brand';

/** Selo curto ("Ativo", "Enviada"). */
export function Badge(props: { tone?: Tone; children?: Element }): Element {
  return <span class={['badge', `badge-${props.tone ?? 'neutral'}`]}>{props.children}</span>;
}

export type DialogFrameProps = {
  title: string;
  /** Pedido de fechar (Esc, clique fora, "X"). Quem fecha de fato é o presenter, limpando o slot. */
  onClose: () => void;
  size?: 'sm' | 'md' | 'lg';
  footer?: Element;
  children?: Element;
  role?: 'dialog' | 'alertdialog';
};

/**
 * Quadro de diálogo: sempre aberto enquanto existe. O diálogo é o espelho de um slot — aparece quando o scope é
 * publicado e some quando o slot é limpo —, então aqui não há estado de aberto/fechado.
 */
export function DialogFrame(props: DialogFrameProps): Element {
  return (
    <KDialog open modal onOpenChange={(open) => !open && props.onClose()}>
      <KDialog.Portal>
        <KDialog.Overlay class="dialog-overlay" />
        <div class="dialog-positioner">
          <KDialog.Content class={['dialog', `dialog-${props.size ?? 'md'}`]} role={props.role}>
            <header class="dialog-header">
              <KDialog.Title class="dialog-title">{props.title}</KDialog.Title>
              <KDialog.CloseButton class="icon-btn" aria-label={t('common.close')}>
                <Icon name="close" />
              </KDialog.CloseButton>
            </header>
            <div class="dialog-body">{props.children}</div>
            <Show when={props.footer}>
              <footer class="dialog-footer">{props.footer}</footer>
            </Show>
          </KDialog.Content>
        </div>
      </KDialog.Portal>
    </KDialog>
  );
}
