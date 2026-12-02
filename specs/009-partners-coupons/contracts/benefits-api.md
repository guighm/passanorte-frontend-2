# Contrato: Benefits API (SPE-09) — CONTRATO ESPERADO (Governança 5)

> ⚠️ **Status: CONTRATO ESPERADO — nada aqui existe no Swagger real ainda**
> (grep no OpenAPI vigente confirma zero rotas deste domínio). Escrito em
> 2026-12-02 a partir da Matriz v2.0 (RF05, RF10, RN14–RN16, P03 ratificada)
> e das **convenções já confirmadas** do backend real (SPE-01..06): camelCase,
> `HTTPBearer`, `ApiError { errorCode, message, details }`, 422 via
> `HTTPValidationError`, `{ items, total }` onde aplicável, PATCH parcial
> "all fields optional", guardas de papel com **403**
> (`AuthorizationDeniedError`), renovação 401 única com replay.
>
> **Compare campo a campo contra o Swagger real `/docs` é task OBRIGATÓRIA e
> gate de encerramento** (Governança 5 da constituição): divergências
> atualizam este arquivo + spec ANTES das tasks serem reexecutadas. Enquanto
> não houver compare, a UI roda com **mocks temporários marcados** (research
> D2/D9).

**Autenticação**: HTTPBearer em todas as rotas (anexado apenas server-side —
`apiFetch`/`apiJson` ou túnel BFF, Constraint 5). Sessão de Fornecedor
(antigo `employee`) nestas rotas de administração ⇒ **403** (Princípio II —
o papel não tem acesso a gestão, RF03). Sessão expirada ⇒ 401 ⇒ renovação
única com replay.

**Tag prevista**: `Benefícios` (microserviço Benefícios da Matriz). Base
`/api/v1`.

---

## Parceiros (RF05)

### GET `/api/v1/partners` — listagem completa

- Request: query `includeInactive` (boolean, padrão `false`)
  **pendente de compare** — se o backend não aceitar query, o filtro
  `active=true` vira convenção de query param da feature.
- **200** → `PartnerListResponse`:
  ```json
  { "items": [PartnerView], "total": 0 }
  ```
- `PartnerView` (também corpo de GET/PATCH individual):
  ```json
  { "id": 1, "name": "…", "cnpj": "12345678000195", "contact": "…",
    "status": "active", "createdAt": "…", "updatedAt": "…" }
  ```
  `cnpj` em **14 dígitos** sem separadores; `contact` pode ser `null`.

### POST `/api/v1/partners` — criar parceiro

- Request (obrigatório, `additionalProperties: false`):
  ```json
  { "name": "1–200 chars", "cnpj": "14 dígitos (DV validado)",
    "contact": "…?" }
  ```
- **201** → `PartnerView`. Novo parceiro nasce `active` (sem body de status).
- 422: corpo inválido (`HTTPValidationError`); 422/400: CNPJ com DV inválido
  (a guarda do backend independe do cliente).
- **409**: CNPJ já registrado → `ApiError` (`errorCode` exato **pendente de
  probe**) — unicidade é do backend (Princípio II); a UI preserva o
  formulário e exibe a mensagem.

### GET/PATCH `/api/v1/partners/{partner_id}` — detalhe / editar · ativar · desativar

- Path: `partner_id` (integer). **200** GET → `PartnerView`; **404** →
  `ApiError` (`errorCode` pendente de probe).
- PATCH (corpo **parcial**, todos os campos opcionais, envia somente diff —
  padrão confirmado dos contratos reais):
  ```json
  { "name": "…?", "contact": "…? | null", "status": "active|inactive?" }
  ```
  `contact` aceita `null` para **limpar** o campo (ausente = inalterado —
  precedente `toleranceRadiusM: number|null` do PATCH de spots, SPE-03).
  `cnpj` **não** é campo do PATCH (imutável pós-criação — spec, Assumptions;
  confirmar no compare).
- **200** → `PartnerView` atualizado. Reativação e desativação são
  transições válidas (research D6 — diferente dos employees do v1).
- Desativação lógica: nunca remove registro; cupons e vínculos de
  funcionário não são afetados (RN16; P03/Q2 ratificadas).

---

## Cupons (RF10)

### GET `/api/v1/coupons` — listagem completa

- Request: sem paginação (research D7, convenção de rotas/eventos);
  query `includeInactive` pendente de compare.
- **200** → `CouponListResponse`:
  ```json
  { "items": [CouponView] }
  ```
- `CouponView`:
  ```json
  { "id": 1, "partnerId": 2, "title": "…", "description": "…",
    "conditions": "…", "cost": 5, "totalQuantity": 100,
    "availableQuantity": 87, "status": "active",
    "createdAt": "…", "updatedAt": "…" }
  ```
  Sem `partnerName` embutido — resolução via cache de parceiros no cliente
  (research D4; confirmar no compare se o backend prefere embutir).

### POST `/api/v1/coupons` — criar cupom

- Request (obrigatório, `additionalProperties: false`):
  ```json
  { "partnerId": 1, "title": "1–200", "description": "1–2000",
    "conditions": "1–2000", "cost": 1, "totalQuantity": 1 }
  ```
  `cost` e `totalQuantity`: **inteiros ≥ 1** (RN15/RN16 — research D5).
- **201** → `CouponView` (`availableQuantity = totalQuantity` na criação;
  status nasce `active`).
- 404/409: `partnerId` inexistente ou parceiro **inativo** → `ApiError`
  (RN16 — parceiro ativo é obrigatório na criação; `errorCode` pendente de
  probe).

### GET/PATCH `/api/v1/coupons/{coupon_id}` — detalhe / editar · ativar · desativar

- PATCH (corpo **parcial**, todos os campos opcionais — nunca corpo vazio):
  ```json
  { "title": "…?", "description": "…?", "conditions": "…?",
    "cost": "…?", "availableQuantity": "…?", "status": "active|inactive?" }
  ```
- `availableQuantity` no PATCH segue a guarda JÁ CONFIRMADA do v1
  (`PrizeStockUpdateBody` da SPE-05): inteiro ≥ 1 e **≥ resgates
  comprometidos**; violação ⇒ **422** (erro de guarda — research D5).
  `partnerId` NÃO é campo do PATCH (imutável — data-model).
  `cost` editável vale para **resgates futuros** (RN15 no próximo resgate —
  edge case da spec).
- **200** → `CouponView` atualizado.
- Desativação (RN14 + P03 ratificada): bloqueia **novos resgates** no app;
  códigos já gerados permanecem válidos na validação (SPE-10). O backend
  NÃO invalida codes nem estorna guaranás na desativação.

---

## Erros (formato unificado do backend real)

- `ApiError { "errorCode": "<string>", "message": "<string>", "details": [] }`
  em 4xx de negócio; **422** de validação de corpo usa
  `HTTPValidationError` padrão do FastAPI.
- Códigos de `errorCode` de negócio existentes confirmados na SPE-01..03;
  os deste contrato são **pendentes de probe** no compare
  (unicidade de CNPJ, parceiro inativo na criação, guarda de
  `availableQuantity`, id inexistente).
- 401 (expiração) → renovação única com replay na fundação (Constraint 5);
  403 (papel sem permissão) → estado de erro explícito da ação.

## Responsabilidade do backend (Princípio II — FORA do painel)

- Unicidade de CNPJ; guarda ≥ comprometida de `availableQuantity`;
  resgate atômico/idempotente (RN15, RNF08); geração e validação única de
  código (RN17; RF11/SPE-10); débito de guaranás; auditoria (RNF16).
- O painel lê e reflete — nunca calcula saldo, baixa quantidade, gera,
  valida ou invalida código.
