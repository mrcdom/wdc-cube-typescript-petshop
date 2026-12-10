/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O executor dos repositórios com as consultas de uma mesma conexão em fila.
 *
 * Por quê: o núcleo é neutro quanto ao backend e lê em paralelo (`Promise.all` de leituras: linhas de tutor, unidades
 * da sessão, relatórios...). Fora de transação, cada consulta pega a sua conexão do pool e o paralelismo é real. Dentro
 * de uma transação, porém, todas usam a conexão da transação, e uma conexão do PostgreSQL só executa uma consulta por
 * vez: o `pg` enfileirava sozinho, mas avisa (`DeprecationWarning`: "client.query() when the client is already
 * executing a query") e deixa de aceitar no pg 9. Enfileirar aqui dá o mesmo resultado e o mesmo tempo (a conexão já
 * era sequencial), sem obrigar o núcleo a saber se está numa transação.
 *
 * O lugar natural seria a conexão do `wdc-framework-persistence` (`PgConnection.query`), que poderia serializar as
 * próprias consultas; enquanto não o faz, o pet shop as serializa aqui.
 */
import type { Connection, TransactionAwareConnectionProvider } from 'wdc-framework-persistence';
import type { SqlExecutor } from 'wdc-framework-sql';

/** O último trabalho enfileirado em cada conexão (a fila é a corrente de promessas). */
const tails = new WeakMap<Connection, Promise<unknown>>();

/** Executa `work` na conexão depois do que já estiver na fila dela. */
export function serialized<T>(connection: Connection, work: () => Promise<T>): Promise<T> {
  const previous = tails.get(connection);
  const run = previous ? previous.then(work, work) : work();
  const tail = run.catch(() => undefined);
  tails.set(connection, tail);
  // a fila esvaziada sai do mapa (a conexão do pool volta a ser de outro dono)
  void tail.then(() => {
    if (tails.get(connection) === tail) tails.delete(connection);
  });
  return run;
}

/** O executor sobre o provedor de conexões: a da transação corrente (ou uma do pool), em fila. */
export function serialExecutor(connections: TransactionAwareConnectionProvider): SqlExecutor {
  return {
    query: (text, params) => connections.withConnection((connection) => serialized(connection, () => connection.query(text, params))),
  };
}
