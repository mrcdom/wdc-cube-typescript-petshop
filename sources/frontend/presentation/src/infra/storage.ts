/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Acesso ao armazenamento do navegador, que pode faltar (janela privada, dados bloqueados, testes
 * sem DOM com dublê em `globalThis`): toda leitura e escrita tolera a falha.
 */

type Area = 'session' | 'local';

function storageOf(area: Area): Storage | undefined {
  try {
    const target = globalThis as { sessionStorage?: Storage; localStorage?: Storage };
    return area === 'session' ? target.sessionStorage : target.localStorage;
  } catch {
    return undefined;
  }
}

/** Lê um valor guardado, ou `undefined`. */
export function readStored(area: Area, key: string): string | undefined {
  try {
    return storageOf(area)?.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Guarda um valor; `undefined` apaga. Falhas são ignoradas (o valor só não sobrevive ao F5). */
export function writeStored(area: Area, key: string, value: string | undefined): void {
  try {
    const storage = storageOf(area);
    if (value === undefined) storage?.removeItem(key);
    else storage?.setItem(key, value);
  } catch {
    // armazenamento bloqueado: segue sem lembrar
  }
}
