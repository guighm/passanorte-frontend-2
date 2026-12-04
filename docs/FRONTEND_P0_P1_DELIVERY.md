# Entrega P0/P1 — fundação do painel

Data: 03/12/2026. Escopo: frontend local; nenhuma publicação ou alteração do backend.

## Referência e autoridade

Contrato Web 1.0, API /api/v1, revisão de backend documental `bda938356ec300326838bb1eb19612fb7606e8f2`. A revisão efetivamente implantada ainda precisa ser confirmada pelo responsável do backend. O plano geral define requisitos; o contrato Web define os detalhes de integração desta entrega. Funcionalidades turísticas e instruções históricas não ampliam o escopo administrativo.

## Diagnóstico P0 e evidências reais

- App Router, grupo (panel), componentes por feature e TanStack Query preservados.
- Antes da alteração, typecheck falhou por LayoutProps indisponível sem tipos gerados; o layout passou a declarar ReactNode explicitamente.
- Autenticação legada, employee, brindes e parsers numéricos não são compatíveis com o contrato atual.
- Em 03/12/2026, GET https://localhost:8443/api/v1/categories falhou na verificação TLS do Windows: autoridade certificadora não confiável.
- Diagnóstico separado, desabilitando verificação de certificado apenas no curl: categorias respondeu HTTP 200 com três itens no formato {items:[{id,name}]}.
- OPTIONS /session com Origin http://localhost:3000 respondeu HTTP 200, mas Access-Control-Allow-Origin foi https://localhost:8443. Portanto o navegador bloqueia a origem do frontend.
- O diagnóstico com curl não comprova TLS seguro nem autenticação real. Nenhuma verificação TLS foi desativada na aplicação.
- Não foram fornecidas contas de homologação, e não se buscou credenciais em arquivos privados.

**P0 ambiental permanece pendente:** confiar na CA local apropriada; configurar EDGE_CORS_ORIGIN para a origem exata da Web e reaplicar Kong; confirmar revisão da API/OpenAPI; disponibilizar contas sintéticas admin/fornecedor/turista para aceite real. A implementação P1 está validada com transporte simulado; não se declara aprovação ponta a ponta com o backend.

## Decisões de arquitetura

### Sessão

Um store apenas em memória por aba, observado via useSyncExternalStore. Nenhum token é escrito em cookies, localStorage, sessionStorage, IndexedDB ou service worker. O provider global sobrevive à navegação cliente; reload intencionalmente perde sessão.

Login só publica a sessão após /me retornar admin ou supplier válido. Supplier precisa de partner_id. Conta tourist é rejeitada mesmo diante de um token emitido.

Renovação preventiva perto do vencimento, apenas em aba visível/online; fallback único em 401. Uma Promise coordena todas as requisições. Um 401 atrasado de token anterior usa o access já renovado sem consumir novamente o refresh antigo. Refresh perdido, inválido ou rejeitado encerra a sessão sem repetição.

Geração da sessão impede que respostas antigas repovoem uma sessão encerrada, inclusive quando a próxima conta tem o mesmo ID. Logout limpa UI/cache imediatamente e tenta revogar o refresh; se a confirmação falhar, informa a limitação no login. Uma renovação que terminar após logout não restaura a sessão e tenta revogar seu token rotacionado.

### Transporte e erros

Um cliente HTTP envia Bearer exclusivamente à base pública configurada. Caminhos absolutos, mudança de origem e traversal são recusados; fetch não segue redirects. Credentials omit, cache no-store, timeout e AbortSignal estão centralizados.

204 não é interpretado como JSON. O parser preserva error.code, error.message, details.fields, X-Request-Id e Retry-After quando exposto, e aceita erros de gateway sem JSON. Mutações nunca repetem após resultado desconhecido. GETs usam recuperação manual nesta fundação (retry false); não há polling de domínio.

429 ativa espera compartilhada por aba: Retry-After, quando legível, ou 30 segundos locais. O limite por IP continua responsabilidade do gateway. 403 não dispara refresh.

Queries são isoladas por usuário; cancelamento e limpeza ocorrem na troca de geração de sessão. Nenhuma entidade protegida é obtida em Server Components. O proxy Next não decide autorização: apenas migra URLs e elimina os cookies legados. Backend continua responsável pelo RBAC efetivo.

### Migração incremental

O túnel /api/proxy retorna 410 sem encaminhamento. Os adaptadores bff antigos recusam chamadas localmente. As features legadas continuam no repositório, mas não alimentam telas funcionais até sua migração. Isso evita apresentar gestão aparentemente operacional sobre contratos incompatíveis.

A visão geral é uma entrada de navegação, sem métricas fabricadas. As páginas futuras indicam claramente sua indisponibilidade. Validação de cupom por fornecedor será implementada em P4.

### Rotas

| Legada | Canônica |
| --- | --- |
| /admin/attractions | /admin/pontos |
| /admin/events | /admin/eventos |
| /admin/events/new | /admin/eventos/novo |
| /admin/events/:id/edit | /admin/eventos/:id |
| /admin/tours | /admin/rotas |
| /admin/tours/new | /admin/rotas/nova |
| /admin/tours/:id/edit | /admin/rotas/:id |
| /admin/employees | /admin/usuarios |
| /benefits | Validação admin ou fornecedor conforme papel |
| / | Dashboard admin ou validação fornecedor |

Novas páginas: parceiros, usuários, cupons, push, perfil, acesso negado e validação por papel. Páginas dinâmicas reservam destinos de edição/criação, sem chamadas de detalhe inexistentes.

O destino após login admite apenas caminho interno permitido ao papel, sem query, fragmento ou traversal. Nunca usa tokens ou códigos de cupom na URL.

## Matriz de rastreabilidade

| Requisito | Tela/camada | Contrato | Evidência/estado |
| --- | --- | --- | --- |
| RF01 | Implantação | Script do backend | Dependência externa |
| RF02 | Login/logout | POST /session; DELETE /session; POST /session/refresh; GET /me | Unitário e E2E simulado |
| RF03 | Guardas, menus, acesso negado | Papel retornado em /me | Admin/supplier/tourist, aba e reload cobertos |
| Perfil operacional | /perfil | GET/PATCH /me | Consulta, PATCH parcial e feedback testados |
| RF04–RF05 | Usuários/parceiros | /panel/users; /partners | Destinos reservados; P2 |
| RF06–RF09 | Pontos, horários, eventos, rotas | Leituras admin, escritas catalog | Destinos reservados; P3 |
| RF10–RF11 | Cupons/validação | /admin/coupons; /coupons; /coupon-validations | Destinos reservados; P4 |
| RF12–RF15 | Dashboard | Seis endpoints Insights | Sem dados simulados na UI; P5 |
| RF39, parcela operacional | Push | /admin/push/* | Destino reservado; P6 |
| RNF03 | App Router/React | Frontend | Estrutura preservada |
| RNF05/RNF07 | Sessão e transporte | Tokens/rotação | Testes de isolamento e ausência de persistência |
| RNF08 | Coordenação refresh | Refresh de uso único | Concorrência, resposta atrasada e logout concorrente |
| RNF09/RNF10 | Desempenho/deploy | Ambiente real | Homologação externa/P7 |
| RNF12 | Shell e formulários | Teclado, foco, contraste | Drawer nativo, skip link, estados; revisão visual |
| RNF13 | Textos pt-BR | Painel somente pt-BR | Implementado conforme plano |
| RNF14 | Configuração pública | Cidade/fuso/API | Configuração de implantação; consumo de datas em etapas futuras |
| RNF16 | Auditoria | Backend | Sem tela de auditoria inventada; aceite real posterior |
| RNF17 | Testes | Unitários + Playwright | Scripts disponíveis no package.json |

## Design e acessibilidade

Amazônia: fundos claros/esverdeados, escuro #0D1511, superfície #141F19, primária #2F7D4E/#52A66F, destaque #E8772E com texto escuro, apoio Rio e gradiente mata-rio. Bricolage Grotesque via next/font; corpo 16px. Logo SVG fornecida preservada em public/logo.svg.

Shell de largura fluida; sidebar recolhível e rolável; drawer modal em celular com Escape, contenção de foco nativa e retorno ao botão; link para pular navegação; campos com labels; erro de formulário focado; mensagens de status e controles de tema acessíveis. A preferência de tema é a única persistência no navegador.

Capturas de desktop, celular e perfil escuro são geradas em test-results durante os E2E (artefatos ignorados pelo Git). Revisão visual realizada, sem overflow horizontal a 390px. Revisão assistiva completa e matriz de navegadores ficam em P7.

## Verificação e continuidade

- Build de produção e TypeScript: aprovados durante a entrega.
- ESLint: sem erros; cinco warnings preexistentes nas features legadas não migradas.
- Testes de sessão/HTTP: login, RBAC, rotação concorrente, refresh perdido, 403, 204, falha de escrita, origem, logout e isolamento.
- Playwright/Chrome: login, perfil, logout, tema, fornecedor, turista, URL antiga, reload, aba independente, drawer e erro não JSON.
- Os mocks reproduzem o contrato, mas não validam a autorização/transação do backend.
- Não houve deploy, commit ou alteração de infraestrutura.

Próximo incremento: P2 (parceiros e usuários), mantendo o cliente HTTP e SessionProvider atuais; migrar adapters/types/queries/formulários do domínio antes de substituir sua página de indisponibilidade. Adicionar a query key por usuário e testes com dados reais da revisão homologada.
