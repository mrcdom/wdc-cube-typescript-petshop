/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O que as telas de vendas, PDV e caixa compartilham ao chamar as ações da API: a mensagem de uma falha da API e o
 * acompanhamento de uma tarefa lenta (o pagamento) até o fim.
 */
import { TaskGet, type TaskStatus } from 'petshop-shared-api';
import { ApiError } from '../../../../domain/index';
import { apiSession } from '../../../../infra/index';

/**
 * A mensagem de uma falha da API, para mostrar na própria tela (com "tentar de novo"); `undefined`
 * se não é falha da API — um defeito, que vai ao aviso de erro da raiz.
 */
export function apiFailureMessage(caught: unknown): string | undefined {
  return caught instanceof ApiError ? caught.message : undefined;
}

/** Intervalo entre consultas a uma tarefa lenta, em ms. */
export const TASK_POLL_MS = 400;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Acompanha a tarefa até o fim (`TaskGet`), avisando o andamento (0 a 1) a cada consulta. Devolve o estado final
 * (com `error` se a tarefa falhou).
 */
export async function waitTask(id: number, onProgress: (progress: number) => void, interval = TASK_POLL_MS): Promise<TaskStatus> {
  for (;;) {
    const { task } = await new TaskGet().id(id).run(apiSession());
    onProgress(task.progress);
    if (task.done) return task;
    await wait(interval);
  }
}
