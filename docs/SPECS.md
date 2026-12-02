# SPECS — PassaNorte (Painel Administrativo)

> Especificações de features para construção com **Spec Kit**.
>
> **Fonte dos requisitos: [`../PassaNorte_Matriz_de_Rastreabilidade_MVP.md`](../../PassaNorte_Matriz_de_Rastreabilidade_MVP.md) (v2.0, 17/11/2026).**
> [`docs/SYSTEM_REQUIREMENTS.md`](./SYSTEM_REQUIREMENTS.md) é a transcrição da versão **antiga** (v1, planilha SPD) e está **supersedida** — as IDs citadas nas specs devem ser as da Matriz v2.0.

## 1. Contexto e Escopo

- **Este repositório é o Painel Administrativo em React** (RNF03 v2.0): aplicação **Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 4**, com estrutura feature-based em `src/features/<modulo>` e `src/shared`.
- **Backend fora deste repositório:** API RESTful Python/FastAPI + Pydantic (RNF02), consumida via contrato OpenAPI/Swagger (`/docs`).
- **Aplicação Passaporte (turista) fora de escopo** deste repositório: é o app mobile em Kotlin/Jetpack Compose (RNF04). Requisitos turista (RF16–RF22, RF25, RF35–RF43) **não** geram specs aqui — mas o dashboard consome os dados que eles produzem (visitações, acessos, perfis).

> **⚠️ Mudança de versão dos requisitos (02/12/2026).** As SPE-01..08 abaixo foram especificadas e implementadas sobre a v1 (brindes físicos, `username`, funcionário com papel fixo). A Matriz v2.0 revogou o modelo de recompensas (guaranás + cupons de parceiros, sem brindes físicos). A análise completa está em [`docs/RELATORIO-alinhamento-matriz-v2.md`](./RELATORIO-alinhamento-matriz-v2.md). Consequências:
> - SPE-01..08 **existem e funcionam** no modelo v1; as que citar “(retrofit)” precisam de converge contra a Matriz v2.0.
> - SPE-09 e SPE-10 são **novas** e cobrem o domínio Benefícios, que não existe em nenhum dos lados ainda.
> - O domínio novo depende do backend expor os microsserviços Benefícios/Identidade da Matriz (RF05, RF10, RF11) via Swagger.

### Requisitos atribuídos a este repositório (IDs da Matriz v2.0)

| RF | Requisito | Spec | Situação |
| --- | --- | --- | --- |
| RF02 | Login no painel | SPE-01 | ✅ Implementado — retrofit leve: trocar `username` por **e-mail** |
| RF03 | RBAC (Administrador total, Fornecedor só validação) | SPE-01 | ✅ Implementado — retrofit: renomear papel “funcionário” → **Fornecedor** |
| RF04 | Gestão de funcionários (perfil escolhido + vínculo com parceiro) | SPE-02 | ✅ v1; **retrofit** (e-mail, senha, perfil, parceiro) |
| RF05 | Gestão de parceiros | **SPE-09** | ❌ Novo |
| RF06 | Gestão de pontos turísticos | SPE-03 | ✅ v1 — **retrofit** (endereço, imagem, duração, remoção lógica) |
| RF07 | Cronograma e status de funcionamento | SPE-03 | ✅ Implementado — retrofit leve (suporte a 24h, se contrato expuser) |
| RF08 | Gestão de eventos | SPE-04 | ✅ v1; **retrofit** (título, início com hora, fim opcional) |
| RF09 | Gestão de rotas (guaranás, sem brindes físicos) | SPE-05 | ✅ v1; **retrofit grande** |
| RF10 | Gestão de cupons | **SPE-09** | ❌ Novo |
| RF11 | Validação de código de resgate de cupom | **SPE-10** | ❌ Reescrita do fluxo da SPE-06 |
| RF12 | Indicadores gerais (5 métricas, incl. guaranás) | SPE-07 | ✅ parcial; **retrofit** (depende do domínio de guaranás) |
| RF13 | Ranking de pontos mais visitados | SPE-07 | ✅ Implementado |
| RF14 | Mapa de calor de visitas (OSM/Leaflet) | SPE-07 | ✅ Implementado |
| RF15 | Distribuição por país e interesses | SPE-07 | ✅ Implementado |

**Fora de escopo (não geram spec aqui):** RF01 (script de credenciais — roda no backend), RF16–RF22, RF25, RF35–RF43 (app do turista / chatbot), RNF01/RNF02/RNF04 (microsserviços, API FastAPI, app Kotlin). RNF16 (auditoria) é gravado pelo backend — o painel não tem tela de auditoria no MVP.

---

## 2. Como usar com Spec Kit

Para **cada spec da lista**, na ordem de implementação da Seção 3, executar o ciclo completo do Spec Kit — o comando `/speckit.specify` abaixo é o prompt de entrada; os demais comandos usam a feature atual do spec-kit:

```
/speckit.specify <prompt da spec>   # cria specs/<feature>/spec.md
/speckit.clarify                    # opcional e recomendado: encoda ambiguidades pendentes na spec
/speckit.checklist                  # opcional: checklist customizado antes de planejar
/speckit.plan <stack/detalhes>      # gera plan.md (design e artefatos)
/speckit.tasks                      # gera tasks.md ordenado por dependências
/speckit.analyze                    # checagem de consistência spec ↔ plan ↔ tasks
/speckit.implement                  # executa as tasks
/speckit.converge                   # opcional: reconcile codebase vs specs e adiciona tasks faltantes
```

**Convenções que valem para todas as specs** (repetir sempre que forem citadas): a API FastAPI é o contrato em Swagger/OpenAPI; nenhum dado sensível é armazenado no frontend além do JWT de sessão; ações administrativas devem refletir estados de carregamento/erro de API com feedback claro ao operador.

**Follow-up de contrato do backend (SPE-01, registrado em 2026-10-30):** o Swagger real da API FastAPI ainda não está acessível neste repositório; a SPE-01 opera com o *contrato esperado* de `specs/001-panel-foundation-auth/contracts/auth-api.md` como **baseline** e mocks temporários. Quando o backend subir, o **compare campo a campo desse contrato contra o Swagger `/docs` é task obrigatória** — divergências atualizam spec + contrato **antes** de `/speckit-implement` reexecutar as tasks afetadas, e a SPE-01 não pode ser declarada encerrada sem esse compare.

---

## 3. Ordem de implementação

### 3.1 — SPE-01..08: construídas sobre a v1 (status: implementadas / pendentes de retrofit)

| Ordem | Spec | Nome | Complexidade | Depende de |
| --- | --- | --- | --- | --- |
| 1 | SPE-01 | Fundações e Autenticação do Painel | Média | — |
| 2 | SPE-02 | Gerenciamento de Funcionários | Baixa | SPE-01 |
| 3 | SPE-03 | Gerenciamento de Pontos Turísticos | Média | SPE-01 |
| 4 | SPE-04 | Gerenciamento de Eventos | Baixa | SPE-03 |
| 5 | SPE-05 | Rotas Turísticas e Estoque de Brindes | Média | SPE-03 |
| 6 | SPE-06 | Concessão de Brindes (Funcionário) | Média | SPE-01, SPE-05 |
| 7 | SPE-07 | Dashboard e Insights | Alta | SPE-03 (dados de visita via API) |
| 8 | SPE-08 | Tipografia do Projeto | Baixa | SPE-01 (pode rodar em paralelo a SPE-02/03) |

### 3.2 — Trabalho a partir da Matriz v2.0 (ordem a executar)

| Ordem | Esforço | Requisitos v2 | Depende de | Observação |
| --- | --- | --- | --- | --- |
| 1 | **SPE-09** — Parceiros e Cupons (domínio novo) | RF05, RF10 | Backend expor Swagger do domínio Benefícios | Destrava SPE-02 (vínculo) e SPE-10 (validação) e parte de RF12 |
| 2 | **SPE-10** — Validação de código de resgate (reescrita da SPE-06) | RF11 | SPE-09 + contrato do microserviço Benefícios | Reaproveita scaffolding de QR/desfechos da SPE-06 |
| 3 | **Retrofits** das SPE-01/02/04/05 — via `converge` de cada spec contra a Matriz v2.0 | RF02, RF04, RF08, RF09 | Acordar mudanças de contrato com o backend (listadas de uma vez; ver Relatório) | Listar **todas** as mudanças de contrato num único pedido ao backend: e-mail/senha/perfil/parceiro (RF04), título + início com hora + fim (RF08), recompensa guaranás + categorias + mín. 2 pontos + sem brinde (RF09) |
| 4 | **Retrofit da SPE-03** (Ponto: endereço, imagem, duração, remoção lógica) e da **SPE-07** (RF12 completo) | RF06, RF12 | Retrofits da ordem 3 (RF12 completa com guaranás) | Dashboard é o primeiro da lista de corte da própria Matriz — não adiantar |
| 5 | SPE-06 v1 (concessão de brinde) | — | SPE-10 | **Descontinuada**: é substituída pela SPE-10; manter o scaffolding, descartar conceitos (estoque, ponto de retirada, brinde físico) |

> Retrofits da ordem 3–4 devem ser executados via `/speckit.converge` sobre as SPEs existentes (a Matriz v2.0 e o Relatório de alinhamento servem de entrada) — não como specs novas.

---

## 4. Especificações

> **Nota de versão (02/12/2026):** as entradas SPE-01..08 abaixo foram escritas sobre os requisitos v1 (`SYSTEM_REQUIREMENTS.md`) e citam IDs/objetos da v1 (brindes físicos, RF11–RF21 antigos…). Os IDs corretos da v2.0 de cada SPE estão na tabela da Seção 1. SPE-06 está **descontinuada** (substituída pela SPE-10); suas SPEs citadas nas retrofits serão atualizadas via `converge`.

### SPE-01 — Fundações e Autenticação do Painel

**Requisitos:** RF02, RF03 · **Cross (RNF):** RNF09 (JWT com expiração/renovação); RNF10 (hash de senhas) e a autorização final são do backend
**Módulos:** Autenticação · Fundação da aplicação

**Objetivo:** infraestrutura transversal do painel + autenticação: tela de login, sessão JWT, guardas de rota por papel e `layout shell` reutilizado por todas as features seguintes.

**Inclui:**
- Tela de login (RF02) autenticando contra `/auth/login` (contrato OpenAPI), persistindo token e dados do usuário de forma segura (expiração e refresh conforme RNF09).
- RBAC no frontend (RF03): rotas admin (`admin/*`) bloqueadas para funcionário; `/beneficios` (concessão) acessível a funcionário; redirecionamento pós-login por papel. A decisão final de autorização é sempre do backend — o frontend apenas previne navegação.
- Layout shell: navegação lateral/topbar com itens condicionais ao papel, estado de sessão, logout.
- Features subsequentes seguem a estrutura feature-based existente (`src/features/<modulo>`, `src/shared/components`) — a fundação formaliza isso.

**Prompt:**

```text
/speckit.specify Fundações e autenticação do painel administrativo PassaNorte. Aplicação React 19 / Next.js 16 (App Router) + TypeScript + Tailwind CSS 4, com estrutura feature-based em src/features/<modulo> e componentes em src/shared/components (Button e DataTable já existem como referência de padrão). Deve cobrir os requisitos RF02 e RF03 de docs/SYSTEM_REQUIREMENTS.md: (1) tela de login para administradores e funcionários, autenticando contra a API FastAPI conforme o contrato OpenAPI (RNF03), com gerenciamento de sessão JWT incluindo expiração, refresh e logout (RNF09); o frontend não cria nem valida credenciais (RF01 é um script de backend, fora de escopo). (2) Controle de acesso RBAC no frontend: administrador tem acesso completo ao painel; funcionário acessa apenas a área de concessão de benefícios — guardas de rota por papel, navegação condicional no layout e redirecionamento pós-login por papel, deixando claro que a autorização final é responsabilidade do backend. (3) Fundações: shell de layout (barra de navegação, cabeçalho com estado da sessão, logout), cliente HTTP compartilhado com tratamento de 401/refresh e página inicial com placeholders para as seções do painel. O backend não está neste repositório; a spec deve definir o contrato esperado dos endpoints de autenticação a partir do Swagger da API.
```

---

### SPE-02 — Gerenciamento de Funcionários

**Requisitos:** RF04, RF05 · **Módulo:** Controle de Funcionários

**Objetivo:** CRUD administrativo de funcionários com geração de credenciais de acesso restrito.

**Inclui:**
- Cadastro de funcionário pelo administrador (RF04), com credenciais de acesso restrito geradas pelo backend (funcionário não pode criar pontos turísticos nem ver o dashboard — alinhamento com RF03).
- Edição de dados e revogação de acesso (RF05) — desativar/remover credencial.
- Uso de `DataTable` de `src/shared/components` para a listagem.

**Prompt:**

```text
/speckit.specify Gerenciamento de funcionários do painel PassaNorte, cobrindo RF04 e RF05 de docs/SYSTEM_REQUIREMENTS.md. Somente o administrador acessa esta área (RBAC já implementado pela SPE-01, deve ser reforçado aqui). Listagem em tabela (reusar o componente DataTable de src/shared/components), formulário de cadastro com geração de credenciais de acesso restrito pelo backend (credenciais exibidas uma única vez na UI, após criação), edição dos dados cadastrais e revogação de acesso (desativação da credencial). Deixar explícito na spec: o funcionário criado deve receber papel restrito sem acesso a cadastro de pontos turísticos e ao dashboard (RF03). Consumir os endpoints de funcionários conforme o contrato OpenAPI da API FastAPI, com estados de carregamento, erro e confirmações para ações destrutivas.
```

---

### SPE-03 — Gerenciamento de Pontos Turísticos

**Requisitos:** RF11–RF15 · **Módulo:** Gerenciamento de Pontos Turísticos

**Objetivo:** CRUD de pontos turísticos com categorias, cronograma de funcionamento, status e integração com Google Maps.

**Inclui:**
- Cadastro (RF11): nome, descrição, latitude/longitude e categoria; **seletor de localização em mapa** (Google Maps ou OSM — RNF18) com coordenadas e preview.
- Edição/remoção (RF12).
- Categorização (RF13): associação a uma ou mais categorias pré-definidas (lazer, cultura, gastronomia, natureza, arte, cinema, …).
- Cronograma de funcionamento (RF14): grade de dias da semana com horários de abertura/fechamento.
- Status (RF15): aberto ao público / temporariamente fechado / fechado permanentemente, visível na listagem e editável.

**Prompt:**

```text
/speckit.specify Gerenciamento de pontos turísticos do painel PassaNorte, cobrindo RF11, RF12, RF13, RF14 e RF15 de docs/SYSTEM_REQUIREMENTS.md (acesso administrador, reforçando RBAC da SPE-01). Cadastro com nome, descrição, categoria(s) múltiplas de uma lista pré-definida (lazer, cultura, gastronomia, natureza, arte, cinema etc.), coordenadas latitude/longitude selecionáveis em mapa integrado ao Google Maps ou OpenStreetMap (RNF18), cronograma de funcionamento por dia da semana com horários de abertura/fechamento e status (aberto ao público, temporariamente fechado, fechado permanentemente). Edição e remoção com validações e confirmação (RF12). Listagem com filtros por categoria e status. Consumir os endpoints de pontos turísticos conforme o contrato OpenAPI da API FastAPI. Estrutura em src/features/<modulo> seguindo os padrões da SPE-01 (cliente HTTP compartilhado, DataTable para listagem).
```

---

### SPE-04 — Gerenciamento de Eventos

**Requisitos:** RF16, RF17 · **Módulo:** Gerenciamento de Eventos

**Objetivo:** CRUD de eventos vinculados a pontos turísticos.

**Inclui:**
- Cadastro (RF16): evento associado a um ponto turístico, com data de ocorrência, descrição e preço do ingresso.
- Edição/remoção (RF17) e listagem de eventos por ponto turístico.
- Considerações: dados usados pelo app do turista e pelo chatbot (RF26, RF38) — a qualidade do cadastro influencia o backend.

**Prompt:**

```text
/speckit.specify Gerenciamento de eventos do painel PassaNorte, cobrindo RF16 e RF17 de docs/SYSTEM_REQUIREMENTS.md (acesso administrador). Cadastro de evento sempre associado a um ponto turístico existente (seletor alimentado pela feature de pontos, SPE-03), com data de ocorrência, descrição e preço do ingresso. Edição e remoção com confirmação (RF17). Listagem de eventos, opcionalmente filtrada por ponto turístico. Consumir os endpoints de eventos conforme o contrato OpenAPI da API FastAPI, seguindo os padrões de UI e estrutura estabelecidos nas SPE-01 e SPE-03.
```

---

### SPE-05 — Rotas Turísticas e Estoque de Brindes

**Requisitos:** RF18–RF20 · **Módulo:** Gamificação e Benefícios

**Objetivo:** administração de rotas (gamificação) e controle de estoque dos brindes vinculados.

**Inclui:**
- Cadastro (RF18): rota composta por lista ordenada de pontos turísticos + brinde associado à conclusão.
- Edição/remoção (RF19), incluindo reordenação dos pontos da rota.
- Estoque (RF20): cadastro e controle da quantidade disponível de cada brinde, com baixa automática no estoque efetuada pelo backend quando o funcionário concede o brinde (RF21 — a UI reflete o saldo).

**Prompt:**

```text
/speckit.specify Rotas turísticas e controle de estoque de brindes do painel PassaNorte, cobrindo RF18, RF19 e RF20 de docs/SYSTEM_REQUIREMENTS.md (acesso administrador). Cadastro de rota com lista ordenada de pontos turísticos (selecionados da funcionalidade de pontos, SPE-03 — permitir reordenar) e brinde associado à conclusão da rota (RF18). Edição e remoção de rotas (RF19). Cadastro de brindes e controle da quantidade disponível em estoque de cada brinde vinculado a uma rota (RF20), com indicação clara de saldo na UI; esclarecer na spec que a baixa em estoque é efetuada pelo backend quando o funcionário concede o brinde (RF21), o frontend apenas reflete o saldo. Consumir os endpoints de rotas e brindes conforme o contrato OpenAPI da API FastAPI.
```

---

### SPE-06 — Concessão de Brindes (Funcionário) *(descontinuada — substituída pela SPE-10; ver nota de versão da Seção 4)*

> ⚠️ **Descontinuada pela Matriz v2.0 (02/12/2026):** o modelo de brindes físicos com estoque e ponto de retirada foi revogado. O fluxo desta SPE foi implementado e funciona no modelo v1; o scaffolding (scanner QR, desfechos tipados) será reaproveitado pela SPE-10. Entende-se os requisitos originais abaixo apenas por histórico.

**Requisitos:** RF21 · **Módulo:** Gamificação e Benefícios (área do funcionário)

**Objetivo:** interface do funcionário para validar e conceder brindes a partir do código único gerado pelo turista (RF36, no app), com baixa automática no estoque.

**Inclui:**
- Escaneamento/leitura do código único (RF21): leitura via câmera (scanner de QR/código) **e** entrada manual como fallback — o formato do código vem do contrato da API.
- Validação: API retorna rota concluída, brinde correspondente e disponibilidade em estoque; conferência na tela antes de confirmar.
- Confirmação da concessão (backend faz baixa no estoque e invalida o código); feedback de sucesso, código já utilizado/inválido ou sem estoque.
- **Reforço de RBAC:** esta é a única área acessível ao funcionário (RF03).

**Prompt:**

```text
/speckit.specify Fluxo de concessão de brindes para funcionários do painel PassaNorte, cobrindo RF21 de docs/SYSTEM_REQUIREMENTS.md. Deve ser a área de acesso exclusivo do funcionário (RBAC da SPE-01 — o funcionário não vê dashboard nem gestão de pontos/eventos/rotas). Funcionalidade: leitura do código único de resgate gerado pelo turista ao concluir uma rota (RF36, no app do turista) — suporte a leitura por câmera (scanner de QR code/barra) e entrada manual do código como alternativa. Ao ler o código, a API valida e retorna rota concluída, brinde correspondente e disponibilidade em estoque; a UI apresenta esses dados para conferência antes da confirmação do funcionário. Após confirmar, o backend concede o brinde, aplica a baixa automática no estoque e invalida o código — tratar na UI os desfechos: sucesso, código inválido/já utilizado, rota não concluída e brinde sem estoque. Definir o contrato esperado dos endpoints de validação/concessão a partir do Swagger da API FastAPI.
```

---

### SPE-07 — Dashboard e Insights

**Requisitos:** RF06–RF10 · **Módulo:** Dashboard e Insights

**Objetivo:** visões analíticas para o administrador sobre dados de uso coletados pelo backend.

**Inclui:**
- **Mapa de calor** (RF06): concentração de visitas por região/ponto turístico sobre o mapa da cidade.
- **Contador de acessos** (RF07): total de acessos ao app Passaporte em períodos configuráveis (seletor de período).
- **Ranking de pontos** (RF08): mais visitados, segmentado por dia/mês/ano.
- **Distribuição por país de origem** (RF09) e **por interesses** (RF10): gráficos de proporção.
- Características técnicas: gráficos client-side com componentes de gráficos adequados a React (ex.: Recharts) e o mapa de calor sobre a mesma base de mapas de SPE-03 (Google Maps ou OSM). Períodos configuráveis via query params e estados de carregamento/vazio/erro em todos os cards.

**Prompt:**

```text
/speckit.specify Dashboard e insights do painel administrativo PassaNorte, cobrindo RF06, RF07, RF08, RF09 e RF10 de docs/SYSTEM_REQUIREMENTS.md (acesso exclusivo do administrador). Seções: (1) mapa de calor da cidade de Manaus com intensidade de visitas por região/ponto turístico, reusando a base de mapas (Google Maps ou OSM) estabelecida na SPE-03; (2) contador total de acessos ao aplicativo Passaporte (app do turista, dados vindos do backend) com períodos configuráveis pelo usuário; (3) ranking de pontos turísticos mais visitados com segmentação por dia, mês e ano; (4) distribuição proporcional de visitantes por país de origem; (5) distribuição proporcional por interesses cadastrados no perfil dos turistas. Implementar em React 19 com biblioteca de gráficos adequada, seletor global de período quando aplicável, e estados de carregamento, vazio e erro em cada card. Consumir os endpoints analíticos conforme o contrato OpenAPI da API FastAPI (aggregations/dashboard). Deixar registrado na spec que os dados brutos (visitações, acessos, perfis) são coletados pelo backend a partir do uso do app do turista.
```

---

### SPE-08 — Tipografia do Projeto

**Requisitos:** nenhum RF do panel (fundação de UI) · **Cross (RNF):** RNF19 (acessibilidade mínima, Constraint 5 da constituição) · **Módulo:** Fundação de UI (`src/shared`, `globals.css`)

**Objetivo:** definir e unificar a tipografia do painel em uma única fonte de verdade (tokens), eliminando tamanhos/pesos ad hoc espalhados pelos componentes — aplicada às telas já existentes (login, shell do painel, placeholders) e consumida por SPE-02..07.

**Inclui:**
- Escolha da família tipográfica (uma única decisão em plan/research): via `next/font` — fonte gratuita/open source (RNF15) ou stack de sistema, com fallback declarado; **nada de import de fonte via CDN** (Princípio III).
- Escala tipográfica canônica em tokens Tailwind 4 (`@theme`): variantes para display/h1–h6, corpo, legenda e código, com tamanho, altura de linha, peso, tracking e correção de cor por token.
- Conversão dos componentes existentes (`Button`, `PanelHeader`, `PanelSidebar`, `LoginForm`, páginas de placeholder e estados `LoadingState`/`EmptyState`/`ErrorState`) para consumir os tokens — nenhum `text-*`/`font-*` ad hoc fora de `src/shared`.
- Regras de uso documentadas (qual variante em qual contexto: títulos de página, rótulos de navegação, texto de formulário, feedback de estado) e números tabulares onde fizer sentido (tabelas/contadores para SPE-07).
- Acessibilidade dentro do alcance: legibilidade mínima (tamanhos de corpo não inferiores ao padrão acessível), hierarquia legível por teclado e leitores de tela (SR-only já usado como padrão).

**Prompt:**

```text
/speckit.specify Tipografia do projeto do painel administrativo PassaNorte (fundação de UI, paralela a SPE-02/03, dependente da SPE-01). Definir a família tipográfica do painel em uma única decisão documentada: via next/font (fonte gratuita/open source conforme RNF15, ou stack de sistema com fallback declarado) — nenhum import de fonte por CDN (Princípio III da constituição). Estabelecer a escala tipográfica canônica como tokens no @theme do Tailwind 4 (display, h1–h6, corpo, legenda e código, com tamanho, altura de linha, peso, tracking e cor associados), refatorando os componentes e telas existentes (Button, states, PanelHeader, PanelSidebar, LoginForm, shell e placeholders) para consumir somente esses tokens — sem tamanhos ad hoc fora de src/shared. Registrar as regras de uso por contexto (títulos, navegação, formulários, feedback) e os requisitos de acessibilidade (legibilidade mínimo, hierarquia para leitores de tela); especificar números tabulares para contadores/tabelas usados pelo dashboard (SPE-07). A spec é agnóstica de tecnologia para a escolha de fonte, mas fixa os tokens como contrato de UI para as features seguintes.
```

### SPE-09 — Parceiros e Cupons (domínio Benefícios v2)

**Requisitos:** RF05, RF10 · **Cross (RNF):** RNF08 (resgate atômico/idempotente — backend) · **Módulo:** Cupons e Parceiros

**Objetivo:** CRUD administrativo do domínio novo da v2: empresas parceiras (base do vínculo com fornecedores, RF04) e cupons trocáveis por guaranás (custo, limite, condições).

**Inclui:**
- **Parceiros (RF05):** cadastro, edição e desativação lógica — nome, CNPJ (dígitos verificadores validados, único), contato (opcional), ativo. Parceiro desativado deixa de ser opção em **novos** cupons, sem afetar os existentes.
- **Cupons (RF10):** cadastro, edição e desativação — parceiro (CNPJ) ativo obrigatório, título, descrição do benefício, condições de utilização, custo ≥ 1 e limite disponível ≥ 1 (RN14/RN15/RN16).
- **Desativação de cupom (P03):** códigos já gerados continuam válidos na validação (SPE-10); apenas novos resgates são bloqueados — **pendência a confirmar com o time antes de implementar**.
- **Validade (P04):** fora do MVP; as condições são texto livre.
- Listagem em `DataTable`; **sem** tela de validação nesta SPE (fluxo do Fornecedor é a SPE-10).

**Prompt:**

```text
/speckit.specify Gestão de parceiros e cupons do painel PassaNorte, cobrindo RF05 e RF10 da Matriz de Rastreabilidade v2.0 (docs/RELATORIO-alinhamento-matriz-v2.md e ../PassaNorte_Matriz_de_Rastreabilidade_MVP.md — acesso administrador, reforçando RBAC da SPE-01). Este é o domínio NOVO da v2.0: não existe código nem contrato OpenAPI para ele ainda — a spec deve definir o contrato esperado (microserviço Benefícios) a partir da Matriz e do padrão de contratos de specs/ (compare contra o Swagger real é task obrigatória, como na SPE-01 — Governança 5). (1) Parceiros (RF05): CRUD com nome, CNPJ validado com dígitos verificadores e único, contato opcional e flag ativo (desativação lógica); parceiro desativado não aparece como opção para NOVOS cupons (RN16), sem afetar cupons já cadastrados. (2) Cupons (RF10): CRUD com parceiro ativo obrigatório, título, descrição do benefício, condições de utilização (texto livre — validade de cupom é pós-MVP, P04), custo em guaranás ≥ 1 e limite disponível ≥ 1 (RN14/rn16/rn15); desativação (RN14) segue P03: códigos já gerados permanecem válidos, só novos resgates são bloqueados (confirmar pendência na clarify). Nenhum conceito de brinde físico, estoque ou ponto de retirada. Os códigos de resgate e o saldo de guaranás são geridos no backend (resgate atômico/idempotente, RNF08) — o painel apenas cadastra e reflete. Estrutura em src/features/<modulo> seguindo os padrões das SPE-01..05 (cliente HTTP compartilhado, DataTable, estados de carregamento/erro).
```

---

### SPE-10 — Validação de Código de Resgate de Cupom (Fornecedor)

**Requisitos:** RF11 · **Cross (RNF):** RNF08 (validação única sob concorrência — backend), RNF16 (auditoria da validação — backend) · **Módulo:** Cupons (validação) — área do Fornecedor

**Objetivo:** reescrever o fluxo da SPE-06 para o modelo v2.0: o Fornecedor valida o código do cupom lido de QR Code ou digitado, confirmando uso único. **Substitui a SPE-06** — o scaffolding é reaproveitado; o modelo v1 (rota concluída + brinde + estoque + ponto de retirada) é descartado.

**Inclui:**
- Leitura do código (RF11): câmera do navegador (@zxing, já na SPE-06) e entrada manual; limite de 1–64 mantido se o contrato confirmar.
- Validação: código existe, cupom do resgate está **ativo**, cupom pertence ao **parceiro do Fornecedor** (RN18) e código **ainda não utilizado** — desfeços: sucesso / inexistente / já usado / cupom de outro parceiro (nunca colapsar em mensagem genérica — padrão FR-006 da SPE-06).
- Confirmação: backend marca o código como utilizado, registrando quem validou e quando (RNF16); recusa sem efeito em caso de corrida (RNF08 — dois fornecedores no mesmo código, só um sucesso).
- Sem estoque, sem ponto de retirada, sem rota concluída: remover `pickupSpotId` e `available` do modelo.
- **Reforço de RBAC (RF03):** única área acessível ao Fornecedor — a nomenclatura do papel passa de “funcionário” para **Fornecedor** no retrofit da SPE-01/02.

**Prompt:**

```text
/speckit.specify Reescrita do fluxo de validação do painel PassaNorte para o modelo v2.0, cobrindo RF11 da Matriz de Rastreabilidade (substituindo a SPE-06/007-gift-redemption, que implementa o modelo v1 de brindes físicos). A área do Fornecedor (/benefits) valida um código de resgate de cupom: leitura por câmera do navegador (scanner QR já existente) e entrada manual. O servidor confirma que o código existe, pertence a cupom ativo do parceiro ao qual o fornecedor está vinculado (RN18) e ainda não foi usado; então marca como utilizado, registrando quem validou e quando (RNF16, backend). Desfechos distintos, nunca colapsados em mensagem genérica: sucesso, código inexistente, já usado (qual fornecedor concedeu? exibir quem/quando se o contrato trouxer) e cupom de outro parceiro. Concorrência é do backend (RNF08): dois fornecedores validando o mesmo código ao mesmo tempo resultam em um único sucesso. Reaproveitar o scaffolding do fluxo existente (decode de QR, desfechos tipados, confirmação) e remover os conceitos da v1: brinde físico, estoque, ponto de retirada (pickupSpotId) e rota concluída (enrollmentStatus). Definir o contrato esperado dos endpoints de validação do microserviço Benefícios a partir da Matriz v2.0 e do padrão de specs/; compare contra o Swagger real é task obrigatória. RBAC: única área acessível ao Fornecedor (RF03).
```

---

## 5. Rastreabilidade

- **Requisitos: Matriz de Rastreabilidade v2.0** — [`../PassaNorte_Matriz_de_Rastreabilidade_MVP.md`](../../PassaNorte_Matriz_de_Rastreabilidade_MVP.md) (fonte da verdade desde 17/11/2026).
- Requisitos antigos (v1, **supersedidos**): [`docs/SYSTEM_REQUIREMENTS.md`](./SYSTEM_REQUIREMENTS.md).
- Análise de alinhamento v1 ↔ v2.0 deste repo: [`docs/RELATORIO-alinhamento-matriz-v2.md`](./RELATORIO-alinhamento-matriz-v2.md).
- Princípios do projeto: [`docs/CONSTITUTION.md`](./CONSTITUTION.md) (v1.0.0, ratificada em 2026-10-30) — regra: `/speckit.analyze` é gate obrigatório antes de implementar, e a ordem da Seção 3 não é abandonada sem atualizar este documento antes.
- Modelos de artefatos: `.specify/templates/`.
- Atenção às diretrizes em `AGENTS.md`: ler os guias relevantes em `node_modules/next/dist/docs/` antes de escrever código Next.js — APIs e convenções podem divergir de versões antigas do framework.