# Research: Parceiros e Cupons — Domínio Benefícios v2 (SPE-09)

**Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## D1. Camada de dados: TanStack Query via túnel BFF (padrão vigente)

- **Decision**: leituras com `useQuery`, mutações com `useMutation`,
  invalidação de cache após sucesso — tudo exclusivamente pelo túnel BFF
  (`/api/proxy/[...path]`), como no REVISÃO 2 da SPE-02 e nas SPE-03..07
  (`src/features/*/api/queries.ts`).
- **Rationale**: é o padrão consolidado do repo; a fundação (SPE-01/BFF) já
  resolve anexo de token server-side e renovação 401 com replay
  (Constraint 5). Cada nova feature repete o padrão sem desvios.
- **Alternatives considered**: Server Components + Server Actions (rodada 1 da
  SPE-02, D2 original) — rejeitado: supersedido pelo owner em 2026-11-06; não
  reabrir a decisão sem motivo.

## D2. Contrato inexistente no backend — contrato esperado + mocks governados

- **Finding**: o Swagger real da Passanorte API não expõe NENHUMA rota de
  parceiros ou cupons (grep em `src/` e `contracts/` confirma zero ocorrências
  do domínio). A única API "real" disponível é a v1 — incompatível com a
  Matriz v2.0.
- **Decision**: `contracts/benefits-api.md` é **contrato esperado** criado a
  partir da spec + Matriz v2.0, seguindo as convenções JÁ CONFIRMADAS do
  backend real (camelCase, `ApiError {errorCode, message, details}`, 422 via
  `HTTPValidationError`, HTTPBearer, 403 para sessão sem papel, paginado
  `{items,total}` onde a API usa). Implementação com **mocks temporários
  marcados** na camada de `api/` (padrão "mock governado" da SPE-06
  pré-flip): flag de ambiente seleciona mock × API real, e o flip acontece
  na task única de compare contra o Swagger real (Governança 5, idêntica à
  SPE-01).
- **Rationale**: desbloqueia a UI sem inventar dados que se pareçam
  definitivos; o compare campo a campo é gate de encerramento.
- **Alternatives considered**: esperar o backend — rejeitado (bloquearia a
  feature inteira; o padrão constitucional existe exatamente para isso).

## D3. Validação de CNPJ: DV calculado no cliente, unicidade é do backend

- **Decision**: o schema Zod da UI valida formato (aceita entrada com/sem
  separadores, normaliza para 14 dígitos) **e dígitos verificadores
  (DV)** calculados localmente (algoritmo módulo 11 padrão de CNPJ) — a
  unicidade NÃO é verificada no cliente: recusa 409 do backend é o desfecho
  (Princípio II), com mensagem clara e formulário preservado (FR-016 da
  spec v2: edge case de duplicidade simultânea).
- **Rationale**: DV é formato, não regra de negócio — validar na entrada
  evita ida e volta inútil; unicidade exige fonte de verdade que só o
  backend tem. Mesma divisão de responsabilidade da SPE-02 (formato na UI,
  unicidade no servidor).
- **Alternatives considered**: não validar DV na UI e confiar só no 422 —
  rejeitado (feedback lento e genérico ao operador; o FR exige mensagem
  específica na UI).

## D4. Granularidade de módulos e vínculo cupom → parceiro

- **Decision**: dois módulos — `src/features/partners` e
  `src/features/coupons`. O formulário de cupom consome o `useQuery` de
  parceiros do módulo partners para o seletor (fonte única de verdade do
  catálogo, sem cópia). O seletor lista apenas parceiros **ativos**
  (RN16/FR-007): a listagem para o formulário usa a mesma query com
  `includeInactive=true` resolvida client-side (filtra ativos para o
  seletor) até o compare decidir se a filiação é query param.
- **Rationale**: copiar tipos/queries entre módulos violaria o Princípio IV;
  a listagem de parceiros é pequena (catálogo do MVP) e o cruzamento client
  é barato e coerente com o padrão "painel lê e reflete".
- **Alternatives considered**: módulo único `src/features/benefits` —
  rejeitado: **o nome já existe** (`src/features/benefits` = fluxo de
  concessão da SPE-06, descontinuada porém presente no working tree);
  reuso-lo para gestão de parceiros confundiria a migração para a SPE-10
  (que vai REESCREVER aquele fluxo). Também rejeitado resolver nomes de
  parceiro por API separada — não existe no contrato esperado (a resolução
  é client-side e barata).

## D5. Limite de caracteres e quantidades

- **Decision**: limites de texto seguem o padrão confirmado do backend
  (1–200 para nomes/títulos, 1–2000 para descrições — research/probes das
  SPE-02/03/04). Custo e limite são **inteiros ≥ 1** (RN15/RN16; spec
  Assumptions); o formulário trata como número inteiro com input
  numérico. `availableQuantity` editável via PATCH com guarda do backend
  (≥ resgates comprometidos, recusa 422) — espelho exato da guarda já
  confirmada de estoque de brinde da SPE-05 (`PrizeStockUpdateBody`).
- **Rationale**: reaproveitar limites já confirmados em probes reais
  reduz risco no compare; o espelho da guarda de estoque é o precedente
  mais próximo do domínio (quantidade consumida pelo lado turista).
- **Alternatives considered**: custo fracionário (centavos) — rejeitado:
  guaranás são créditos contáveis por visita/rota (RN01/RN02), inteiros
  na Matriz.

## D6. Status e desativação lógica: payload do PATCH

- **Decision**: `status` como campo do PATCH aceitando `active` e
  `inactive` (diferente do precedentes de employees, onde reativação era a
  única constante — D8 da SPE-02; parceiro/cupom exigem ida e volta,
  FR-006/FR-010 e US-3/US-4 incluindo reativação). Views exponham `status`
  string com enum fechado no parser (violação de contrato para valor
  desconhecido — padrão `SPOT_STATUSES` da SPE-03).
- **Rationale**: desativação lógica é explícita da Matriz (RN14/RF05) e
  inclui reativação; enum fechado segue o padrão defensivo do repo.
- **Alternatives considered**: endpoint dedicado `/deactivate` (como
  `/employees/{id}/revoke`) — rejeitado: o v1 só precisava de revogação
  unidirecional; aqui a reativação é requisito e um só PATCH parcial é
  mais simples e compatível com o PATCH "todos os campos opcionais"
  confirmado nos contratos reais.

## D7. Paginação: sem paginação nas listagens (convenção vigente)

- **Decision**: `GET /partners` e `GET /coupons` sem paginação —
  `{ items: [...] }` (e `total` opcional para parceiros, espelhando
  employees). Escopo do MVP: dezenas de itens, listagens client-side em
  `DataTable` com ordenação estável do componente.
- **Rationale**: SPE-04 (eventos) e SPE-05 (rotas) já consolidaram listagens
  sem paginação neste backend; cupons/parceiros são catálogos administrativos
  ainda menores. Se o compare mostrar paginação real, é divergência a
  atualizar em spec + contrato.
- **Alternatives considered**: paginação server-side completa — rejeitada:
  nenhum precedente confirmado no backend e YAGNI para o MVP.

## D8. Navegação e papéis: novos itens no menu da SPE-01

- **Decision**: `NAV_ITEMS` (`src/features/auth/guards`) recebe
  `/admin/partners` e `/admin/coupons` (restritos ao papel Administrador,
  como os demais `/admin/*` — `roleCanAccess` existente cobre por padrão).
  A nomenclatura do papel "funcionário" → "Fornecedor" (v2.0) é retrofit
  da SPE-01/02 (Seção 3.2 do `docs/SPECS.md`) — NÃO entra nesta feature;
  os guardas atuais já bloqueiam o papel restrito de rotas `/admin/*`.
- **Rationale**: zero mudança de fundação aqui; a Matriz mantém dois papéis
  e a renomeação é cosmético + contrato (a tarefa única de retrofit pode
  atualizar labels e papéis juntos).
- **Alternatives considered**: renomear papel nesta feature — rejeitado:
  expande escopo, arrasta contrato do backend (session claim) e conflita
  com o padrão de retrofis separados.

## D9. Mocks: forma do "mock governado"

- **Finding**: a SPE-06 usou mock.ts removido no flip (SPE-06 T019).
  Precisa-se de forma reproduzível sem dependência nova (sem msw).
- **Decision**: módulo `api/mocks.ts` por feature, selecionado por variável
  de ambiente (ex.: `NEXT_PUBLIC_API_MOCKS=benefits` ou flag única) lida na
  camada de `queries.ts`, com delay simulado mínimo e dados determinísticos;
  marcação explícita `MOCK` no código e no README da feature. Flip único
  reescreve queries.ts para BFF real (padrão dos demais módulos) e remove
  mocks.
- **Rationale**: sem dependência nova (Constraint 1); a flag de ambiente
  permite validar os cenários da quickstart de ponta a ponta enquanto o
  microserviço Benefícios não existe.
- **Alternatives considered**: msw (MSW) — rejeitada: nova dependência de
  dev sem ganho para 8 endpoints; interceptar na `contract.ts` layer —
  rejeitado: conflita com a função exclusiva de parse defensivo (Princípio
  I — parsers não mentem sobre a origem dos dados).
