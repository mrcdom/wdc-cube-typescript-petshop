# Patas & Cia — pet shop com wdc-cube

Sistema interno fictício de uma rede de pet shops com 4 unidades, usado como aplicação de referência da
arquitetura [wdc-cube](https://www.npmjs.com/package/wdc-cube) (places, presenters, scopes, endereço derivado do
estado). As views são em **Solid 2** com **Kobalte**. O backend é uma API HTTP que roda num **service worker** do
próprio navegador, com dados gerados, sobre os repositórios do framework de persistência WDC (`wdc-framework-domain`
e `wdc-framework-memory`, por link local de `../wdc-cube-typescript/libs`). Ver [docs/plano-backends.md](docs/plano-backends.md).

## Como rodar

```bash
pnpm install
pnpm dev        # compila a apresentação, mantém um tsc -w e sobe o Vite
```

Abra <http://127.0.0.1:5181/>. Usuários (senha **`petshop`**): `ana` (gerente), `bruno` (recepção), `carla`
(veterinário), `davi` (banho e tosa), `elisa` (caixa).

```bash
pnpm typecheck  # todos os pacotes
pnpm test       # apresentação (sem DOM) e suíte HTTP da API (Node)
pnpm build
```

## Estrutura

```
contract/            petshop-contract — tipos da API REST comuns aos backends e à apresentação
core/                petshop-core — regras da API: roteador neutro (Request → Response), contexto de dados, critérios
                     e repositórios (interfaces), semente determinística, mensagens (en/pt/it)
data-memory/         petshop-data-memory — repositórios em memória (wdc-framework-memory), diário (IndexedDB) e o
                     service worker
api-test/            petshop-api-test — suíte HTTP comum (roteador do core sobre data-memory)
presentation/        petshop-presentation — places, keys, presenters, scopes, domínio (só .ts, sem view)
presentation-test/   petshop-presentation-test — testes da apresentação, sem DOM (Vitest + wdc-cube-test)
views-solid/         petshop-views-solid — views Solid 2 + Kobalte e a partida comum (código-fonte, sem build próprio)
app-standalone/      petshop-app-standalone — autocontido: views + API no service worker (`pnpm dev`, porta 5181)
app-spa/             petshop-app-spa — SPA comum: views + backend em /api (`pnpm dev:spa`, porta 5182)
```

- A **apresentação** compila com `tsc -b` para `lib/` (decoradores legados do wdc-cube); o renderer e os testes
  leem `lib/`.
- As **views** espelham a árvore da apresentação em `src/modules` (`v-xxx.tsx`, cada área com seu
  `registerViews`, reunidos em `view-catalog.ts`). Scope sem view registrada aparece na tela como "Não abriu".

## Licença

MIT — ver [LICENSE](LICENSE).
