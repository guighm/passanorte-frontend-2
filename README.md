# PassaNorte — painel administrativo

Entregas P0–P5 da refatoração: autenticação com restauração de sessão, perfil, permissões admin/fornecedor, gestão de parceiros, usuários, catálogo e cupons, validação de resgates e indicadores administrativos, com interface Amazônia responsiva.

## Executar

Dependências já instaladas podem ser reutilizadas. Para uma instalação limpa com npm, use `npm ci`.

1. Copie `.env.example` para `.env.local`.
2. Configure a URL pública do Kong, incluindo `/api/v1`.
3. Confie no certificado HTTPS da implantação.
4. No backend, configure `EDGE_CORS_ORIGIN=http://localhost:3000` (ou a origem exata escolhida) e reaplique a configuração do Kong.
5. Execute `npm run dev` e abra http://localhost:3000.

No PowerShell com scripts bloqueados, use `npm.cmd` e `npx.cmd`. Não é necessário alterar a política de execução.

Nenhuma credencial é incluída no repositório. Use uma conta de painel provisionada pelo backend. A tela não cria o primeiro administrador.

## Escopo disponível

- Login por `POST /session` com `panel: true` e identidade confirmada por `GET /me`.
- Perfil: consulta e edição de nome, sobrenome e novo telefone.
- Logout com revogação remota quando possível e limpeza local imediata.
- Refresh único por sessão, sem retry de refresh perdido.
- Navegação por papel, atualização de URLs antigas, temas claro/escuro e menu móvel.
- Parceiros: listagem, busca, filtros, cadastro, edição, desativação e reativação.
- Usuários do painel: cadastro de administradores e fornecedores, edição dos campos permitidos e gestão de situação, com vínculo de fornecedor a parceiro ativo.
- Pontos turísticos: cadastro, edição, localização no mapa, horários semanais, status e remoção.
- Eventos: cadastro e histórico administrativo, datas no fuso configurado, edição e remoção.
- Rotas: composição ordenada, categorias, recompensa informativa, ativação/desativação e remoção.
- Cupons: cadastro, edição, consulta de inativos, estoque restante, desativação e reativação.
- Validação de resgates: entrada manual ou QR, confirmação explícita e resposta do servidor, para administrador e fornecedor.
- Nenhum endpoint exclusivo do turista é utilizado.

O dashboard oferece indicadores com filtro comum de período, ranking, distribuições e mapa OpenStreetMap. A operação push permanece na próxima entrega, com indisponibilidade explícita em sua página. O código legado permanece isolado para migração incremental, e o antigo túnel retorna HTTP 410.

Leitura QR exige contexto seguro (HTTPS ou localhost), câmera e permissão do navegador. A entrada manual permanece disponível se a câmera falhar. Ler o QR apenas preenche o código; a transação exige confirmação. Após resposta perdida, a tela informa resultado desconhecido e não repete automaticamente a validação.

O access token fica somente em memória, disponível pelo contexto React e enviado como Bearer à API. Somente o refresh token é persistido em `localStorage`, associado à URL da API, para restaurar a sessão após recarregar ou reabrir o navegador. A restauração consulta `/session/refresh` e `/me`; a validade é determinada pelo backend. Não há cookie HttpOnly: o refresh é acessível ao JavaScript, conforme a decisão de manter a integração direta com a API atual.

As abas coordenam rotações com Web Locks e sincronizam logout/troca de conta. Uma renovação interrompida exige novo login, sem reutilizar o token cujo consumo é incerto. Sem armazenamento ou Web Locks disponíveis, a sessão funciona somente em memória e a interface informa essa limitação. O cookie legado é removido ao navegar.

## Verificar

```sh
npm run typecheck
npm run lint
npm run test:unit
npm run build
npm run test:e2e
```

Os testes unitários exercitam os módulos TypeScript reais com transporte controlado. Os E2E usam respostas simuladas do contrato e Chrome instalado no Windows; em outros ambientes, instale Chromium com `npx playwright install chromium`. O servidor de teste usa a porta 3000.

Na atualização de sessão persistente de 04/12/2026, a validação utiliza testes unitários, TypeScript, ESLint e build. Os testes E2E de restauração/logout foram atualizados, mas sua execução foi dispensada pelo solicitante e permanece pendente para essa mudança.

Evidências, pendências de CORS/TLS, decisões e matriz de rastreabilidade: [entrega P0/P1](docs/FRONTEND_P0_P1_DELIVERY.md).
Escopo, contratos e validação de parceiros e usuários: [entrega P2](docs/FRONTEND_P2_DELIVERY.md).
Catálogo e revalidação da P2 em 05/12/2026: [entrega P3](docs/FRONTEND_P3_DELIVERY.md).
Gestão de cupons e operação de validação: [entrega P4](docs/FRONTEND_P4_DELIVERY.md).
Indicadores, períodos e evidências: [entrega P5](docs/FRONTEND_P5_DELIVERY.md).

## Configuração pública

| Variável | Padrão |
| --- | --- |
| NEXT_PUBLIC_API_BASE_URL | https://localhost:8443/api/v1 |
| NEXT_PUBLIC_CITY | Manaus |
| NEXT_PUBLIC_TIMEZONE | America/Manaus |

Variáveis `NEXT_PUBLIC_*` são distribuídas ao navegador e fixadas no build. Nunca contêm segredos. Não usar portas internas de serviços. As datas de eventos usam o fuso configurado, independentemente do fuso do computador do operador.

## Referências

- [Contrato Web](docs/FRONTEND_WEB_INTEGRATION_CONTRACT.md)
- [Plano de implementação](docs/PASSANORTE_IMPLEMENTATION_PLAN.md)
