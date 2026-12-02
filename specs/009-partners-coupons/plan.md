# Implementation Plan: Parceiros e Cupons — Domínio Benefícios v2 (SPE-09)

**Branch**: `009-partners-coupons` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/009-partners-coupons/spec.md`

## Summary

Implementar o domínio **Benefícios v2.0** no painel PassaNorte (Matriz
17/11/2026): gestão administrativa de **parceiros** (RF05 — nome, CNPJ
validado e único, contato opcional, ativo/desativação lógica) e **cupons**
(RF10 — parceiro ativo obrigatório, título, benefício, condições, custo ≥ 1
guaranás, limite ≥ 1, ativo/desativação), com RBAC de Administrador e nenhuma
reminiscência do modelo v1 de brindes físicos. Decisões ratificadas na spec
(02/12/2026 — Clarifications): P03 e sua analogia — cupom/parceiro desativado
é barreira de **criação** (novo resgate/cadastro/vínculo), nunca de
**consumo** (códigos já gerados continuam válidos para a SPE-10/RN18).

**Contrato**: o microserviço Benefícios **não existe no Swagger real** —
`contracts/benefits-api.md` é **contrato esperado** (Governança 5): UI
construída com baseline de contrato + mocks temporários marcados; o compare
campo a campo contra o Swagger real é task obrigatória e gate de encerramento.

**Camada de dados**: padrão vigente do repo (REVISÃO 2 da SPE-02, adotado por
SPE-03..07) — **client-side com TanStack Query** (`useQuery`/`useMutation`),
exclusivamente pelo túnel BFF (`/api/proxy/[...path]`), invalidação de cache
após mutações; parsers puros em `contract.ts` com `ContractViolationError`;
mensagens em `messages.ts`; formulários React Hook Form + Zod; listagem em
`DataTable`; estados e confirmação via componentes de `src/shared/components`.

## Technical Context

**Language/Version**: TypeScript 5.x sobre Next.js 16.4.6 (App Router) +
React 19.3.0 — versões de `package.json` são a referência (Constraint 1).

**Primary Dependencies**: nenhuma nova dependência. Tailwind CSS 4 (tokens da
SPE-08), TanStack Query 5 (dados client-side via BFF), TanStack Table
(`DataTable` transversal, SPE-02), React Hook Form + Zod (formulários e
schemas espelhando limites do contrato + CNPJ com dígitos verificadores), Base
UI (diálogos de formulário/confirmação), lucide-react (ícones), componentes
`src/shared/components` (Button, DataTable, EmptyState, ErrorState,
LoadingState, ConfirmDeleteDialog), `cn` de `src/shared/lib`.

**Storage**: N/A no frontend — persistência exclusiva do backend (Princípio I
e II). O painel não guarda CNPJ ou dados de parceiro além do refletido pela
API; sem `localStorage` para dados de negócio (Princípio III).

**Testing**: nenhum framework de teste configurado (decisão da SPE-01).
Validação: cenários de `quickstart.md` executados manualmente — nesta feature,
contra **mocks governados** até o prove do Swagger real — mais `pnpm build` e
`pnpm lint` sem erros (Constraint 6).

**Target Platform**: navegador moderno (desktop), servido por `pnpm dev` /
`pnpm build && pnpm start`.

**Project Type**: web application (App Router), feature-based — **dois
módulos**: `src/features/partners` e `src/features/coupons` (`api/`,
`components/`, `types/` em cada um; nenhum `guards/` novo — guardas da
SPE-01), rotas novas `src/app/(panel)/admin/partners` e
`src/app/(panel)/admin/coupons` (Princípio IV), transversais em
`src/shared`.

**Performance Goals**: listagens de catálogo do MVP (dezenas de itens),
sem paginação (convenção de rotas/eventos no backend — research D7);
respostas de formulário < carregamento perceptível via estados de UI
(Princípio V).

**Constraints**: autorização final do backend (403 para Fornecedor —
Princípio II); `pnpm build`/`lint` sem erros (Constraint 6); nenhuma
dependência nova sem emenda da constituição (Constraint 1).

**Scale/Scope**: 2 telas administrativas (parceiros, cupons) + diálogos de
formulário/confirmação; ~2 módulos de feature, ~8 endpoints de contrato
esperado. Sem impacto no dashboard e na área do Fornecedor (SPE-10 cuidará da
nomenclatura do papel).

## Constitution Check

*GATE: pre-Phase 0 — re-check pós-Phase 1 no fim do arquivo.*

| Princípio | Verificação | Status |
| --- | --- | --- |
| I — API como Contrato único | Nenhum endpoint existe no Swagger: a feature segue o padrão constitucional de **contrato esperado** (`contracts/benefits-api.md`) + mocks marcados + compare obrigatório | ✅ Padrão previsto |
| II — Backend é a autoridade | Painel não calcula saldo, não debita, não gera/valida código, não decide autorização; unicidade de CNPJ é recusa do backend (UI valida apenas formato/DV de entrada) | ✅ |
| III — Sessão segura, dados mínimos | Chamadas client exclusivamente pelo túnel BFF; sem dados sensíveis (CNPJ é dado comercial, não PII de turista); nenhum localStorage | ✅ |
| IV — Estrutura feature-based | Módulos em `src/features/{partners,coupons}`; rotas dentro de `(panel)/admin/*`; reuso obrigatório de `src/shared/components` | ✅ — **requer atualização do mapa de rotas do Princípio IV** (emenda tipo PATCH durante implementação, como em 1.2.1) |
| V — Estados de UI explícitos | Carregamento/vazio/erro em toda listagem e formulário; confirmação explícita nas desativações | ✅ |
| Constraint 1 (stack/dependências) | Nenhuma dependência nova — tudo da lista sancionada | ✅ |
| Constraint 5 (caminho único de API) | `apiFetch`/`apiJson` server-side e túnel BFF client-side exclusivamente | ✅ |
| Governança 5 (compare de contrato) | Task obrigatória de compare contra o Swagger real é pré-condição de encerramento | ✅ Registrado no plan e na quickstart |

**Gates**: NENHUMA violação — a exigência de emenda do Princípio IV (mapa de
rotas) é esclarecimento previsto, não violação.

## Project Structure

### Documentation (this feature)

```text
specs/009-partners-coupons/
├── plan.md              # Este arquivo
├── research.md          # Phase 0 — decisões D1..D8
├── data-model.md        # Phase 1 — entidades Parceiro e Cupom
├── quickstart.md        # Phase 1 — validação de ponta a ponta (mocks)
├── contracts/
│   └── benefits-api.md  # Contrato esperado do microserviço Benefícios
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── (panel)/
│   │   └── admin/
│   │       ├── partners/page.tsx      # Listagem + CRUD de parceiros (RF05)
│   │       └── coupons/page.tsx       # Listagem + CRUD de cupons (RF10)
│   └── api/proxy/[...path]/           # túnel BFF existente (sem mudança)
├── features/
│   ├── partners/                      # NOVO (SPE-09, RF05)
│   │   ├── api/  (contract.ts, queries.ts, messages.ts)
│   │   ├── components/  (PartnersView, PartnerFormDialog, PartnerRowActions)
│   │   └── types/  (schemas zod + tipos espelhos)
│   └── coupons/                       # NOVO (SPE-09, RF10)
│       ├── api/  (contract.ts, queries.ts, messages.ts)
│       ├── components/  (CouponsView, CouponFormDialog, CouponRowActions)
│       └── types/  (schemas zod + tipos espelhos)
└── shared/
    └── components/                    # SEM novos componentes transversais
```

**Structure Decision**: dois módulos de feature (um por entidade), seguindo a
granularidade de `src/features/{employees,attractions,events,tours}`. O
vínculo entre eles é leitura: o formulário de cupom consome a listagem de
parceiros do módulo partners (seletor). Nenhum componente transversal novo é
criado — painel de navegação da SPE-01 recebe os dois itens (já filtrados por
papel).

## Complexity Tracking

> Nenhuma violação de constituição a justificar.

### Re-check pós-Phase 1 (02/12/2026)

- Princípio I: `contracts/benefits-api.md` criado como contrato esperado com
  compare obrigatório marcado; mocks governados previstos (research D2/D9) —
  ✅ padrão constitucional.
- Princípio II: nenhuma regra de negócio calculada no cliente (unicidade de
  CNPJ, guarda de quantidade, resgate, código e saldo são do backend); DV do
  CNPJ é validação de formato na entrada, com desfecho do backend como
  autoridade — ✅.
- Princípio IV: módulos e rotas dentro da árvore vigente; a inclusão de
  `/admin/partners` + `/admin/coupons` no mapa de rotas do Princípio IV é
  **emenda (esclarecimento → PATCH) a executar na implementação**, como o
  precedente 1.2.1 — pendência registrada como task de constituição.
- Constraint 1: nenhuma dependência nova nos artefatos — ✅.

