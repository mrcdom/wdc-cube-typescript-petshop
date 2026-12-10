/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Pet shop como SPA comum: as views falam com o backend (NestJS + PostgreSQL) em `/api`, na mesma origem — em
 * desenvolvimento, pelo proxy do Vite; em produção, pelo servidor que entrega a página.
 */
import { startPetshop } from 'petshop-frontend-views-solid/start';

startPetshop({ apiBase: `${import.meta.env.BASE_URL}api` });
