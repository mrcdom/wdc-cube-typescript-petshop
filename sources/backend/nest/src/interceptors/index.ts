/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os interceptadores globais, de fora para dentro:
 *
 * 1. `WebResponseInterceptor` — os métodos das ações devolvem a `Response` (Fetch) do Outcome; ela é escrita no
 *    Express só aqui, depois do commit.
 * 2. `SimulationInterceptor` — latência e falha simuladas da demonstração (`/_demo/config`); desligadas por padrão no
 *    servidor (a configuração inicial é zero), as rotas da demonstração nunca as sofrem.
 * 3. `TransactionInterceptor` — todo pedido que não é GET roda em `required` (o `TransactionServiceImpl` do
 *    wdc-framework-persistence): um erro no meio desfaz o que o pedido gravou; a resposta sai depois do commit.
 */
export { WebResponseInterceptor } from './web-response.interceptor';
export { SimulationInterceptor } from './simulation.interceptor';
export { TransactionInterceptor } from './transaction.interceptor';
