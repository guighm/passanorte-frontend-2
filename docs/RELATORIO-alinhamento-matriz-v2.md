# Relatório — Alinhamento do Painel vs. Matriz de Rastreabilidade v2.0

_02/12/2026 · Fonte: `../PassaNorte_Matriz_de_Rastreabilidade_MVP.md` (v2.0, 17/11/2026) · Comparado com `src/`, `specs/` e `docs/SPECS.md` deste repositório (painel)._

## Conclusão em uma linha

**O painel implementa integralmente a versão antiga dos requisitos (SPD-PassaNorte.xlsx, v1) — e a matriz v2.0 muda o domínio de recompensas de "brindes físicos" para "guaranás + cupons de parceiros".** Nada de cupons, parceiros ou guaranás existe no código (`grep -ri "cupom|coupon|parceiro|partner|guarana"` retorna zero ocorrências). O maior trabalho não é corrigir o que existe, mas especificar e construir o domínio Benefícios v2 (specs 006/007 precisam ser refeitas).

## Contexto

- `_Specs/SPECS.md` declara explicitamente que a fonte é `docs/SYSTEM_REQUIREMENTS.md` (transcrição da planilha v1, RF01–RF39/RNF01–RNF20 antigos).
- Os contratos foram extraídos do OpenAPI real em **06/11 e 10/11/2026**; a matriz v2.0 é de **17/11/2026** — a matriz é o documento mais recente e o backend ainda não expõe o domínio de cupons/parceiros.
- Requisitos do turista (RF16–RF22, RF25, RF35–RF43) e RF01 (script de credenciais) ficam fora deste repositório — não são avaliados aqui, exceto onde o painel os consome (dashboard).

## Requisitos deste repositório, atributo por atributo

### ✅ Alinhados

| RF v2 | Requisito | Status |
|---|---|---|
| RF02 | Login no painel | ✅ Implementado (SPE-01) — ⚠️ login por `username`; v2 pede **e-mail + senha** |
| RF03 | RBAC | ✅ Guardas de rota por papel + revalidação server-side (SPE-01); o "403 na API" é do backend |
| RF06 (parcial) | Pontos: nome, descrição, lat/lng, categorias ≥ 1, status (3 valores), cronograma ≥ 1 entrada, raio de check-in opcional | ✅ SPE-03, contrato real |
| RF07 | Cronograma semanal e status | ✅ SPE-03 — ⚠️ sem representação de "24h" (apenas HH:MM; RN26/P05 podem cobrir) |
| RF08 (parcial) | Eventos de um ponto, preço ≥ 0 (0 = gratuito) | ✅ SPE-04 — ⚠️ faltam campos (abaixo) |
| RF12 (parcial) | Contador de acessos por período | ✅ SPE-07 (`uniqueTouristDays`, `accessEvents`, `daily`) — ⚠️ RF12 v2 pede 5 indicadores; só "acessos" existe |
| RF13 | Ranking de pontos, granularidade dia/mês/ano | ✅ SPE-07 |
| RF14 | Mapa de calor no OSM (Leaflet) | ✅ SPE-07 — inclui agrupamento por região (`spotId: null`), compatível |
| RF15 | Distribuição por país e interesses | ✅ SPE-07 — inclusive a regra de interesses > 100% (`totalSelections`) |

### ⚠️ Parciais / divergentes

| RF v2 | Lacuna |
|---|---|
| **RF04 — Gestão de funcionários** | Painel cadastra apenas `name` + `username` (o backend gera credencial e aplica papel restrito fixo). A v2 pede: **e-mail como login**, **senha** escolhida no cadastro, **perfil escolhido (Administrador ou Fornecedor)** e **vínculo do fornecedor a um parceiro** (RN18). Nenhum desses campos existe no contrato nem na UI. |
| **RF08 — Eventos** | Hoje: `spotId`, `occurrenceDate` (só data, AAAA-MM-DD), `description`, `ticketPrice`. A v2 pede: **título** (obrigatório), **início com data e hora**, **fim opcional** (data/hora, posterior ao início). Descrição vira atributo secundário; falta título e horário. |
| **RF12 — Indicadores gerais** | A v2 lista 5 indicadores: turistas cadastrados, acessos, visitas validadas, guaranás emitidos e guaranás gastos. O painel só tem o de acessos; os demais (incl. os dois de guaranás, dependentes do novo domínio) faltam. |
| **RF06 — Ponto: campos** | Faltam os campos novos da v2: **endereço em texto** (obrigatório) e opcionais **imagem (URL)** e **duração estimada da visita (min)** — este último alimenta o chatbot. |
| **RF06 — Remoção** | `DELETE /tourist-spots/{id}` é remoção permanente; a v2 define **remoção lógica** (preserva visitas registradas, RN09). Decisão de backend, mas impacta a UI (confirmar ação, tratar estado "removido"). |

### ❌ Ausentes (novo domínio v2)

| RF v2 | Requisito | Situação |
|---|---|---|
| **RF05** | Gestão de parceiros (nome, CNPJ validado e único, contato, ativo) | **Inexistente** — entidade nova, sem backend e sem front |
| **RF10** | Gestão de cupons (parceiro/CNPJ, título, benefício, condições, custo ≥ 1, limite ≥ 1, ativo) | **Inexistente** |
| **RF11** | Validação de código de resgate (código de cupom **do parceiro do fornecedor**, marca como utilizado, registra quem/quando; corrida com desfecho único) | **Inexistente na forma v2** — o que existe é o fluxo v1 (concessão de brinde físico), detalhado abaixo |

### 🔄 Trocados (v1 → v2): o fluxo de concessão ficou inteiro desalinhado

O par SPE-06/007 (`specs/006-routes-gifts-inventory`, `specs/007-gift-redemption`) implementa o modelo v1, que a v2 revoga:

| Conceito no código hoje (v1) | Na v2 |
|---|---|
| Brinde físico **embutido na rota** (`prize`, `stockQuantity`, `initialStock`) | **Sem brindes físicos** (RN02); rota tem **recompensa em guaranás** (valor ≥ 0) |
| Estoque do brinde com baixa na concessão (PATCH `/gamification/prizes/{id}`) | Sem estoque; cupom tem **limite disponível** (reduzido no resgate, RN15) |
| Código de resgate gerado ao **concluir rota**, consumido num **ponto de retirada** (`pickupSpotId` do seletor `GET /gamification/pickup-spots`) | Código gerado no **resgate de cupom** pelo turista (RN13/15), validado pelo **fornecedor do parceiro do cupom** (RN18) |
| Validador confere rota concluída (`enrollmentStatus: completed`) e estoque disponível | Validador confere existência + cupom ativo + vínculo de parceiro + não usado; usado ⇒ recusado com motivo |
| Rotas com **ordem obrigatória** de pontos (`displayOrder` 1..n) e **mínimo 1 ponto** | Ordem **não obrigatória** (RN06) e **mínimo 2 pontos** (RF09) |
| Rotas sem categorias | Rotas exigem **categorias (temas)** ≥ 1 (RN20) |
| Status da rota = ativa × **arquivada** | Ativa × inativa (semântica próxima; ajustar nomes/efeitos: inativa não aparece no app e não permite inscrição) |

> O **scaffolding reutilizável** do fluxo de validação é bom: leitura de QR (@zxing), digitação manual, máquina de desfechos (`success | invalid | already-used | incomplete | no-stock`), confirmação por redigitação, papel restrito → `/benefits`. Na adaptação v2, a conferência passa a ser "cupom do parceiro / já usado" e o desfecho `no-stock`/`incomplete` desaparece.

### 📄 Documentação do projeto desalinhada

- `docs/SPECS.md` (Seção 1 e 3) ainda mapeia a v1 (RF20 "estoque de brindes", RF21 "concessão de brinde") — precisa ser reescrito contra a matriz v2.0, com novo mapeamento via aba De-Para da matriz.
- `docs/SYSTEM_REQUIREMENTS.md` é a transcrição fiel da v1; sugerir anotar no topo que foi supersseded pela matriz v2.0.
- Os contratos `specs/*/contracts/*` herdam o modelo v1 (gamificação com brinde, sem Benefícios).

## Pendências da matriz que afetam o painel

| Pendência | Impacto aquí |
|---|---|
| P03 (cupom desativado com códigos em aberto) | Define o texto/recusa da validação — decisiva para a RF11 |
| P06 (limiar de check-in padrão 100 m) | Já suportado (`toleranceRadiusM` opcional) |
| P08/P07 (rota concluída por fechamento de ponto) | Backend; afeta texto de UI se exposto |
| RN26/P05 (24h no cronograma) | Verificar suporte no contrato de cronograma |

## Recomendação (ordem de trabalho)

1. **Atualizar `docs/SPECS.md`** para a matriz v2.0 (De-Para já pronto na matriz) e anotar `SYSTEM_REQUIREMENTS.md` como supersedido.
2. **Nova spec: Parceiros + Cupons (RF05, RF10)** — depende de backend expor o domínio Benefícios (Identidade/Benefícios nos microsserviços da matriz).
3. **Reescrever SPE-06/07** (validação de código de resgate de cupom), reaproveitando o scaffolding de QR/estados; remover estoque, ponto de retirada e brinde físico.
4. **Retrofit de rotas (RF09)**: mínimo 2 pontos, categorias, recompensa em guaranás, sem brinde — junto com o flip de contrato backend.
5. **Retrofit de funcionários (RF04)**: e-mail/senha/perfil/vínculo com parceiro.
6. **Retrofit de eventos (RF08)**: título, início com hora, fim opcional.
7. **Retrofit de pontos (RF06)**: endereço, imagem, duração estimada; remoção lógica.
8. **RF12**: adicionar indicadores de turistas cadastrados e visitas validadas (guaranás entram junto com o novo domínio).
