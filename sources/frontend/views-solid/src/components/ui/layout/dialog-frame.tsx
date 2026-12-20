/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Dialog frame.
 */
import { Dialog as KDialog } from '@kobalte/core/dialog';
import { Show, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import { Icon } from '../icon/icon';

export type DialogFrameProps = {
  title: string;
  /** Close request (Esc, click outside, "X"). Who actually closes is the presenter, clearing the slot. */
  onClose: () => void;
  size?: 'sm' | 'md' | 'lg';
  footer?: Element;
  children?: Element;
  role?: 'dialog' | 'alertdialog';
};

/**
 * Dialog frame: always open while it exists. The dialog mirrors a slot — it appears when the scope is
 * published and goes away when the slot is cleared —, so there is no open/closed state here.
 */
export function DialogFrame(props: DialogFrameProps): Element {
  return (
    <KDialog open modal onOpenChange={(open) => !open && props.onClose()}>
      <KDialog.Portal>
        <KDialog.Overlay class="dialog-overlay" />
        <div class="dialog-positioner">
          {/* the role always given: an absent one would take Kobalte's `dialog` away, and the dialog would have no role
              and so no name (its title) for assistive technologies */}
          <KDialog.Content class={['dialog', `dialog-${props.size ?? 'md'}`]} role={props.role ?? 'dialog'}>
            {/* a plain block, not <header>/<footer>: inside the dialog they would be the page's banner and contentinfo */}
            <div class="dialog-header">
              <KDialog.Title class="dialog-title">{props.title}</KDialog.Title>
              <KDialog.CloseButton class="icon-btn" aria-label={t('common.close')}>
                <Icon name="close" />
              </KDialog.CloseButton>
            </div>
            <div class="dialog-body">{props.children}</div>
            <Show when={props.footer}>
              <div class="dialog-footer">{props.footer}</div>
            </Show>
          </KDialog.Content>
        </div>
      </KDialog.Portal>
    </KDialog>
  );
}
