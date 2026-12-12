/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The entry of the disk build (vite.disk.config.ts): the pet shop opened straight from the disk (`file://`), with no
 * server and no service worker (there is none on `file://`). The API runs in the page itself (`page-api.ts`); the
 * images, framed documents and links that point at it go through it (`api-images.ts`, `api-frames.ts`,
 * `api-links.ts`); the data is in IndexedDB, or in memory where the browser blocks it for local files.
 */
import { startPetshop } from 'petshop-frontend-views-solid/start';
import { bridgeApiFrames } from './api-frames';
import { bridgeApiImages } from './api-images';
import { bridgeApiLinks } from './api-links';
import { startPageApi } from './page-api';

const API_BASE = './api';

startPetshop({
  apiBase: API_BASE,
  prepareApi: async () => {
    const api = await startPageApi(API_BASE);
    bridgeApiImages(api);
    bridgeApiFrames(api);
    bridgeApiLinks(api);
    return true;
  },
});
