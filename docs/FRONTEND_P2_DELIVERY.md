# Entrega P2 — parceiros e equipe

**Revalidação em 05/12/2026:** os 14 testes E2E da gestão passaram com a sessão persistente atual. A asserção de armazenamento foi atualizada para permitir somente o refresh autorizado, sem access token ou senha. A consulta após resultado incerto de desativação/reativação agora permite uma nova decisão explícita, sem ficar presa em consulta permanente. O foco de erros foi adaptado para campos agrupados reutilizados pela P3. Os seis testes unitários específicos da P2 continuam aprovados. Isso valida o frontend com respostas simuladas; a homologação na API real segue pendente.

Implementação do incremento “P2 — parceiros e equipe” do contrato web. O escopo corresponde a RF04/RF05 e preserva o App Router, a sessão em memória, o cliente HTTP e o design Amazônia da primeira entrega.

## Disponível

- `/admin/parceiros`: lista com ativos/inativos, busca por nome/CNPJ/contato, filtro de situação, ordenação e paginação locais.
- `/admin/parceiros/novo` e `/admin/parceiros/[id]`: cadastro e edição de nome, CNPJ e contato.
- `/admin/usuarios`: lista com busca por nome/e-mail, filtros de situação/perfil, identificação do parceiro e paginação local.
- `/admin/usuarios/novo` e `/admin/usuarios/[id]`: criação de administrador ou fornecedor e edição dos campos permitidos.
- Desativação lógica e reativação com confirmação, preservação dos registros e atualização das consultas relacionadas.
- Estados de carregamento, vazio, ausência do registro, permissão negada, conflito e falha de conexão. Formulários preservam os dados quando o servidor rejeita a operação.

As páginas e chamadas de gestão exigem administrador. O fornecedor continua restrito ao próprio perfil e à área de validação. Não foram utilizados endpoints exclusivos do mobile.

## Contratos e regras

| Operação | Endpoint e comportamento |
| --- | --- |
| Consultar parceiros | `GET /partners`, incluindo inativos; detalhe por `GET /partners/{id}` |
| Cadastrar/editar parceiro | `POST /partners`, `PATCH /partners/{id}`; CNPJ normalizado e validado localmente, servidor mantém a validação definitiva |
| Consultar usuários | `GET /panel/users`; o detalhe é localizado nessa lista, sem inventar um GET por ID |
| Cadastrar usuário | `POST /panel/users`; fornecedor exige parceiro ativo, administrador omite `partner_id` |
| Editar usuário | `PATCH /panel/users/{id}` apenas com campos alterados; papel e senha não são editáveis |
| Desativar | `DELETE` no recurso, tratando resposta 204 sem tentar interpretar JSON |
| Reativar | `PATCH` com `{ "is_active": true }` |
| Editar a própria conta | Nova consulta a `/me` atualiza a identidade exibida no painel |

E-mail usa validação de formato; senha inicial exige pelo menos oito caracteres e no máximo 72 bytes UTF-8. Senhas não entram no cache de consultas/mutações nem em armazenamento persistente. Os campos obrigatórios e limites de tamanho seguem o contrato.

Não é possível desativar a própria conta pela interface. Um fornecedor inativo só pode ser reativado com parceiro ativo. Um vínculo inativo existente pode ser preservado ao editar outros dados, mas novos vínculos precisam estar ativos. Não há envio de `partner_id: null` para tentar remover vínculo.

`duplicate_identity`, `invalid_partner` e `self_deactivation` recebem mensagens contextuais. Falhas de escrita com resultado incerto não provocam repetição automática: a interface oferece consulta antes de uma nova decisão. O servidor continua responsável por RBAC, unicidade, concorrência e revogação dos tokens.

Os filtros e a paginação operam sobre o envelope `{items}` retornado pelo servidor, sem parâmetros de paginação inventados. As consultas têm chaves por operador; formulários são isolados por geração de sessão. A estrutura de rotas foi preservada e recebeu somente os caminhos necessários.

## Validação

- 18 testes unitários aprovados, incluindo normalização de CNPJ, payloads parciais, vínculos e limite UTF-8 da senha.
- 27 testes E2E aprovados em Chrome, sendo 14 da gestão e 13 de regressão/smoke.
- TypeScript e compilação de produção aprovados; ESLint sem erros, com avisos preexistentes em módulos legados.
- Inspeção visual das listas em desktop/celular e do formulário de usuário no tema escuro. Capturas locais em `test-results/p02-partners-desktop.png`, `p02-partners-mobile.png` e `p02-user-mobile-dark.png` (diretório ignorado pelo Git).

Os E2E interceptam a API com respostas do contrato e não criam registros reais. A homologação integrada permanece pendente: configurar CORS para a origem do frontend, confiar no certificado TLS e disponibilizar uma conta administrativa de teste. As pendências de ambiente da P0/P1 não foram consideradas resolvidas nesta entrega.

Executar `npm run test:unit`, `npm run test:e2e`, `npm run typecheck`, `npm run lint` e `npm run build`. No PowerShell com scripts bloqueados, usar `npm.cmd`.
