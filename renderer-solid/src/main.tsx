/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Partida do pet shop: instrumentação dos scopes, API no service worker, serviços da plataforma,
 * catálogo de views e a raiz do wdc-cube.
 */
// Primeiro, de propósito: decide como todo scope avisa as mudanças, e precisa rodar antes de existir um.
import './instrumentation';

import { render } from '@solidjs/web';
import { onCleanup, onSettled, type Element } from 'solid-js';
import { PageHistoryManager } from 'wdc-cube';
import { bindScope } from 'wdc-cube-solid';
import { FileSaver, HttpClient } from 'petshop-presentation';
import { RootPresenter } from 'petshop-presentation/root';
import { t } from 'petshop-presentation/i18n';
import { RootView } from './modules/v-root';
import { I18nProvider } from '@kobalte/core/i18n';
import { locale, startAppearance } from './appearance';
import { registerAllViews } from './modules/view-catalog';
import './styles/index.css';

type Probe = typeof import('wdc-cube-test').UndoProbe;
let undoProbe: Probe | undefined;

const RELOAD_KEY = 'petshop:sw-reload';

/**
 * Registra o service worker da API e espera ele controlar a página. A 1ª visita fica controlada pelo
 * `clients.claim()` do worker; um Shift+F5 vem sem controle, e uma recarga comum resolve (uma vez).
 */
async function startApi(base: string): Promise<boolean> {
  if (!('serviceWorker' in navigator)) throw new Error(t('components.start.noServiceWorker'));
  const dev = import.meta.env.DEV;
  await navigator.serviceWorker.register(dev ? `${base}src/sw.ts` : `${base}sw.js`, {
    type: dev ? 'module' : 'classic',
    scope: base,
  });
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 3000);
      navigator.serviceWorker.addEventListener('controllerchange', () => (clearTimeout(timer), resolve()), { once: true });
    });
  }
  if (navigator.serviceWorker.controller) {
    sessionStorage.removeItem(RELOAD_KEY);
    return true;
  }
  if (sessionStorage.getItem(RELOAD_KEY) === '1') throw new Error(t('components.start.swNotControlling'));
  sessionStorage.setItem(RELOAD_KEY, '1');
  location.reload();
  return false;
}

/** Salvar arquivo: o serviço da plataforma que a apresentação usa. */
function saveFile(name: string, content: Blob): void {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A virada do dia: a plataforma avisa a apresentação quando a pessoa volta ou age, e a cada minuto. */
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
  // A raiz não tem slot acima: é ligada aqui, uma vez, no corpo.
  const scope = bindScope(presenter.scope);
  // o idioma dos componentes (números, datas, calendário) segue a Aparência
  return (
    <I18nProvider locale={locale()}>
      <RootView scope={scope} />
    </I18nProvider>
  );
}

async function boot(): Promise<void> {
  // antes de tudo: a tela de espera já sai no tema escolhido
  startAppearance();
  const base = import.meta.env.BASE_URL;
  HttpClient.INSTANCE.baseUrl = `${base}api`;
  if (!(await startApi(base))) return;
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

boot().catch((caught: unknown) => {
  document.body.textContent = t('components.start.failed', { error: String(caught) });
  console.error(caught);
});
