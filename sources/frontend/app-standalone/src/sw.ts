/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The service worker: the pet shop API (`petshop-backend-worker`: the server's SQL repositories over PGlite), with
 * PGlite's files and the ready database next to the page (vite-browser-files.ts). In development it is served as a
 * module by Vite; in the build, it becomes `sw.js` (vite.sw.config.ts).
 */
import { startServiceWorker } from 'petshop-backend-worker';
import { BROWSER_FILES } from 'virtual:petshop-browser-files';

startServiceWorker(BROWSER_FILES);
