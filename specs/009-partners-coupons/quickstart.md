# Quickstart: Parceiros e Cupons (SPE-09)

**Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Contrato**: [contracts/benefits-api.md](./contracts/benefits-api.md)

> ⚠️ **Modo de validação: MOCKS GOVERNADOS até o compare de contrato.**
> O microserviço Benefícios (parceiros/cupons) ainda NÃO existe no Swagger
> real. Os cenários abaixo rodam contra os mocks temporários (research
> D2/D9 — flag mock × real em `api/queries.ts`) para provar a feature de
> ponta a ponta ANTES do backend. O **flip para a API real** acontece na
> task única de compare contra o Swagger (Governança 5), reexecutando os
> mesmos cenários contra `API_BASE_URL`.

Cenários de validação de ponta a ponta (US-1..US-5 da spec + edge cases).
Referências: contrato (acima), modelo [data-model.md](./data-model.md),
decisões [research.md](./research.md).

## Pré-requisitos

```bash
# 1. Painel rodando com mocks habilitados para este domínio
NEXT_PUBLIC_BENEFITS_MOCKS=1 pnpm dev

# 2. Qualidade (definição de pronto — Constraint 6)
pnpm build && pnpm lint        # sem erros

# 3. Sessão de ADMINISTRADOR (área /admin/* — o papel restrito
#    Fornecedor/funcionário recebe 403 nesta área; Princípio II/RBAC)

# Após o backend expor o domínio (flip):
# export API_BASE_URL=… && export NODE_EXTRA_CA_CERTS=… && pnpm dev
# (mesmos cenários contra a API real; compare de contrato ANTES do flip)
```

## Cenários (cada um mapeia um US/edge case da spec)

### C1 — Cadastrar parceiro (US-1 / RF05)

1. `Painel → Administrador → Parceiros → Novo parceiro`.
2. Preencher nome + CNPJ válido (sem máscara e com máscara nos dois
   testes) e salvar → parceiro aparece na listagem, status "ativo".
3. CNPJ com dígitos verificadores inválidos → bloqueado na UI (mensagem
   específica do campo — FR-004).
4. Tentar o mesmo CNPJ novamente → recusa com mensagem (409 do
   backend/mock) e formulário preservado (FR-004/edge case).

### C2 — Cadastrar cupom (US-2 / RF10)

1. `Painel → Administrador → Cupons → Novo cupom`.
2. Preencher parceiro (ativo), título, descrição, condições, custo e limite
   → cupom criado, listado com custos, quantidade e status.
3. Custo 0 ou negativo / limite 0 → bloqueado na UI (custo ≥ 1, limite ≥ 1
   — FR-008).
4. Nenhum parceiro cadastrado → seletor vazio com orientação cadastrar
   parceiro primeiro (edge case; RN16).

### C3 — Desativar / reativar cupom (US-3 / RN14)

1. Desativar cupom (confirmação explícita — FR-016) → status "inativo"
   visível de imediato (SC-004).
2. Reativar editando → volta a "ativo" (FR-010).
3. Estado derivado (P03 ratificada): cupom desativado deve aparecer para a
   SPE-10 como aceito na validação de código já emitido — registrar no
   cenário futuro da SPE-10, não nesta feature.

### C4 — Desativar / reativar parceiro (US-4 / RF05)

1. Desativar parceiro (com confirmação) → status "inativo" na listagem.
2. Abrir "Novo cupom" → parceiro desativado NÃO aparece no seletor (FR-007,
   SC-003); cupons já vinculados a ele permanecem listados inalterados.
3. Reativar parceiro → volta ao seletor.

### C5 — Consultar catálogo (US-5)

1. Listagem de cupons exibe título, parceiro, custo, quantidade e status por
   linha (ordem definida pela API/mock — sem reordenação client).
2. Alterar `availableQuantity` via PATCH simulando consumo (mock) →
   listagem reflete após invalidação de cache (FR-013: painel reflete, não
   calcula).

### C6 — RBAC e estados (FR-001, Princípio V, FR-014/15)

1. Sessão de Fornecedor tentando `/admin/partners` e `/admin/coupons` →
   bloqueio (guarda da SPE-01; no backend real, 403).
2. Injetar payload fora do contrato no mock (status desconhecido, campo
   ausente) → falha explícita de contrato (`ContractViolationError`), sem
   dado silenciosamente aceito.
3. Estados carregamento/vazio/erro visíveis em ambas as listagens ao
   simular falha de rede no mock.

## Pós-flip (API real) — checklist do compare (Governança 5)

- [ ] Comparar campo a campo `contracts/benefits-api.md` contra o Swagger
      `/docs` do microserviço Benefícios (nomenclaturas, guardas,
      `errorCode` dos 4xx, presença de `total`, query `includeInactive`,
      embutir `partnerName`?)
- [ ] Divergências atualizam contrato + spec ANTES de reexecutar tasks
- [ ] Remover `mocks.ts`, flag de mock e README marcado
- [ ] Reexecutar C1–C6 contra `API_BASE_URL` real
- [ ] `pnpm build && pnpm lint` sem erros
