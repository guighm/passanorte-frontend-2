# Entrega P5 — Indicadores administrativos

Implementação de 05/12/2026, conforme seção 9 e etapa P5 do contrato Web e RF12–RF15 do plano. Mantida a rota `/admin/dashboard`, a navegação existente e os atalhos de gestão. A implementação fica em `src/features/insights`; não usa modelos antigos do dashboard nem endpoints exclusivos de turistas.

## Funcionalidades

| Requisito | Implementação |
| --- | --- |
| RF12 | Cards de cadastros, logins, visitas e guaranás; acessos como agregado de logins, sem série temporal inferida |
| RF13 | Ranking na ordem recebida, nomes pelo catálogo administrativo e fallback identificável para pontos removidos |
| RF14 | OpenStreetMap com círculos dimensionados pela participação nas visitas; pontos sem visitas não são desenhados; atribuição visível e tabela equivalente |
| RF15 | Barras e tabelas por país/interesse; `share × 100`, denominador `tourists`, `total` como número de grupos; aviso de seleção múltipla acima de 100% |

Consultas GET: `/dashboard/summary`, `/accesses`, `/rankings/tourist-spots`, `/heatmap`, `/distributions/country-of-origin`, `/distributions/interests`. Lookups somente em `/admin/tourist-spots` e `/categories`. Acesso restrito a administrador, com Bearer e refresh pelo cliente HTTP existente. Sem novas dependências.

O filtro comum começa em `month` e oferece `day`, `week`, `month`, `year`, `all` e `custom`. Presets enviam apenas `period`; nunca `segment`. O personalizado converte início e fim inclusivos escolhidos no formulário em `[from,to)`, terminando à meia-noite do dia seguinte no fuso `NEXT_PUBLIC_TIMEZONE`. Valida datas inexistentes e ordem; query construída por URLSearchParams. Limites de presets são calculados pelo backend.

Cada widget tem carregamento, erro e repetição próprios. Falhas e respostas incompatíveis não viram zero; listas vazias são explícitas. Chaves incluem operador, endpoint e intervalo; sinais cancelam consultas antigas. A troca de período não reutiliza dados de outro intervalo. Atualização manual reconsulta indicadores e lookups. O horário exibido é “Consultado em”, sem promessa de watermark ou SLA. O texto informa a consistência eventual; mesmo limites iguais não garantem snapshot transacional.

Nomes indisponíveis não removem linhas históricas. Categorias desconhecidas/inativas mantêm ID. País e interesse usam turistas com visita e perfil vigente, sem confundir essa população com novos cadastros. O mapa contém posições dos pontos turísticos, sem localização individual dos turistas. O carregamento Leaflet é client-only, com placeholder próprio, sem envolver toda a página em Suspense.

## Verificações

- 49 testes unitários aprovados, incluindo conversão de períodos, ano bissexto, dia de 23 horas por horário de verão, offsets e seleção múltipla.
- 7 E2E P5 aprovados em Chrome: totais, percentuais, seis consultas com intervalo comum, validação local, erro isolado e recuperação, lookup indisponível, resposta malformada, carregamento lento, troca de período, reload e telas móveis.
- TypeScript e build de produção aprovados. ESLint sem erros; cinco avisos preexistentes no legado.
- Capturas desktop claro, mobile escuro vazio e mobile escuro preenchido em `test-results/p05-*.png` (ignorado pelo Git). Inspeção visual e verificação de ausência de overflow horizontal.

Comandos: `npm.cmd run test:unit`, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run test:e2e -- e2e/insights.spec.ts`.

E2E usa respostas simuladas do contrato. Conciliação com banco e projeções reais no mesmo intervalo, CORS/TLS, contas de homologação e navegadores móveis físicos permanecem pendentes. Tiles dependem da disponibilidade do OpenStreetMap; valores também ficam acessíveis em tabela. A suíte E2E específica de autenticação não foi executada, conforme dispensa anterior. Nenhum deploy ou gravação no backend foi realizado. P6 (operação push) permanece fora desta entrega.

## Correção do ciclo do mapa

Reproduzida a perda do mapa ao sair do dashboard e retornar por navegação cliente. Com `cacheComponents`, Activity preserva o estado React, mas a limpeza do React Leaflet remove os panes. O componente `LeafletBaseMap` agora incrementa a chave do MapContainer na limpeza do layout effect, para reconstruir a instância e suas camadas ao retornar. Não muda filtros, autenticação ou a estrutura de rotas.

Regressões específicas cobrem três saídas/retornos ao dashboard com abertura de popup e retorno ao editor de ponto com marcador e zoom, sem erros JavaScript. A correção usa a base compartilhada para proteger os dois mapas.
