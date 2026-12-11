/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pet shop as a regular SPA: the views talk to the backend (NestJS + PostgreSQL) at `/api`, on the same origin — in
 * development, through the Vite proxy; in production, through the server that delivers the page.
 */
import { startPetshop } from 'petshop-frontend-views-solid/start';

startPetshop({ apiBase: `${import.meta.env.BASE_URL}api` });
