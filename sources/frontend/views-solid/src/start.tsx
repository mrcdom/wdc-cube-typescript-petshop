/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Partida do pet shop, comum aos aplicativos: instrumentação dos scopes, serviços da plataforma, catálogo de
 * views e a raiz do wdc-cube. Onde a API mora é do aplicativo: o autocontido a sobe num service worker, o SPA fala
 * com o backend (`startPetshop`).
 */
// Primeiro, de propósito: decide como todo scope avisa as mudanças, e precisa rodar antes de existir um.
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

/** Como o aplicativo começa. */
export interface StartOptions {
  /** Endereço da API (`/api`, `https://…/api`). */
  apiBase: string;
  /**
   * Prepara a API antes da primeira tela (o autocontido registra o service worker). `false`: a página vai recarregar,
   * não desenha nada.
   */
  prepareApi?: () => Promise<boolean>;
}

/** Começa o aplicativo no `#root`. */
export function startPetshop(options: StartOptions): void {
  boot(options).catch((caught: unknown) => {
    document.body.textContent = t('components.start.failed', { error: String(caught) });
    console.error(caught);
  });
}

async function boot(options: StartOptions): Promise<void> {
  // antes de tudo: a tela de espera já sai no tema escolhido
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
