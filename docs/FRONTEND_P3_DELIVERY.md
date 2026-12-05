# Entrega P3 — catálogo do destino

Implementada em 05/12/2026 conforme o incremento “P3 — catálogo” do contrato web, cobrindo RF06–RF09. A estrutura App Router foi preservada, com páginas de criação adicionadas aos caminhos canônicos. URLs antigas continuam usando os redirecionamentos existentes.

## Funcionalidades e contratos

| Requisito | Interface | Integração |
| --- | --- | --- |
| RF06 — pontos turísticos | `/admin/pontos`, `/novo`, `/[id]`; filtros locais, dados, categorias, imagem por URL, duração, raio, coordenadas e mapa | Leitura por `/admin/tourist-spots` e detalhe administrativo; POST/PATCH/DELETE em `/tourist-spots` |
| RF07 — funcionamento | Múltiplos intervalos por dia, 24 horas, agenda vazia, fechamento temporário e permanente | PUT de agenda separado; PATCH de status separado; domingo=0; fechamento permanente terminal |
| RF08 — eventos | `/admin/eventos`, `/novo`, `/[id]`; históricos, vínculo de ponto somente na criação, início/fim, preço informativo | Leitura por `/admin/events`; POST/PATCH/DELETE em `/events`; sem GET de detalhe inventado |
| RF09 — rotas | `/admin/rotas`, `/nova`, `/[id]`; pontos ordenados, categorias, recompensa, ativação e remoção | Leitura por `/admin/routes`; POST/PATCH/DELETE em `/routes`; sem GET de detalhe inventado |

Todas as operações de gestão exigem administrador e usam o cliente HTTP autenticado existente. `/categories` é o catálogo compartilhado; as listagens de pontos, eventos e rotas usam exclusivamente os endpoints administrativos. Não há consultas de progresso, check-in, resgate ou outros fluxos exclusivos do turista.

## Comportamentos de recuperação

- Ponto e agenda são operações separadas. Após salvar o ponto, o ID é preservado e seu detalhe é reconsultado. Se a agenda falhar, os dados já salvos ficam bloqueados enquanto os horários podem ser corrigidos; a próxima tentativa envia somente a agenda pendente, sem repetir o POST.
- Falhas com resultado desconhecido bloqueiam o reenvio até consulta e reconhecimento explícito pelo operador. Não há repetição automática de mutações.
- PATCH envia apenas campos alterados. Campos que a API não limpa com nulo (imagem/duração do ponto) não oferecem uma falsa remoção. O fim do evento e a descrição da rota podem ser limpos com `null`.
- Eventos históricos e rotas inativas continuam editáveis pelo endpoint administrativo. O evento não pode trocar de ponto por PATCH.
- Rotas preservam a ordem dos IDs. Pontos temporariamente fechados são identificados e permitidos; removidos ou permanentemente fechados precisam ser substituídos. Rotas reduzidas a menos de dois pontos continuam visíveis, mas exigem correção antes de salvar/reativar.
- Exclusões e mudanças de status do ponto exigem confirmação. A remoção da rota é distinta de desativação reversível. A interface não calcula créditos ou conclusões de turistas.
- Consultas do catálogo são invalidadas após mutações, incluindo listas, detalhes e opções dependentes. Estados de vazio, erro, permissão negada e cadastro ausente têm mensagens e recuperação próprias.

## Datas, acessibilidade e apresentação

Datas de eventos são convertidas para ISO UTC usando `NEXT_PUBLIC_TIMEZONE`, padrão `America/Manaus`, e exibidas nesse fuso. A conversão não usa o fuso do navegador. Datas inválidas e horários inexistentes/ambíguos em transições de fuso são rejeitados com orientação. A agenda usa o fuso devolvido pelo ponto, com a configuração do produto como referência na criação.

Formulários usam rótulos associados por IDs únicos, mensagens de erro e foco no campo inválido. A ordenação de pontos usa botões acessíveis, sem exigir arraste. Listagens usam busca, filtros, ordenação e paginação locais. Layouts foram conferidos em desktop e celular, incluindo tema escuro.

O seletor OpenStreetMap existente foi reaproveitado; ícones usam a URL do asset empacotado e alterações manuais de coordenadas reposicionam o mapa. A atribuição OpenStreetMap permanece visível. A seleção no mapa e a entrada numérica são alternativas; não se solicita geolocalização do operador.

## Evidências de validação

- `npm.cmd run test:unit`: **38 aprovados**, incluindo nove testes de catálogo e a regressão de sessão/P2.
- `npm.cmd run test:e2e -- e2e/catalog.spec.ts e2e/management.spec.ts`: **26 aprovados**, sendo 12 de P3 e 14 de P2.
- `npm.cmd run typecheck` e `npm.cmd run build`: aprovados; os três novos caminhos de criação aparecem no build.
- `npm.cmd run lint`: nenhum erro; cinco avisos preexistentes nos módulos legados.
- `git diff --check`: sem erros de whitespace.

Os E2E verificam recuperação de agenda após 422 e resposta perdida, ausência de POST duplicado, agenda vazia, fechamento permanente, confirmação de exclusão, fuso diferente do navegador, eventos históricos, edição parcial, composição ordenada, recuperação de conflito, ativação/desativação, isolamento do fornecedor e ausência de overflow em telas móveis.

Capturas locais em `test-results/p03-spot-desktop.png`, `p03-list-mobile.png`, `p03-event-mobile-dark.png` e `p03-route-mobile.png`. O diretório é ignorado pelo Git. Nos testes, os tiles externos do mapa são bloqueados para evitar dependência de rede; marcador, controles e atribuição foram inspecionados, mas as capturas não demonstram disponibilidade do serviço de tiles.

Os testes utilizam respostas simuladas do contrato e não criam registros no backend real. Homologação integrada ainda exige configuração válida de CORS/TLS e uma conta administrativa de teste. A suíte E2E específica de autenticação não foi executada nesta rodada, mantendo a dispensa solicitada para aquela feature. Não há migração de banco, alteração de backend ou deploy nesta entrega.
