# Implantação e operação do frontend MVP

## Artefato e ambiente

O destino suportado é um servidor Node.js com `next start`, atrás de HTTPS. Não publicar `.next` como site estático nem usar `next dev` em produção. A aplicação usa App Router, Proxy e Cache Components. Os dados protegidos são consultados no gateway pelo navegador; HTML estático não contém dados de operadores.

Node de referência: `.nvmrc` (24.19.0). Gerenciador canônico: npm 11, com `package-lock.json`. O lockfile pnpm histórico não representa a instalação usada nesta entrega. Instalação limpa: `npm ci`; a CI usa o mesmo caminho. O build precisa de acesso ao serviço de fontes utilizado por `next/font/google`.

Antes do build, configure no ambiente de implantação:

| Variável | Valor esperado |
| --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | URL HTTPS pública do Kong terminando em `/api/v1`; nunca endereço interno de serviço |
| `NEXT_PUBLIC_CITY` | Nome público da cidade, atualmente Manaus |
| `NEXT_PUBLIC_TIMEZONE` | Fuso IANA, atualmente `America/Manaus` |

Essas variáveis entram no JavaScript durante o build. Trocar apenas variáveis no servidor depois de construir não altera o destino da API no navegador: gere novo build. Não incluir senhas, tokens, credenciais de provedor ou chaves privadas em `NEXT_PUBLIC_*`. Não distribuir `.env.local` ou arquivos de credenciais junto ao artefato público.

## Verificação e inicialização

Para a verificação automatizada, use a configuração pública de `.env.example` (as fixtures interceptam apenas esse gateway):

```sh
npm ci
npx playwright install --with-deps chromium
npm run verify:release
```

No Windows a suíte usa Chrome instalado. O ensaio de produção usa a porta 3001 e não reutiliza servidor existente. Resultados e traces ficam em `test-results/` e o relatório em `playwright-report/`. A workflow `.github/workflows/frontend.yml` repete esse procedimento em pull requests e execução manual. Sua execução no GitHub depende de publicar o código; não foi realizada nesta entrega.

Depois de aprovar as evidências locais, configure o gateway real e gere o artefato de implantação:

```sh
npm run build
npm run start -- --hostname 127.0.0.1 --port 3000
```

O segundo comando é adequado a proxy HTTPS na mesma máquina; em contêiner, configure interface e rede conforme o orquestrador. Distribua `.next`, `public`, manifestos/lockfile, configuração e dependências compatíveis com o sistema de destino. Construa e execute na mesma plataforma; não copie `node_modules` do Windows para Linux. Preserve o build anterior para rollback. Encerramento deve enviar SIGTERM/SIGINT e aguardar as requisições em andamento.

## Gateway e navegador

- Configure a origem Web exata no CORS do Kong (`EDGE_CORS_ORIGIN` no ambiente de referência), com métodos do contrato e headers `Authorization` e `Content-Type`; exponha `X-Request-ID` e `Retry-After` conforme o contrato.
- Certificados da Web e da API devem ser confiáveis pelo navegador; não desabilitar verificação TLS. A câmera QR e Web Locks dependem de contexto seguro.
- Configure o proxy para encaminhar todas as rotas e assets ao Next, inclusive URLs diretas de edição e respostas RSC. Não aplique fallback genérico para `index.html` nem cache público sobre respostas autenticadas da API.
- OpenStreetMap precisa de acesso a `https://tile.openstreetmap.org`; mantenha a atribuição. Falha dos tiles não deve ser confundida com ausência de coordenadas ou dados.
- O refresh atual segue o contrato JSON e é persistido localmente, protegido por rotação serializada; access token permanece em memória. Esta entrega não migra para cookie HttpOnly: isso exige contrato de sessão/BFF correspondente. Não documentar essa proteção como implementada.

## Smoke e liberação externa

A validação com contas reais foi dispensada nesta rodada pelo solicitante. Antes de liberar para operadores, registrar ambiente, revisão de backend/contrato e responsável pelo aceite de: login admin/fornecedor, navegação direta, refresh/logout entre abas, CRUD com dados sintéticos, QR em câmera física, indicadores conciliados e retry de push concorrente pelo Kong HTTPS. Não tratar os mocks como evidência de CORS, TLS, FCM ou entrega em aparelho.

Sem credenciais, conferir HTTPS e assets, carregamento de `/login`, redirecionamento de rotas protegidas e rejeição do túnel legado. Com contas sintéticas, não usar turistas para executar rotinas administrativas. Não criar campanha, configurar provedor ou acessar rotas internas pela Web.

FCM real, p95/carga ponta a ponta e Safari/Firefox/dispositivos físicos continuam pendentes. O teste de 500 registros é uma medida local de renderização com API simulada, não um aceite de carga. A meta de 500 ms do backend não foi demonstrada nesta entrega.

## Recuperação e rollback

Falhas de consulta mantêm estados explícitos e permitem nova consulta. Após timeout de validação de cupom ou retry push, não repetir automaticamente a operação; consultar o estado e encaminhar casos incertos à administração. `pending` não confirma entrega; `sent` significa aceitação pelo provedor, não leitura. Com `disabled`, não presumir envio.

Em regressão, interrompa novas operações, restaure o build anterior com as mesmas variáveis públicas e confirme assets e login. Alterar o gateway exige novo build; não reutilizar tokens em outra origem. Não apagar dados do backend como parte do rollback Web. Registrar request ID, horário e fluxo afetado, sem registrar JWTs, senhas ou códigos de resgate.
