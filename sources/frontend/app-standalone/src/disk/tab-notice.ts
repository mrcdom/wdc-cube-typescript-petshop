/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The notices about the tab that holds the database, in the disk build (see `tab-lock.ts`): "open in another tab"
 * (before the application starts) and "moved to another tab" (over the application, which stops answering). Both
 * offer to use the pet shop in this tab. Plain DOM: they show before the views start, or after they stopped.
 */
import { t } from 'petshop-frontend-presentation/i18n';
import './tab-notice.css';

/** Shows a notice over the page, with the button that brings the pet shop to this tab. */
function show(title: string, text: string, onUse: () => void): () => void {
  const backdrop = document.createElement('div');
  backdrop.className = 'tab-notice';
  const panel = document.createElement('div');
  panel.className = 'tab-notice-panel';
  panel.setAttribute('role', 'alertdialog');
  panel.setAttribute('aria-modal', 'true');
  const heading = document.createElement('h1');
  heading.textContent = title;
  const paragraph = document.createElement('p');
  paragraph.textContent = text;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-primary';
  button.textContent = t('components.start.useHere');
  button.addEventListener('click', () => {
    button.disabled = true;
    onUse();
  });
  panel.append(heading, paragraph, button);
  backdrop.append(panel);
  document.body.append(backdrop);
  button.focus();
  return () => backdrop.remove();
}

/** Another tab holds the database. Returns what removes the notice. */
export function showInUse(onUse: () => void): () => void {
  return show(t('components.start.inUseTitle'), t('components.start.inUseText'), onUse);
}

/** Another tab took the database over: this one stopped. */
export function showTakenOver(onUse: () => void): void {
  show(t('components.start.takenOverTitle'), t('components.start.takenOverText'), onUse);
}
