/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Self-contained pet shop: the API (the server's rules and SQL repositories, over PGlite kept in IndexedDB) runs in a
 * service worker of the page itself; there is no server.
 */
import { t } from 'petshop-frontend-presentation/i18n';
import { startPetshop } from 'petshop-frontend-views-solid/start';

const RELOAD_KEY = 'petshop:sw-reload';

/**
 * Registers the API service worker and waits for it to control the page. The 1st visit is controlled through the
 * worker's `clients.claim()`; a Shift+F5 comes without control, and a regular reload fixes it (once).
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
