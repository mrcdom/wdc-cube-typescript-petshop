/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The entry of the disk build (vite.disk.config.ts): the pet shop opened straight from the disk (`file://`), with no
 * server and no service worker (there is none on `file://`). The API runs in the page itself (`page-api.ts`: the
 * server's SQL repositories over PGlite, created from the ready database the script carries); the images, framed
 * documents and links that point at it go through it (`api-images.ts`, `api-frames.ts`, `api-links.ts`); the data is
 * in IndexedDB, or in memory where the browser blocks it for local files.
 *
 * One tab at a time holds the database (`tab-lock.ts`): a second tab says the pet shop is open in another one and
 * offers to take it over; the first then closes its database and says so (`tab-notice.ts`).
 */
import { startPetshop } from 'petshop-frontend-views-solid/start';
import { bridgeApiFrames } from './api-frames';
import { bridgeApiImages } from './api-images';
import { bridgeApiLinks } from './api-links';
import { startPageApi, type PageApi } from './page-api';
import { holdDatabase } from './tab-lock';
import { showInUse, showTakenOver } from './tab-notice';

const API_BASE = './api';
/** Set before the reload that brings the pet shop back to a tab that lost it: take over without asking again. */
const TAKE_OVER_KEY = 'petshop:take-over';

startPetshop({
  apiBase: API_BASE,
  prepareApi: async () => {
    const takeOver = sessionStorage.getItem(TAKE_OVER_KEY) === '1';
    sessionStorage.removeItem(TAKE_OVER_KEY);
    let starting: Promise<PageApi> | undefined;
    await holdDatabase(
      {
        busy: (take) => {
          const hide = showInUse(() => {
            hide();
            take();
          });
        },
        takenOver: async () => {
          await starting?.then((api) => api.close()).catch(() => undefined);
          showTakenOver(() => {
            sessionStorage.setItem(TAKE_OVER_KEY, '1');
            location.reload();
          });
        },
      },
      takeOver,
    );
    starting = startPageApi(API_BASE);
    const api = await starting;
    bridgeApiImages(api);
    bridgeApiFrames(api);
    bridgeApiLinks(api);
    return true;
  },
});
