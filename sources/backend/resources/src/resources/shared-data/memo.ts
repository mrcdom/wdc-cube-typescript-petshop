/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Cache dos cálculos sobre repositórios: por versão (`memo`) ou por pedido.
 */
import type { PetshopData } from 'petshop-backend-domain';
import type { VersionStamp } from 'petshop-backend-domain';

/** O que `memo` precisa de um repositório: o carimbo de versão, se o backend o oferecer. */
export interface Versioned {
  version?(): VersionStamp;
}

const caches = new WeakMap<object, Map<string, { stamps: VersionStamp[]; value: Promise<unknown> }>>();
/** Cache de um pedido só (os dados do pedido, `PetshopData`): o dos backends sem carimbo de versão. */
const requestCaches = new WeakMap<PetshopData, Map<string, Promise<unknown>>>();

/** Guarda o cálculo enquanto durar o pedido (`data` é de um pedido só); um cálculo que falha sai do cache. */
function perRequest<T>(data: PetshopData, key: string, compute: () => Promise<T>): Promise<T> {
  let cache = requestCaches.get(data);
  if (!cache) requestCaches.set(data, (cache = new Map()));
  const hit = cache.get(key);
  if (hit) return hit as Promise<T>;
  const value = compute();
  cache.set(key, value);
  value.catch(() => {
    if (cache.get(key) === value) cache.delete(key);
  });
  return value;
}

/**
 * Valor calculado sobre repositórios, refeito só quando algum deles muda.
 *
 * Funciona nos dois backends: guarda entre pedidos apenas se TODOS os `deps` oferecem `version()` (a memória
 * oferece). Sem carimbo (o SQL), guarda só durante o pedido (`data` é de um pedido): as linhas de uma listagem
 * (`customerRow` de 2400 tutores) dividem um cálculo só, e o pedido seguinte recalcula. Dentro de um pedido, o valor
 * é o da 1ª leitura: uma rota que grava numa coleção de `deps` e depois relê o valor deve usar outra chave. O cache fica preso à tabela do primeiro dependente (vive enquanto ela viver) e a
 * chave leva o idioma do contexto, pois o valor pode ter textos traduzidos. `deps` precisa listar toda coleção lida
 * por `compute`. Guarda a promessa, não o valor: pedidos que chegam enquanto o cálculo corre (um `Promise.all` de
 * linhas, por exemplo) esperam o mesmo cálculo em vez de cada um reler as coleções; um cálculo que falha sai do cache.
 */
export async function memo<T>(data: PetshopData, key: string, deps: readonly Versioned[], compute: () => Promise<T>): Promise<T> {
  const stamps: VersionStamp[] = [];
  for (const dep of deps) {
    const stamp = dep.version?.();
    if (!stamp) return perRequest(data, key, compute);
    stamps.push(stamp);
  }
  if (stamps.length === 0) return compute();
  let cache = caches.get(stamps[0]!.owner);
  if (!cache) caches.set(stamps[0]!.owner, (cache = new Map()));
  const fullKey = `${data.context.locale}|${key}`;
  const same = (a: VersionStamp[]) => a.length === stamps.length && a.every((s, i) => s.owner === stamps[i]!.owner && s.version === stamps[i]!.version);
  const hit = cache.get(fullKey);
  if (hit && same(hit.stamps)) return hit.value as Promise<T>;
  // guarda com as versões de ANTES do cálculo: se algo mudou no meio, o próximo pedido recalcula
  const value = compute();
  cache.set(fullKey, { stamps, value });
  value.catch(() => {
    if (cache.get(fullKey)?.value === value) cache.delete(fullKey);
  });
  return value;
}
