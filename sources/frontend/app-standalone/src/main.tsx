/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Pet shop autocontido: a API (regras, dados em memória e o diário no IndexedDB) roda num service worker da própria
 * página; não há servidor.
 */
import { t } from 'petshop-frontend-presentation/i18n';
import { startPetshop } from 'petshop-frontend-views-solid/start';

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

const base = import.meta.env.BASE_URL;
startPetshop({ apiBase: `${base}api`, prepareApi: () => startApi(base) });
