# Entrega P4 — cupons e validação

Implementação de RF10/RF11 e do incremento P4 do contrato web, em 05/12/2026. Mantém App Router, sessão JWT, design Amazônia e restrição de fornecedor à validação e ao próprio perfil.

## Gestão administrativa

- `/admin/cupons`: listagem com ativos, inativos e esgotados, busca por título/parceiro/CNPJ, filtro de parceiro e paginação local. Consome `GET /admin/coupons`, sem parâmetros não previstos.
- `/admin/cupons/novo`: criação vinculada a parceiro ativo. POST inclui somente `partner_id`, `title`, `benefit`, `conditions`, `cost` e `availability`; não envia `is_active`.
- `/admin/cupons/[id]`: detalhe por `GET /coupons/{id}`, inclusive inativos. PATCH envia somente campos alterados e nunca troca `partner_id`.
- DELETE desativa, sem apagar o histórico; reativação usa PATCH com `is_active: true`. Ambas exigem confirmação. Parceiro inativo bloqueia a reativação na interface; `inactive_partner` do servidor continua sendo tratado.

Escritas numéricas exigem inteiros de 1 a 2147483647. A leitura aceita estoque zero; editar texto ou custo de oferta esgotada não envia esse zero ao servidor. Alteração de estoque é opcional e explícita: a tela consulta o estoque atual e pede confirmação do valor absoluto antes do PATCH. Não há incremento implícito nem garantia de exclusão de resgates concorrentes, pois o backend não expõe versão otimista.

`already_redeemed` não é exibido como histórico global, e `redeemable` não é interpretado como comprovação de saldo. Resgates emitidos preservam o snapshot do backend. Mutações invalidam consultas de cupons; a invalidação por alteração do parceiro já existente na P2 também cobre lista e detalhe.

## Validação operacional

`/admin/validar-cupom` e `/fornecedor/validar-cupom` compartilham a tela operacional. O fornecedor não consulta endpoints de gestão de parceiros ou cupons.

O código digitado ou lido é aparado, normalizado para maiúsculas e validado no limite de 1–64 caracteres. O único comando transacional é `POST /coupon-validations` com `{code}`. A interface não inventa pré-consulta, histórico ou recuperação de validações.

O sucesso só aparece após resposta válida contendo `status: used`, ID do resgate, operador e instante de utilização. Data/hora são apresentadas no fuso configurado. Botão e entrada ficam bloqueados durante a chamada; uma barreira em memória também impede submissões concorrentes na mesma aba.

| Resultado | Comportamento |
| --- | --- |
| `wrong_partner` | Informa que o cupom pertence a outro parceiro |
| `invalid_validator`, `inactive_validator` | Interrompe novas validações nessa sessão e orienta procurar a administração |
| `inactive_partner` | Interrompe a operação do fornecedor e orienta validação administrativa |
| `invalid_code` | Permite conferir/corrigir o código |
| `already_used` | Informa uso anterior, sem anunciar nova validação bem-sucedida |
| Timeout, resposta inválida ou falha 5xx/503 | Mostra resultado desconhecido; não repete automaticamente nem presume confirmação |

Códigos com resultado desconhecido e códigos com uso já confirmado ficam protegidos contra novo envio durante a sessão em memória da aba, inclusive ao navegar entre páginas. Essa barreira não é auditoria persistente nem coordenação entre dispositivos. A garantia global de uso único é do backend. Códigos não são armazenados em localStorage, URLs, cache de consultas ou logs da aplicação.

## Câmera e interface

O leitor usa `BrowserQRCodeReader` da dependência ZXing já instalada. A câmera só é solicitada após ação do operador. Ler um QR apenas preenche o campo e encerra a captura; nunca navega para o conteúdo do QR nem envia a validação automaticamente. A confirmação permanece obrigatória, inclusive quando o conteúdo lido parece uma URL.

As tracks são liberadas após leitura, cancelamento, saída da página, ocultação da aba ou erro, inclusive se a permissão resolver depois do cancelamento. HTTPS/contexto seguro e permissão são necessários; falha de câmera mantém a entrada manual na mesma tela. Foram inspecionadas capturas desktop/mobile e tema escuro.

## Verificação e limites

Resultados: 46 testes unitários e 45 E2E de P2–P4 aprovados (19 específicos da P4); TypeScript e build aprovados; ESLint sem erros, com cinco avisos preexistentes do legado.

Testes unitários cobrem payloads, inteiros, edição de estoque zero, contrato do resultado, mensagens e barreiras de concorrência/repetição. E2E usa API simulada e testa CRUD, confirmação de estoque, permissões, falhas, validação manual, leitura real pelo decodificador ZXing a partir de vídeo sintético, liberação de tracks e responsividade. A suíte de autenticação não foi executada nesta rodada, conforme a dispensa anterior; sua asserção da página inicial do fornecedor foi atualizada para a tela agora disponível.

Comandos de verificação: `npm.cmd run test:unit`, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run build` e `npm.cmd run test:e2e -- e2e/coupons.spec.ts e2e/catalog.spec.ts e2e/management.spec.ts`.

Capturas em `test-results/p04-coupons-mobile.png`, `p04-coupon-desktop.png` e `p04-validation-mobile-dark.png` (diretório ignorado pelo Git).

Não houve gravação de dados no backend real. A homologação integrada permanece pendente de contas e dados de teste, CORS/TLS e validação concorrente com dois operadores reais. Câmera física em HTTPS, Firefox e navegador móvel real também precisam de homologação; vídeo sintético em Chrome e viewport móvel não substituem esses ensaios. Não há novo endpoint, migração ou deploy nesta entrega.
