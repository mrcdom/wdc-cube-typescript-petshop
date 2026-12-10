/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/tarefas/:id`: o andamento das tarefas lentas (importação, pagamento).
 */

/** Andamento de uma tarefa lenta do servidor (`/tarefas/:id`). */
export interface TaskStatus<T = unknown> {
  id: number;
  kind: string;
  /** De 0 a 1. */
  progress: number;
  done: boolean;
  /** Resultado, quando terminou bem. */
  result?: T;
  /** Mensagem de falha, quando a tarefa terminou com erro. */
  error?: string;
}

/** Resposta de quem inicia uma tarefa lenta (202). */
export interface TaskStarted {
  taskId: number;
}
