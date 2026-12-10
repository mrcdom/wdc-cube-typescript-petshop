# Projeto

Pet shop de demonstração do wdc-cube. Repositório **público, MIT**.

- Siga a skill `cube-architecture` (em `.claude/skills/`) para tudo que toca places, presenters, scopes e views.
- Views: Solid 2 + `@kobalte/core`, CSS próprio. A apresentação não conhece a view (sem DOM, sem imports de UI).
- Antes de concluir: `pnpm format && pnpm typecheck && pnpm test`. Formatação só pelo Prettier do projeto
  (`.prettierrc.json` na raiz); nunca `npx prettier` sem ela.

## Organização

- Projetos com fontes TypeScript ficam em `sources/<papel>/<projeto>`, com o papel no nome do pacote:
  `shared` (backend e frontend), `backend` (só servidor/worker), `frontend` (só navegador). Ex.:
  `sources/backend/domain` → `petshop-backend-domain`. Um pacote `frontend` nunca depende de um `backend` (exceção:
  `frontend/app-standalone`, que embute o `backend/worker`); `shared` não depende de nenhum dos dois.
- `backend/domain` descreve e guarda dados (contexto, entidades, critérios, repositórios, semente); não conhece
  HTTP, sessão nem ações. `backend/resources` são as ações do servidor (`XxxVerboResource`), o roteador, a
  validação e as mensagens da API; depende do domain, nunca o contrário.

## Uma unidade por arquivo

- Cada classe, componente, entidade ou ação tem o seu arquivo, com o nome dela. Um assunto com várias unidades vira
  uma pasta (`data/customer/customer_criteria.ts`, `customer_repository.ts`; `v-pet-record/` com um arquivo por
  aba).
- Exceção: tipos pequenos que só fazem sentido juntos (um tipo e os seus auxiliares; as constantes de um
  enumerado) podem dividir o arquivo; um `index.ts` só reexporta.
- CSS fica junto do componente que estiliza (`v-pet-photos.css` ao lado de `v-pet-photos.tsx`); o que é tema e
  comum (tokens, reset) fica num CSS de base.
- Catálogos de mensagens: um arquivo por assunto e idioma (`messages/pets/pt-BR.ts`).
- Arquivo que cresce além de ~300 linhas é sinal de que tem mais de uma unidade: divida pelo assunto.
