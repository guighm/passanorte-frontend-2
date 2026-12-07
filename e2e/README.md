# Verificação local e de release

`npm run test:e2e` usa `next dev` na porta 3000. `npm run test:e2e:production` constrói a aplicação e executa toda a suíte contra `next start` em 3001, sem reutilizar um servidor já aberto nessa porta. Os testes não usam contas reais: interceptam o gateway com fixtures de contrato e não validam CORS/TLS do backend.

`npm run verify:release` executa lint, TypeScript, unitários, build e E2E de produção. Use as variáveis públicas de `.env.example` para esse ensaio: o gateway interceptado é `https://localhost:8443/api/v1`. Não usar credenciais de produção nem executar a suíte em uma URL de produção. Configure a URL real apenas no build de implantação.

No Windows a suíte usa Chrome instalado; no Linux instale Chromium e dependências (`npx playwright install --with-deps chromium`). A porta 3001 deve estar livre. Falhas preservam traces em `test-results`. O ensaio de 500 registros mede renderização com API simulada; não substitui carga real ou p95 do gateway.

Auditorias axe exercitam WCAG 2 A/AA e 2.1 AA, junto com verificações manuais de foco via teclado e viewports móveis nos testes. Não certificam acessibilidade completa nem substituem ensaios com leitores de tela e dispositivos físicos.
