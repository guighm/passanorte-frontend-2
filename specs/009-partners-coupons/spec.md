# Feature Specification: Parceiros e Cupons — Domínio Benefícios v2 (SPE-09)

**Feature Branch**: `009-partners-coupons`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Gestão de parceiros e cupons do painel PassaNorte, cobrindo RF05 e RF10 da Matriz de Rastreabilidade v2.0 (docs/RELATORIO-alinhamento-matriz-v2.md e ../PassaNorte_Matriz_de_Rastreabilidade_MVP.md — acesso administrador, reforçando RBAC da SPE-01). Este é o domínio NOVO da v2.0: não existe código nem contrato OpenAPI para ele ainda — a spec deve definir o contrato esperado (microserviço Benefícios) a partir da Matriz e do padrão de contratos de specs/ (compare contra o Swagger real é task obrigatória, como na SPE-01 — Governança 5). (1) Parceiros (RF05): CRUD com nome, CNPJ validado com dígitos verificadores e único, contato opcional e flag ativo (desativação lógica); parceiro desativado não aparece como opção para NOVOS cupons (RN16), sem afetar cupons já cadastrados. (2) Cupons (RF10): CRUD com parceiro ativo obrigatório, título, descrição do benefício, condições de utilização (texto livre — validade de cupom é pós-MVP, P04), custo em guaranás ≥ 1 e limite disponível ≥ 1 (RN14/RN16/RN15); desativação (RN14) segue P03: códigos já gerados permanecem válidos, só novos resgates são bloqueados (confirmar pendência na clarify). Nenhum conceito de brinde físico, estoque ou ponto de retirada. Os códigos de resgate e o saldo de guaranás são geridos no backend (resgate atômico/idempotente, RNF08) — o painel apenas cadastra e reflete. Estrutura em src/features/<modulo> seguindo os padrões das SPE-01..05 (cliente HTTP compartilhado, DataTable, estados de carregamento/erro)."

> **Nota de escopo (constituição):** conforme Princípio I da
> `../../.specify/memory/constitution.md`, a seção "Contrato da API" abaixo é
> conteúdo obrigatório de spec. **Nenhum endpoint deste domínio existe no
> Swagger real ainda** — tudo aqui é **contrato esperado** (padrão
> constitucional, item Governança 5): o compare campo a campo contra o
> Swagger `/docs` do microserviço Benefícios é task obrigatória antes de
> encerrar a feature, divergências atualizam spec + contrato ANTES de
> reexecutar tasks. Reuso sancionado pelo Princípio IV: guardas de papel da
> SPE-01, `DataTable` e estados de UI de `src/shared/components`, cliente
> HTTP compartilhado. Requisitos citados com ID da **Matriz v2.0**
> (`../PassaNorte_Matriz_de_Rastreabilidade_MVP.md`); análise v1↔v2 em
> `../../docs/RELATORIO-alinhamento-matriz-v2.md`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Administrador cadastra um parceiro (Priority: P1)

O administrador acessa a área de parceiros e cadastra uma empresa parceira
informando nome, CNPJ e, opcionalmente, um contato. O sistema valida o CNPJ
(dígitos verificadores) e recusa duplicados. O parceiro passa a existir no
catálogo e fica disponível como vínculo para: novos cupons (US-2) e, no
retrofit da SPE-02, funcionários com perfil Fornecedor (RF04/RN18).

**Why this priority**: o parceiro é a base de todo o domínio Benefícios da
v2.0 (RF05) — sem ele não existe cadastro de cupom, vínculo de Fornecedor
nem validação de código (SPE-10).

**Independent Test**: criar um parceiro com CNPJ válido e vê-lo listado;
tentar o mesmo CNPJ e ser recusado; cadastrar um cupom e vê-lo como opção do
seletor.

**Acceptance Scenarios**:

1. **Given** administrador autenticado na área de parceiros, **When** submete
   nome + CNPJ com dígitos verificadores válidos, **Then** o parceiro é
   criado, aparece na listagem e fica marcado como ativo.
2. **Given** parceiro com CNPJ "12.345.678/0001-95" já cadastrado, **When** o
   administrador cadastra outro parceiro com o mesmo CNPJ, **Then** a
   operação é recusada com mensagem clara e nada é criado.
3. **Given** formulário de parceiro com CNPJ inválido (dígitos verificadores
   errados), **When** submete, **Then** a validação recusa o campo antes do
   envio com mensagem indicativa.
4. **Given** CNPJ válido e inédito, **When** submete sem contato, **Then** o
   parceiro é criado (contato é opcional).

---

### User Story 2 — Administrador cadastra um cupom de parceiro (Priority: P1)

O administrador acessa a área de cupons e cadastra um cupom vinculando-o a um
parceiro **ativo**, com título, descrição do benefício, condições de
utilização, custo em guaranás (mínimo 1) e limite disponível (mínimo 1). O
cupom fica ativo por padrão e disponível no catálogo do app do turista (RF36
— lado do app, fora deste repositório).

**Why this priority**: o cupom é o objeto do novo fluxo de resgate da v2.0 —
sem cadastro não há código de resgate (RF37) nem validação (RF11/SPE-10).

**Independent Test**: criar um cupom completo com custo ≥ 1 e limite ≥ 1 e
conferi-lo na listagem com parceiro, custo e status.

**Acceptance Scenarios**:

1. **Given** ao menos um parceiro ativo, **When** o administrador submete um
   cupom completo (parceiro, título, descrição, condições, custo ≥ 1, limite
   ≥ 1), **Then** o cupom é criado, aparece na listagem e fica ativo.
2. **Given** formulário de cupom, **When** submete com custo 0 ou negativo,
   **Then** a validação recusa o campo (custo ≥ 1 — RF10).
3. **Given** formulário de cupom, **When** submete com limite 0 ou vazio,
   **Then** a validação recusa o campo (limite ≥ 1 — RF10).
4. **Given** nenhum parceiro ativo cadastrado, **When** o administrador abre
   o formulário de cupom, **Then** o seletor de parceiro indica vazio com
   orientação cadastrar um parceiro primeiro (RN16).
5. **Given** cupom submetido sem qualquer dos campos obrigatórios, **When**
   submete, **Then** a validação recusa o campo específico e nada é criado.

---

### User Story 3 — Administrador edita e desativa cupons (Priority: P2)

O administrador edita os dados de um cupom existente e desativa cupons
(RN14). Cupom desativado deixa de ser novo resgate; o comportamento dos
códigos já gerados segue a pendência **P03** da Matriz (ver Clarifications).

**Why this priority**: operação de manutenção; o catálogo do app precisa
sinalizar indisponibilidade, mas o fluxo principal (criar) já entrega valor
sem isto.

**Independent Test**: desativar um cupom e vê-lo marcado como inativo na
listagem de imediato.

**Acceptance Scenarios**:

1. **Given** cupom ativo, **When** o administrador desativa, **Then** o
   status muda para inativo na listagem de imediato (RN14) e a ação exige
   confirmação (padrão das SPEs de gestão).
2. **Given** cupom inativo, **When** o administrador reativa ou edita seus
   dados, **Then** as alterações são aplicadas e refletidas na listagem.
3. **Given** cupom desativado que teve códigos gerados ainda não usados,
   **When** um código desses chega à validação (SPE-10), **Then** o
   comportamento é o decidido para P03: por proposta da Matriz, o código
   **continua válido** (só novos resgates são bloqueados).

---

### User Story 4 — Administrador edita e desativa parceiros (Priority: P2)

O administrador edita os dados de um parceiro e o desativa logicamente
(RF05). Parceiro desativado deixa de ser opção para **novos** cupons, mas os
cupons já vinculados a ele permanecem como estão.

**Why this priority**: manutenção do cadastro-base; dependente da US-1.

**Independent Test**: desativar um parceiro e vê-lo ausente do seletor do
formulário de novo cupom, permanecendo nos cupons já criados.

**Acceptance Scenarios**:

1. **Given** parceiro ativo com cupons cadastrados, **When** o
   administrador o desativa, **Then** o status muda na listagem e o parceiro
   some do seletor de **novos** cupons (RN16), sem afetar os cupons já
   existentes.
2. **Given** parceiro desativado, **When** o administrador o reativa,
   **Then** ele volta a ficar disponível no seletor.
3. **Given** parceiro desativado com funcionários Fornecedor vinculados (RF04
   — retrofit da SPE-02), **When** esses funcionários tentam validar códigos
   já emitidos daquele parceiro, **Then** os códigos continuam válidos (Q2
   ratificada em 02/12/2026).

---

### User Story 5 — Administrador consulta o catálogo de cupons (Priority: P3)

O administrador lista os cupons com parceiro, título, benefício, condições,
custo e situação (ativo/inativo) em tabela, com busca visual rápida; a
listagem reflete os valores atuais geridos pelo backend.

**Why this priority**: consulta; sem ela a gestão existe mas fica opaca.

**Independent Test**: listar cupons e conferir campos e status em linha.

**Acceptance Scenarios**:

1. **Given** cupons de múltiplos parceiros, **When** o administrador abre a
   listagem, **Then** cada linha exibe título, parceiro, custo, limite e
   situação atual em ordem definida pelo backend (sem reordenação no
   cliente — regra de contrato 2 do projeto).
2. **Given** operação de resgate ou baixa executada no app do turista,
   **When** o administrador recarrega a listagem, **Then** o limite
   disponível exibido reflete o saldo atual do backend (o painel lê e
   reflete, nunca calcula).

### Edge Cases

- **CNPJ ambíguo de formatação**: o campo aceita entrada com ou sem máscara
  ("12.345.678/0001-95" ou "12345678000195"); a validação dos dígitos
  verificadores ignora separadores.
- **Desativação de parceiro com vínculos**: parceiro desativado não perde
  cupons nem vínculos de Fornecedor (desativação lógica); a UI apenas impede
  novos vínculos.
- **Nenhum parceiro ativo**: formulário de cupom não permite salvar com
  seletor de parceiro nulo (RN16 — parceiro é obrigatório).
- **Duplicidade simultânea de CNPJ**: dois administradores cadastrando o
  mesmo CNPJ ao mesmo tempo — a unicidade é garantia do backend; a UI trata
  a recusa com mensagem clara e preserva o preenchimento do formulário.
- **Custo/limite em edição com resgates existentes**: editar custo e limite
  vale para resgates **futuros**; o painel envia apenas o diff e o backend é
  a autoridade (RN15 continua valendo para o próximo resgate).
- **Sessão expirada ou sem permissão**: 401 → reautenticação pelo fluxo da
  SPE-01; 403 → bloqueio explícito (a autorização final é sempre do
  backend — o papel Fornecedor não tem acesso a esta área, RF03).

## Requirements *(mandatory)*

### Functional Requirements

**Acesso**

- **FR-001**: A área de parceiros e cupons é restrita ao papel Administrador
  (RF03) — o Fornecedor NÃO vê nem acessa estas áreas (guarda de papel da
  SPE-01, revalidada server-side).
- **FR-002**: Toda escrita acionada pelo painel é executada pelo backend com
  registro de auditoria (RNF16) — o painel não guarda dados além dos
  refletidos na sessão.

**Parceiros (RF05)**

- **FR-003**: O administrador cadastra parceiro com nome (obrigatório),
  CNPJ (obrigatório, validado com dígitos verificadores, único) e contato
  (opcional, e-mail ou telefone em texto).
- **FR-004**: O CNPJ informado com ou sem separadores é normalizado e
  validado antes do envio; CNPJ inválido é recusado com mensagem específica.
- **FR-005**: O administrador edita nome e contato do parceiro; o CNPJ é
  identificador do vínculo (edição de CNPJ só se o contrato permitir, com
  unicidade revalidada — ver Contrato).
- **FR-006**: O administrador desativa e reativa parceiros (desativação
  lógica, nunca físico) com confirmação na UI.
- **FR-007**: Parceiro desativado deixa de aparecer no seletor de parceiros
  do cadastro de **novos** cupons; cupons já vinculados a ele permanecem
  inalterados (RN16).

**Cupons (RF10)**

- **FR-008**: O administrador cadastra cupom com parceiro ativo
  (obrigatório), título (obrigatório), descrição do benefício
  (obrigatória), condições de utilização (obrigatórias, texto livre),
  custo em guaranás (obrigatório, **≥ 1**, inteiro) e limite disponível
  (obrigatório, **≥ 1**, inteiro) — RN16.
- **FR-009**: O administrador edita cupom enviando somente os campos
  alterados (padrão de diff das SPEs); o backend revalida as restrições.
- **FR-010**: O administrador desativa e reativa cupons (RN14) com
  confirmação na UI; cupom desativado aparece na listagem com o status
  inativo (não é removido fisicamente).
- **FR-011**: Cupom desativado não pode ser resgatado no app (RF36) —
  garantia do backend; **códigos já gerados permanecem válidos** (P03
  ratificada em 02/12/2026 — Clarifications): a desativação bloqueia apenas
  novos resgates, sem invalidar nem estornar.
- **FR-012**: A listagem de cupons exibe, por linha: título, parceiro,
  benefício, condições, custo, limite e situação; nenhum conceito de brinde
  físico, estoque ou ponto de retirada existe nesta feature.

**Integridade e responsabilidades**

- **FR-013**: O painel NUNCA calcula saldo, baixa limite, gera nem valida
  código — resgate (RF37), código e débito em guaranás são operações do
  backend (RNF08: atômicas e idempotentes); o painel consulta e exibe.
- **FR-014**: Quaisquer respostas fora do contrato (campos faltando, tipos
  divergentes, enumeração desconhecida de status) produzem falha explícita
  de contrato visível ao operador — nenhum dado silenciosamente aceito
  (padrão `contract.ts` das SPEs).
- **FR-015**: Estados de carregamento, vazio e erro aparecem em todas as
  listagens e formulários, com feedback claro ao operador (padrão de UI
  `src/shared/components`).
- **FR-016**: Ações destrutivas (desativações) exigem confirmação do
  operador antes do envio.

### Contrato da API (contrato esperado — Governança 5)

Microserviço **Benefícios** da Matriz v2.0. Nenhum destes endpoints existe
no Swagger real; todos entram por `contracts/benefits-api.md` (gerado no
`plan`) e ficam sujeitos ao **compare obrigatório** contra o Swagger real
antes do encerramento:

| Operação | Método/rota esperada | Observações |
| --- | --- | --- |
| Listar parceiros | `GET /api/v1/partners` | filtro `includeInactive` analogamente a rotas/eventos |
| Criar parceiro | `POST /api/v1/partners` | unicidade de CNPJ recusada com conflito |
| Ler/editar parceiro | `GET/PATCH /api/v1/partners/{id}` | PATCH parcial (diff) |
| Ativar/desativar parceiro | `PATCH /api/v1/partners/{id}` (`active`) | ou constante de status, conforme convenção do backend |
| Listar cupons | `GET /api/v1/coupons` | sem paginação ou conforme convenção; inclui custo, limite restante e status |
| Criar cupom | `POST /api/v1/coupons` | todos os campos obrigatórios; parceiro ativo revalidado |
| Ler/editar cupom | `GET/PATCH /api/v1/coupons/{id}` | PATCH parcial (diff) |
| Ativar/desativar cupom | `PATCH /api/v1/coupons/{id}` (`active`) | RN14 |

**Campos esperados**: Parceiro `{ id, name, cnpj, contact?, active,
createdAt, updatedAt }`; Cupom `{ id, partnerId, title, description,
conditions, cost (≥1), remainingLimit (≥1), active, createdAt, updatedAt }`.
Nomenclatura/limite de caracteres a confirmar no compare (padrão: 1–200 /
1–2000 das SPEs anteriores).

### Key Entities *(include if feature involves data)*

- **Parceiro**: empresa com CNPJ único, nome, contato opcional e flag
  ativo. Base do vínculo com cupons (RF10) e com funcionários Fornecedor
  (RF04 — retrofit da SPE-02). Desativação lógica.
- **Cupom**: benefício ofertado por um parceiro — título, descrição,
  condições, custo em guaranás e limite disponível, com flag ativo
  (RN14). Cada cupom pode ser resgatado **uma vez por turista** (RN13 —
  backend); o código gerado no resgate é validado uma única vez (RN17 —
  SPE-10).
- **Guaraná (referência, fora do escopo desta spec)**: moeda do turista;
  custo do cupom é debitado do saldo no resgate (RN15 — backend).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: O administrador cadastra um parceiro completo em menos de 2
  minutos; um cupom completo em menos de 3 minutos.
- **SC-002**: 100% dos CNPJs inválidos (dígitos verificadores errados) são
  recusados na UI antes do envio; 100% dos CNPJs duplicados são recusados
  pelo backend com mensagem clara.
- **SC-003**: Um parceiro recém-desativado desaparece do seletor de novos
  cupons no próximo uso do formulário (sem cache obsoleto), permanecendo
  listado com status inativo.
- **SC-004**: Um cupom recém-desativado reflete status "inativo" na
  listagem de imediato após a confirmação.
- **SC-005**: Toda operação concluída com sucesso apresenta feedback
  explícito; toda recusa (4xx) apresenta mensagem específica do motivo
  (nunca mensagem genérica colapsando desfechos diferentes).
- **SC-006**: Nenhum conceito da v1 (brinde físico, estoque, ponto de
  retirada, código de rota) aparece em telas, códigos ou textos da feature.

## Assumptions

- **Fonte da verdade**: Matriz de Rastreabilidade v2.0
  (`../PassaNorte_Matriz_de_Rastreabilidade_MVP.md`), que substitui a v1.
- **P03 (ratificada em 02/12/2026 — Clarifications)**: cupom desativado não
  invalida códigos já gerados nem estorna guaranás — só bloqueia novos
  resgates; a mesma regra vale por analogia para parceiro desativado (Q2).
- **Validade do cupom (P04)**: fora do MVP; as condições são texto livre —
  nenhum campo de data limite é especificado.
- **Cost/limite são inteiros**: a Matriz cita "maior ou igual a 1" em
  contexto de contagem; assumes-se inteiro, conforme custo de cupom e
  guaranás (valores fracionários não fazem sentido para crédito por
  visita/conclusão de rota — confirmar na clarify se divergir).
- **Edição de CNPJ**: por padrão considera-se o CNPJ imutável após a
  criação (identificador de vínculo com app/SW do backend); se o contrato
  real permitir, a UI habilita o campo.
- **O domínio é novo no backend**: a API FastAPI ainda precisa expor o
  microserviço Benefícios; a UI é construída com **contrato esperado +
  mocks temporários** (padrão constitucional da SPE-01), com compare contra
  o Swagger real como task obrigatória e gate de encerramento.
- **RBAC**: o papel "Fornecedor" (nomenclatura v2.0 do antigo "funcionário")
  não acessa esta área; a renomeação de papéis é retrofit da SPE-01/02, não
  desta spec.

## Clarifications

### Session 2026-12-02 — RATICADA (respostas do time/owner)

- **Q1 (P03 — destino dos códigos já gerados ao desativar cupom):** → **A
  (proposta da Matriz, ratificada em 02/12/2026):** códigos já gerados
  continuam válidos; a desativação bloqueia apenas **novos resgates**. Sem
  invalidação nem estorno de guaranás.
- **Q2 (analogia de P03 — parceiro desativado):** → **A, ratificada em
  02/12/2026:** por analogia com P03, códigos de cupons do parceiro
  desativado que ainda não foram usados **continuam válidos** para o
  Fornecedor (RN18); a desativação impede apenas novos cupons e novos
  vínculos de funcionário.

> **Consequência para o backend (contrato esperado/compare):** as guardas do
> backend tratam cupom ou parceiro desativado como **barreira de criação**
> (novo resgate/novo cadastro), não de consumo — a validação de códigos em
> aberto (SPE-10/RF11) exige que o código exista e não esteja usado; o
> status de cupom/parceiro NÃO recusa a validação de código já emitido. Se
> o Swagger real divergir, o compare atualiza spec + contrato antes de
> reexecutar tasks (Governança 5).
