# PassaNorte — painel administrativo

Primeira entrega da refatoração (P0/P1): acesso por e-mail, sessão em memória, perfil, permissões admin/fornecedor e interface Amazônia responsiva.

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
- Nenhum endpoint exclusivo do turista é utilizado.

Gestões administrativas, validação efetiva de cupom, indicadores e operação push são P2–P6. Suas páginas mostram indisponibilidade explícita. O código legado permanece isolado para migração incremental, e o antigo túnel retorna HTTP 410.

Tokens ficam exclusivamente na memória da aba. Recarregar exige novo login; outra aba começa sem sessão. Apenas a preferência de tema é persistida. O cookie legado é removido ao navegar.

## Verificar

```sh
npm run typecheck
npm run lint
npm run test:unit
npm run build
npm run test:e2e
```

Os testes unitários exercitam os módulos TypeScript reais com transporte controlado. Os E2E usam respostas simuladas do contrato e Chrome instalado no Windows; em outros ambientes, instale Chromium com `npx playwright install chromium`. O servidor de teste usa a porta 3000.

Evidências, pendências de CORS/TLS, decisões e matriz de rastreabilidade: [entrega P0/P1](docs/FRONTEND_P0_P1_DELIVERY.md).

## Configuração pública

| Variável | Padrão |
| --- | --- |
| NEXT_PUBLIC_API_BASE_URL | https://localhost:8443/api/v1 |
| NEXT_PUBLIC_CITY | Manaus |
| NEXT_PUBLIC_TIMEZONE | America/Manaus |

Variáveis `NEXT_PUBLIC_*` são distribuídas ao navegador e fixadas no build. Nunca contêm segredos. Não usar portas internas de serviços. Datas de domínio deverão usar o fuso configurado nos módulos seguintes.

## Referências

- [Contrato Web](docs/FRONTEND_WEB_INTEGRATION_CONTRACT.md)
- [Plano de implementação](docs/PASSANORTE_IMPLEMENTATION_PLAN.md)
