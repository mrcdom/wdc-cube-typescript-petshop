/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What the sales, POS and cash register screens share when calling the API actions: the message of an API failure and
 * following a slow task (the payment) to the end.
 */
import { TaskGet, type TaskStatus } from 'petshop-shared-api';
import { ApiError } from '../../../../domain/index';
import { apiSession } from '../../../../infra/index';

/**
 * The message of an API failure, to show on the screen itself (with "try again"); `undefined`
 * if it is not an API failure — a defect, which goes to the root's error notice.
 */
export function apiFailureMessage(caught: unknown): string | undefined {
  return caught instanceof ApiError ? caught.message : undefined;
}

/** Interval between queries to a slow task, in ms. */
export const TASK_POLL_MS = 400;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Follows the task to the end (`TaskGet`), reporting the progress (0 to 1) on each query. Returns the final state
 * (with `error` if the task failed).
 */
export async function waitTask(id: number, onProgress: (progress: number) => void, interval = TASK_POLL_MS): Promise<TaskStatus> {
  for (;;) {
    const { task } = await new TaskGet().id(id).run(apiSession());
    onProgress(task.progress);
    if (task.done) return task;
    await wait(interval);
  }
}
