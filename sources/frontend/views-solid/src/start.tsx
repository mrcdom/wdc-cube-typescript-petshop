/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pet shop startup, shared by the applications: scope instrumentation, platform services, view
 * catalog and the wdc-cube root. Where the API lives is up to the application: the self-contained one runs it in a service worker, the SPA talks
 * to the backend (`startPetshop`).
 */
// First, on purpose: it decides how every scope reports changes, and must run before one exists.
import './instrumentation';

import { render } from '@solidjs/web';
import { onCleanup, onSettled, type Element } from 'solid-js';
import { PageHistoryManager } from 'wdc-cube';
import { bindScope } from 'wdc-cube-solid';
import { FileSaver, HttpClient } from 'petshop-frontend-presentation';
import { RootPresenter } from 'petshop-frontend-presentation/root';
import { t } from 'petshop-frontend-presentation/i18n';
import { RootView } from './modules/v-root';
import { I18nProvider } from '@kobalte/core/i18n';
import { locale, startAppearance } from './appearance';
import { registerAllViews } from './modules/view-catalog';
import './styles/index.css';

type Probe = typeof import('wdc-cube-test').UndoProbe;
let undoProbe: Probe | undefined;

/** Save file: the platform service the presentation uses. */
function saveFile(name: string, content: Blob): void {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The day rollover: the platform tells the presentation when the person comes back or acts, and every minute. */
function watchDay(presenter: RootPresenter): () => void {
  const check = () => presenter.checkDay();
  const whenVisible = () => {
    if (document.visibilityState === 'visible') check();
  };
  const options = { capture: true, passive: true };
  document.addEventListener('visibilitychange', whenVisible);
  window.addEventListener('focus', check);
  window.addEventListener('pointerdown', check, options);
  window.addEventListener('keydown', check, options);
  const timer = setInterval(whenVisible, 60_000);
  return () => {
    document.removeEventListener('visibilitychange', whenVisible);
    window.removeEventListener('focus', check);
    window.removeEventListener('pointerdown', check, options);
    window.removeEventListener('keydown', check, options);
    clearInterval(timer);
  };
}

function App(): Element {
  const presenter = new RootPresenter(new PageHistoryManager(true));
  const probe = undoProbe;
  if (probe) probe.install(presenter, { onReport: (report) => console.warn(probe.format(report)) });
  onSettled(() => presenter.initialize());
  onCleanup(watchDay(presenter));
  // The root has no slot above it: it is bound here, once, in the body.
  const scope = bindScope(presenter.scope);
  // the components' language (numbers, dates, calendar) follows the Appearance
  return (
    <I18nProvider locale={locale()}>
      <RootView scope={scope} />
    </I18nProvider>
  );
}

/** How the application starts. */
export interface StartOptions {
  /** API address (`/api`, `https://…/api`). */
  apiBase: string;
  /**
   * Prepares the API before the first screen (the self-contained one registers the service worker). `false`: the page will reload,
   * draw nothing.
   */
  prepareApi?: () => Promise<boolean>;
}

/** Starts the application in `#root`. */
export function startPetshop(options: StartOptions): void {
  boot(options).catch((caught: unknown) => {
    document.body.textContent = t('components.start.failed', { error: String(caught) });
    console.error(caught);
  });
}

async function boot(options: StartOptions): Promise<void> {
  // before anything: the waiting screen already comes out in the picked theme
  startAppearance();
  HttpClient.INSTANCE.baseUrl = options.apiBase;
  if (options.prepareApi && !(await options.prepareApi())) return;
  FileSaver.INSTANCE.install(saveFile);
  registerAllViews();
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('probe') !== '0') undoProbe = (await import('wdc-cube-test')).UndoProbe;

  const host = document.getElementById('root')!;
  const dispose = render(() => <App />, host);
  import.meta.hot?.dispose(() => {
    dispose();
    host.replaceChildren();
  });
}
