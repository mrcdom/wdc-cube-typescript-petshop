/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Quadro de diálogo.
 */
import { Dialog as KDialog } from '@kobalte/core/dialog';
import { Show, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import { Icon } from '../icon/icon';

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
