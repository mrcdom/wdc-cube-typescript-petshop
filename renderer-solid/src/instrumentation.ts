/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Entrega ao Solid a instrumentação de todos os scopes, ANTES de existir algum: `@Observable` instala
 * os acessores na primeira instância de cada classe. Importado primeiro pelo main.tsx.
 */
import { useSolidScopes } from 'wdc-cube-solid';

useSolidScopes();
