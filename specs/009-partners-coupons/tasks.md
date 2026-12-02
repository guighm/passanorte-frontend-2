# Tasks: Parceiros e Cupons — Domínio Benefícios v2 (SPE-09)

**Input**: Design documents from `/specs/009-partners-coupons/`

**Prerequisites**: plan.md (required), spec.md (required, decisões ratificadas
P03/Q2 em 02/12/2026), research.md (D1–D9), data-model.md,
contracts/benefits-api.md (**contrato esperado** — nada existe no Swagger real),
quickstart.md (C1–C6, modo MOCKS)

**Contexto da rodada**: feature NOVA (domínio não existe em `src/`). Dois
módulos — `src/features/partners` (RF05) e `src/features/coupons` (RF10) —
seguindo o padrão vigente das SPE-03..06: **TanStack Query client-side via
túnel BFF** (`bffJson`/`bffFetch` de `src/shared/lib/bff.ts`), parsers puros
em `api/contract.ts` com `ContractViolationError`, mensagens em
`api/messages.ts`, schemas zod em `types/`, UI em `components/` reusando
`src/shared/components` (DataTable, states, Button, ConfirmDeleteDialog).
**Mocks governados** (research D2/D9): flag `NEXT_PUBLIC_BENEFITS_MOCKS`
seleciona mock × API real na camada de `queries.ts`; o flip para a API real
acontece na task única de compare contra o Swagger (Governança 5).

**Tests**: nenhum framework de teste configurado (decisão da SPE-01 em
research) — validação por `quickstart.md` C1–C6 + `pnpm build`/`pnpm lint`
sem erros (Constraint 6). Smoke e2e do Playwright estendido no polish
(follow-up do setup da SPE-06).

**Organization**: tasks por user story (US1 parceiro, US2 cupom, US3
cupom manutenção, US4 parceiro manutenção, US5 consulta — P1/P1/P2/P2/P3);
US5 é satisfeito pela listagem das US1/US2 + C5, e fica marcado no phase de
polish para re-verificação.

**Rastreabilidade de contrato**: referências citadas com regra verbatim da
Matriz v2.0/contracts — CNPJ "dígitos verificadores; único" (RF05), custo
"maior ou igual a 1" (RN15/RN16), limite "maior ou igual a 1" (RF10),
"parceiro ativo obrigatório" (RN16), P03 ratificada: "códigos já gerados
continuam válidos; só novos resgates são bloqueados".

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US5)
- Include exact file paths in descriptions

---

## Phase 1: Setup

**Purpose**: confirmar convenções vigentes antes de digitar código novo

- [x] T001 [P] Ler as convenções implementadas (Constraint 2 — `AGENTS.md`) e o padrão a replicar: (1) guias relevantes de `node_modules/next/dist/docs/` para App Router/página nova; (2) estrutura vigente de `src/features/tours` (SPE-05, mais recente) — `api/{contract,queries,messages}.ts`, `types/`, `components/`; (3) assinaturas vigentes do TanStack Query 5 instalado (D1) e o padrão de `invalidation` de `src/features/tours/api/queries.ts:83`; (4) componente `ConfirmDeleteDialog` de `src/shared/components`; (5) `NAV_ITEMS`/`roleCanAccess` em `src/features/auth/guards` — registrar divergências antes de escrever código

**Checkpoint**: convenções confirmadas

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: fundação consumida pelas duas stories

**⚠️ CRITICAL**: nenhuma story começa antes deste phase

- [x] T002 Estender `NAV_ITEMS` em `src/features/auth/guards` com `/admin/partners` (label "Parceiros") e `/admin/coupons` (label "Cupons"), restritos ao papel Administrador como os demais `/admin/*` (`roleCanAccess` existente cobre — research D8); verificar `PanelSidebar`/`PanelHeader` renderizando os novos itens e Fornecedor/funcionário restrito continuando bloqueado (RF03)
- [x] T003 [P] Fixar a convenção de mocks governados: módulo `src/shared/lib/mocks.ts` (transversal, Princípio IV — consumido por `partners` e `coupons`, sem duplicação) com leitura única da flag `NEXT_PUBLIC_BENEFITS_MOCKS` (`isBenefitsMocked()`), delay simulado mínimo determinístico e export do helpers padrão (respostas 2xx/4xx de negócio no formato `ApiError { errorCode, message, details }` — mesmo formato do contrato real confirmado na SPE-01); documentar no README da feature (T027) que o flag é TEMPORÁRIO até o compare (Governança 5)

**Checkpoint**: navegação pronta e flag de mock fixada — stories podem começar

---

## Phase 3: User Story 1 — Cadastrar parceiro (Priority: P1) 🎯 MVP

**Goal**: administrador cadastra parceiro com validação de CNPJ (formato + DV
na UI; unicidade no backend) e o vê na listagem

**Independent Test**: cenários C1 do `quickstart.md` contra mocks (`NEXT_PUBLIC_BENEFITS_MOCKS=1 pnpm dev`)

### Implementation for User Story 1

- [x] T004 [P] [US1] Criar `src/features/partners/types/index.ts`: tipos espelhos do contrato (`PartnerView { id, name, cnpj, contact: string|null, status: "active"|"inactive", createdAt, updatedAt }`, `PartnerListResponse { items, total }`, `PartnerCreateBody { name, cnpj, contact? }`, `PartnerUpdateBody { name?, contact?: string|null (null LIMPA o contato — precedente `toleranceRadiusM: number|null` da SPE-03; ausente = inalterado), status? }` — cnpj em 14 dígitos sem separadores; type alias com index signature implícita para linha do DataTable, padrão das SPEs) e `src/features/partners/types/schema.ts`: `partnerFormSchema` (zod) — `name` (1–200, "Informe o nome.", "Máximo de 200 caracteres."), `cnpj` (aceita entrada com/sem separadores `. / -`, normaliza para 14 dígitos e valida dígitos verificadores módulo-11 — ALGORITMO padrão CNPJ; unicidade NÃO no cliente, 409 é desfecho do backend — D3), `contact` (string ≤ 200, opcional); `partnerUpdateSchema = partnerFormSchema.partial()` com `contact` estendido para aceitar `null` (limpar — U1, mesmo tipo do `PartnerUpdateBody`)
- [x] T005 [P] [US1] Criar `src/features/partners/api/contract.ts` (client-safe, sem import de `http/bff` — padrão SPE-03): `parsePartnerView`, `parsePartnerList`, `parsePartnerCreated` — objeto esperado ⇒ violação é `ContractViolationError`(endpoint+campo); `status` enum fechado `{"active","inactive"}` (valor desconhecido ⇒ violação explícita, nunca badge inventado — padrão `SPOT_STATUSES`); `cnpj` string de 14 dígitos; `contact` string|null; `total` int ≥ 0
- [x] T006 [P] [US1] Criar `src/features/partners/api/messages.ts` (client-safe): `describeActionFailure` para as ações de parceiro — mapear 403 (`AuthorizationDeniedError`) ⇒ "Você não tem permissão para gerenciar parceiros."; 409 unicidade ⇒ "CNPJ já cadastrado para outro parceiro."; 422 ⇒ mensagem da API/validação; `SessionEndedError` ⇒ redireção do cliente; demais ⇒ mensagem acionável genérica (padrão messages.ts vigente)
- [x] T007 [US1] Criar `src/features/partners/api/mocks.ts` (D9 — TEMPORÁRIO, marcado): seed determinístico (2 parceiros ativos + 1 inativo, CNPJs fictícios válidos) e handlers de POST create (201; 409 `cnpj_duplicado` para CNPJ já no seed) — consumido por `queries.ts` quando `isBenefitsMocked()`
- [x] T008 [US1] Criar `src/features/partners/api/queries.ts` (client, D1): `usePartnersQuery({ includeInactive })` — `useQuery({ queryKey: ["partners", includeInactive], queryFn: isBenefitsMocked() ? mocks : bffJson("api/v1/partners?includeInactive=…") + parsePartnerList })`; `useCreatePartnerMutation()` (POST com body validado; em sucesso `invalidateQueries(["partners"])`); helper `invalidatePartners(client)` para as mutações da US4
- [x] T009 [US1] Criar `src/features/partners/components/PartnerFormDialog.tsx` (Base UI dialog, padrão do `EmployeeFormDialog`): React Hook Form + `partnerFormSchema` (resolver zod), campos nome / CNPJ / contato com labels e mensagens do schema, `isPending` botão, erro acionável do `describeActionFailure` preservando dados digitados; modo create apenas nesta task (edit entra na US4)
- [x] T010 [US1] Criar `src/features/partners/components/PartnersView.tsx`: `PartnerPageView` (heading "Parceiros") + botão "Novo parceiro" + `DataTable` colunas nome/CNPJ (formatado XX.XXX.XXX/XXXX-XX para exibição)/contato/status (badge)/criado em — ordenação estável por nome (`Intl.Collator("pt-BR")`, convenção); estados: `isPending` ⇒ `LoadingState`, vazio ⇒ `EmptyState` + CTA "Cadastrar primeiro parceiro", `isError` ⇒ `ErrorState` + "Tentar novamente" (`refetch`), 401 ⇒ redireção `/login` pelo mapa de `SessionEndedError`
- [x] T011 [US1] Criar `src/app/(panel)/admin/partners/page.tsx`: wrapper fino Server Component renderizando `<PartnersView/>` (busca client-side — D1) + `metadata` (padrão das páginas vigentes)

**Checkpoint**: US1 funcional e independente — C1 completo (cadastro, DV recusado, duplicado recusado 409)

---

## Phase 4: User Story 2 — Cadastrar cupom (Priority: P1)

**Goal**: administrador cadastra cupom vinculado a parceiro ativo com custo ≥ 1
e limite ≥ 1 (RN15/RN16)

**Independent Test**: cenário C2 do `quickstart.md` contra mocks (deve rodar
depois de US1 — a listagem de parceiros alimenta o seletor)

### Implementation for User Story 2

- [x] T012 [P] [US2] Criar `src/features/coupons/types/index.ts`: tipos espelhos (`CouponView { id, partnerId, title, description, conditions, cost, totalQuantity, availableQuantity, status, createdAt, updatedAt }`, `CouponListResponse { items }`, `CouponCreateBody { partnerId, title, description, conditions, cost, totalQuantity }` — inteiros ≥ 1 em cost/totalQuantity, research D5; `CouponUpdateBody { title?, description?, conditions?, cost?, availableQuantity?, status? }` — partnerId NÃO é campo de update, data-model) e `src/features/coupons/types/schema.ts`: `couponFormSchema` — `partnerId` (int ≥ 1 "Selecione o parceiro."), `title` (1–200), `description` (1–2000), `conditions` (1–2000), `cost` (int ≥ 1 "Custo mínimo é 1 guaraná."), `totalQuantity` (int ≥ 1 "Limite mínimo é 1."); `couponEditSchema` com `availableQuantity` (int ≥ 1, guarda real é do backend — 422) — edição na US3
- [x] T013 [P] [US2] Criar `src/features/coupons/api/contract.ts` (client-safe): `parseCouponView`, `parseCouponList`, `parseCouponCreated` — `status` enum fechado, `cost`/`totalQuantity`/`availableQuantity` ints ≥ 1 (valor fora ⇒ violação explícita), `partnerId` int ≥ 1, sem paginação (`{ items }` — research D7)
- [x] T014 [P] [US2] Criar `src/features/coupons/api/messages.ts` (client-safe): 409/404 parceiro inexistente ou **inativo** na criação ⇒ "O parceiro selecionado não está disponível — escolha um parceiro ativo." (RN16); 422 guarda de quantidade (US3) ⇒ "A quantidade disponível não pode ser menor que os resgates já comprometidos."; demais mapeadas como T006
- [x] T015 [US2] Criar `src/features/coupons/api/mocks.ts` (D9 — TEMPORÁRIO): seed determinístico (2 cupons de parceiros do seed de T007, um ativo um inativo) + POST create (201; 404/409 se `partnerId` de parceiro inexistente/inativo — RN16)
- [x] T016 [US2] Criar `src/features/coupons/api/queries.ts` (client, D1): `useCouponsQuery()` (mock × `bffJson("api/v1/coupons")` + `parseCouponList`), `useCreateCouponMutation()` (POST; sucesso ⇒ `invalidateQueries(["coupons"])`), `invalidateCoupons(client)`
- [x] T017 [US2] Criar `src/features/coupons/components/CouponFormDialog.tsx` (Base UI dialog + RHF + zod): **seletor de parceiro alimentado por `usePartnersQuery` do módulo partners (D4 — sem cópia de dados/código; fonte única de verdade)**, exibindo APENAS parceiros ativos (FR-007/RN16) e com EmptyState do próprio dialog + CTA "Cadastrar parceiro" quando nenhum ativo existe (edge case do C2.4); campos título/descrição/condições/custo/limite; `isPending` + erro preservando dados; NENHUM conceito de brinde físico, estoque ou ponto de retirada (SC-006 — FR-012)
- [x] T018 [US2] Criar `src/features/coupons/components/CouponsView.tsx` + `src/features/coupons/components/resolvePartnerName.ts` (D4 — resolução do nome via cache de parceiros, "—" para lacuna): heading "Cupons" + botão "Novo cupom" + `DataTable` colunas título/parceiro/**descrição do benefício (truncada com tooltip — FR-012)**/condições (truncada)/custo/quantidade (`availableQuantity` de `totalQuantity`)/status (badge)/criado em; estados Loading/Empty ("Cadastrar primeiro cupom")/Error como T010; listagem administrativa de catálogo **ADMITE sort estável de exibição** por título (precedente SPE-02/D7 + SPE-03); a regra de contrato 2 "NUNCA reordenar pelo cliente" vale para endpoints **analíticos** (SPE-07) e NÃO para esta listagem
- [x] T019 [US2] Criar `src/app/(panel)/admin/coupons/page.tsx`: wrapper fino Server Component renderizando `<CouponsView/>` + `metadata`

**Checkpoint**: US1+US2 funcional — C1 e C2 completos

---

## Phase 5: User Story 3 — Editar e desativar cupom (Priority: P2)

**Goal**: administração de manutenção do cupom — diff PATCH, guarda de
quantidade, status com confirmação (RN14; P03 é efeito colateral da SPE-10)

**Independent Test**: cenário C3 do `quickstart.md` (desativar/reativar/editar)

### Implementation for User Story 3

- [x] T020 [US3] Adicionar `useUpdateCouponMutation()` em `src/features/coupons/api/queries.ts`: `PATCH api/v1/coupons/{id}` via `bffFetch` (mock: handler idempotente) com **SOMENTE o diff** (padrão SPE-04 — NUNCA objeto vazio; submit bloqueado se nada mudou), sucesso ⇒ `invalidateQueries(["coupons"])`
- [x] T021 [US3] Estender `CouponFormDialog` com modo **edit** (dados iniciais + diff): campos título/descrição/condições/custo e `availableQuantity` (editável com aviso da guarda do backend — mensagem do T014 no 422); sem campo de parceiro (imutável — data-model); ação Desativar/Reativar na linha via `ConfirmDeleteDialog` de `src/shared/components` (texto confirmado explicando RN14: "cupom desativado não pode ser resgatado; códigos já gerados permanecem válidos" — FR-016), PATCH parcial `{ status }` com `isPending` na linha
- [x] T022 [US3] Estender `CouponsView`/`CouponRowActions.tsx` (`src/features/coupons/components/`): menu de linha (lucide-react) com Editar / Desativar-Reativar; badge de status coerente com o estado pós-mutação via invalidação (C3.1 — refletido de imediato, SC-004)

**Checkpoint**: C1–C3 completos

---

## Phase 6: User Story 4 — Editar e desativar parceiro (Priority: P2)

**Goal**: manutenção do parceiro com RN16 — parceiro inativo sai do seletor
de NOVOS cupons sem afetar cupons existentes

**Independent Test**: cenário C4 do `quickstart.md` (desativar → some do
seletor de novo cupom → reativar → volta)

### Implementation for User Story 4

- [x] T023 [US4] Adicionar `useUpdatePartnerMutation()` em `src/features/partners/api/queries.ts`: `PATCH api/v1/partners/{id}` com diff (mock idempotente) — campo `cnpj` NUNCA enviado no PATCH (imutável — Assumptions/contrato); `contact` envia `null` explicitamente quando limpo (U1 — ausente = inalterado, T004/contrato); sucesso ⇒ `invalidateQueries(["partners"])`
- [x] T024 [US4] Estender `PartnerFormDialog` com modo **edit** (nome/contato; campo CNPJ em modo somente-leitura com nota "CNPJ não pode ser alterado após a criação" — Assumptions/contrato); ação Desativar/Reativar na linha via `ConfirmDeleteDialog` ("parceiro desativado não aparece como opção para novos cupons; cupons existentes e vínculos não são afetados" — RN16/FR-006)
- [x] T025 [US4] Estender `PartnersView` + `PartnerRowActions.tsx`: menu de linha Editar/Desativar/Reativar (lucide-react); cross-check do C4.2 — após desativação, o seletor do `CouponFormDialog` (T017) deixa de listar o parceiro (cache `["partners"]` invalidado; sem cache obsoleto)

**Checkpoint**: C1–C4 completos

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: consulta (US5), qualidade, auditoria e gate Spec Kit

- [ ] T026 [P] [US5] ⚠️ PENDENTE DE OWNER (sessão de administrador — padrão da SPE-02): Re-verificar a consulta (US5/SC-004) como consumo das listagens: rodar C5 do `quickstart.md` (limites refletidos via invalidação após mudança simulada no mock; "—" do `resolvePartnerName` em lacuna) — sem código novo esperado; código entregue (T018); execução manual com credenciais de admin do owner
- [x] T027 [P] Criar/atualizar `README` do domínio (seção nova em `README.md` na raiz do repo): modo mock (`NEXT_PUBLIC_BENEFITS_MOCKS=1`), compare pendente, e a dependência do backend (microserviço Benefícios — Matriz v2.0) — NENHUM detalhe de implementação além disso
- [x] T028 Emendar `.specify/memory/constitution.md` (Princípio IV — esclarecimento → PATCH, precedente 1.2.1, sem bump de versão): incluir `admin/partners` e `admin/coupons` no mapa de rotas do route group `(panel)` (Sync Impact Report atualizado, como nas emendas anteriores)
- [x] T029 [P] Estender `e2e/smoke.spec.ts` (setup Playwright da SPE-06): smoke administrador autenticado → navegar `/admin/partners` e `/admin/coupons` → headings e botões "Novo" visíveis com mocks — rodar `pnpm test:e2e`
- [x] T030 Executar `/speckit.analyze` (gate OBRIGATÓRIO — Governança 2) — **EXECUTADO em 02/12/2026, gate APROVADO (zero CRITICAL)**; findings MEDIUM (I1 ordenação de listagem de catálogo, U1 `contact: null` para limpar, C1 coluna descrição na listagem) corrigidos nos artefatos; LOWs (A1 probe de limite do contato, C2 verificação SC-006 no T031) pendentes de registro no implement
- [ ] T031 ⚠️ PARCIAL: `pnpm build` e `pnpm lint` SEM erros (executado em 02/12/2026); execução dos cenários C1–C6 com sessão de admin pendente do owner. Executar validação completa do `quickstart.md` (C1–C6 com mocks): `NEXT_PUBLIC_BENEFITS_MOCKS=1 pnpm dev` + `pnpm build && pnpm lint` sem erros (Constraint 6); registrar resultado no fim do `quickstart.md`

**Checkpoint**: feature completa no modelo mock — aguardando o compare de contrato (Governança 5) para o flip

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependência — imediata
- **Foundational (Phase 2)**: depende do Setup — **BLOQUEIA as stories**
- **US1 (Phase 3)**: depende da Phase 2 — MVP completo por si (listagem + cadastro de parceiros)
- **US2 (Phase 4)**: tarefas T012–T015 podem rodar **em paralelo com US1** (arquivos independentes); **T017 (seletor) e T018 (nome do parceiro) dependem da query de parceiros de T008**; T019 fecha o módulo
- **US3 (Phase 5)**: depende de US2 (estende o dialog/view do cupom)
- **US4 (Phase 6)**: depende de US1 (estende o dialog/view de parceiro); independente de US2/US3
- **Polish (Phase 7)**: depende de US1–US4 completos

### User Story Dependencies

- US1 (Parceiro P1): após Foundational, sem dependências de outras stories
- US2 (Cupom P1): artefatos do módulo em paralelo com US1; integração (seletor/nome) consome US1
- US3 (Cupom P2): sequencial após US2 (mesmos arquivos do módulo coupons)
- US4 (Parceiro P2): após US1 (mesmos arquivos do módulo partners); paralelizável com US3 por developer distinto
- US5 (Consulta P3): sem código novo — re-verificação

### Within Each User Story

- Types/schemas e parsers puros primeiro (client-safe, sem dependências)
- Mocks antes de queries; queries antes de componentes; componentes antes da página
- `contract.ts` NUNCA importa de `queries`/`bff` (parsers puros — Princípio I)
- Mutação só aciona após validação zod passar (nada de PATCH com diff vazio)

### Parallel Opportunities

- Setup T001 e Foundational T003 [P]
- US1: T004/T005/T006 em paralelo; depois T007/T008 sequenciais
- US2 (arquivos próprios): T012/T013/T014 em paralelo com US1 inteira
- T026/T027/T029 do polish em paralelo
- US3 (cupom) e US4 (parceiro) por developers distintos após seus módulos fecharem

---

## Implementation Strategy

### MVP First (US1 apenas)

1. Setup + Foundational
2. US1 (parceiros completos) → validar C1 independentemente → checkpoint
3. Demo com mocks; prosseguir

### Incremental Delivery

1. Setup + Foundational → navegação e flag de mock prontos
2. US1 → C1 → **MVP do domínio**
3. US2 → C2 → catálogo de cupons criando-se
4. US3 (+US4 em paralelo, se staffing) → C3/C4 → manutenção completa
5. Polish (US5 re-verificação, smoke e2e, analyze gate, quickstart)

### Pós-feature (fora de tasks.md desta feature)

- **Compare de contrato contra o Swagger real** (Governança 5) — quando o
  microserviço Benefícios existir: atualizar contrato/spec com divergências,
  fazer o flip dos mocks e reexecutar C1–C6 contra `API_BASE_URL` real
- SPE-10 (validação de código — RF11) consome este domínio; retrofits das
  SPE-01..07 via `converge` (Seção 3.2 do `docs/SPECS.md`)

## Notes

- [P] = diferentes arquivos, sem dependência em task incompleta
- **Mocks são TEMPORÁRIOS**: qualquer código escrito contra o contraponto
  esperado está marcado e tem flip único na task de compare (D2/D9)
- NENHUM conceito v1 pode vazar: brinde, estoque de brinde, ponto de
  retirada, "concessão" (SC-006 — verificação do review por task)
- Commit por task ou grupo lógico
- Validação em qualquer checkpoint pelos cenários da quickstart
