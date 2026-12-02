# Data Model: Parceiros e Cupons (SPE-09)

**Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md) | **Contracts**: [contracts/benefits-api.md](./contracts/benefits-api.md)

> Entidades do **domínio Benefícios v2.0** que o painel exibe/gerencia.
> Persistência é do backend — aqui estão os tipos espelhos, validações de
> formulário e transições visíveis na UI. Fonte: Matriz v2.0 (Cadastros:
> "Parceiro", "Cupom") + spec (Key Entities, FRs) + precedentes de contrato
> já confirmados (SPE-02/03/05).

## Parceiro

Empresa parceira — base do vínculo com cupons (RF10) e com funcionários
Fornecedor (RF04; vínculo é retrofit da SPE-02, não desta spec).

| Campo | Tipo | Obrigatório | Regra |
| --- | --- | --- | --- |
| `id` | integer | backend | chave; `null` nunca aparece em view |
| `name` | string 1–200 | sim | nome fantasia ou razão social (Matriz) |
| `cnpj` | string (14 dígitos) | sim | dígitos verificadores válidos; **único** (backend recusa 409); DV validado na UI (research D3) |
| `contact` | string \| null | não | e-mail ou telefone em texto livre (Matriz) |
| `status` | `"active" \| "inactive"` | sim | desativação lógica (RN14-análogo); enum fechado no parser (research D6) |
| `createdAt` / `updatedAt` | ISO date-time | backend | exibidos na listagem |

**Transições de status**

```text
[create] ──→ active ⇄ inactive      (PATCH parcial; confirmação na UI para
              ▲      |                qualquer transição — FR-006/FR-016)
              └──────┘
```

**Efeitos do status (ratificado — P03/Q2)**

- `inactive` NOVO cupom: parceiro deixa de ser opção no seletor (RN16/FR-007) — os cupons já vinculados permanecem inalterados.
- `inactive` VALIDAÇÃO de código (outro fluxo, SPE-10): códigos deste parceiro que já foram emitidos **continuam válidos** (Q2 ratificada — consumo não é barreira).
- Vínculos de funcionário Fornecedor: não são afetados; novos vínculos seguem o retrofit da SPE-02.

## Cupom

Benefício de um parceiro trocável por guaranás. **Sem brinde físico, sem
estoque de brinde, sem ponto de retirada** (v2.0 revogou tudo isso).

| Campo | Tipo | Obrigatório | Regra |
| --- | --- | --- | --- |
| `id` | integer | backend | chave |
| `partnerId` | integer (FK Parceiro) | sim | parceiro **ativo** na criação, revalidado pelo backend (RN16); imutável após criação (matriz não prevê troca de parceiro) |
| `title` | string 1–200 | sim | título curto do catálogo (Matriz: "Título") |
| `description` | string 1–2000 | sim | descrição do benefício (RN16) |
| `conditions` | string 1–2000 | sim | condições de utilização, texto livre (RN16); **sem** campo de validade — pós-MVP (P04) |
| `cost` | integer ≥ 1 | sim | custo em guaranás (RN15 debita no resgate — backend) |
| `totalQuantity` | integer ≥ 1 | sim (criação) | limite total permitido; imutável pós-criação |
| `availableQuantity` | integer ≥ 1 | backend | restante; reduzido pelo backend a cada resgate (RN15); editável via PATCH com guarda **≥ resgates comprometidos** (422 caso contrário — research D5); `availableQuantity = totalQuantity` na criação |
| `status` | `"active" \| "inactive"` | sim | desativação lógica (RN14) |
| `createdAt` / `updatedAt` | ISO date-time | backend | — |

**Transições de status**: idênticas ao Parceiro (ativa ⇄ inativa com confirmação na UI).

**Efeitos do status (ratificado — P03)**

- `inactive` NOVO resgate (RF36, app turista): bloqueado pelo backend.
- `inactive` CÓDIGO já gerado e não usado: **continua válido** na validação
  (SPE-10/RF11) — barreira é criação, nunca consumo.

**Invariantes (backend; o painel apenas reflete)**

- Cada turista resgata cada cupom **uma única vez** (RN13).
- Resgate debita `cost` do saldo do turista e reduz `availableQuantity` na
  mesma operação atômica; sem saldo ou sem quantidade disponível → falha sem
  efeitos (RN15, RNF08).
- `availableQuantity` nunca negativo (guarda do PATCH — research D5).

## Relacionamentos (visíveis na UI)

```text
Parceiro 1 ──── n Cupom          (partnerId; seletor no form de cupom)
Parceiro 1 ──── n Funcionário Fornecedor   (retrofit SPE-02 — fora daqui)
Cupom 1 ──────── n Código de resgate        (gerado no resgate — RF37, backend)
Guaraná (lançamentos)                       (débito no resgate — RF33/RF37, backend)
```

- A **listagem de cupons** resolve o nome do parceiro via cache de parceiros
  do módulo partners (research D4) — o contrato esperado não embute
  `partnerName` na linha de cupom (decidir no compare se o backend preferir
  embutir; qualquer divergência atualiza spec + contrato).
- O painel NÃO exibe códigos de resgate individuais, saldo de turista nem
  lançamentos de guaranás — domínio do backend/APP do turista.

## Schemas de formulário (zod — espelham o contrato)

- `partnerFormSchema`: `name` (1–200), `cnpj` (normalizado para 14 dígitos +
  DV módulo-11 válido), `contact` (string ≤ 200, opcional). PATCH:
  `.partial()`.
- `couponFormSchema`: `partnerId` (int ≥ 1, seletor obrigatório),
  `title` (1–200), `description` (1–2000), `conditions` (1–2000), `cost` (int
  ≥ 1), `totalQuantity` (int ≥ 1, só na criação); edição: `availableQuantity`
  (int ≥ 1, guarda real é do backend). PATCH parcial via diff (padrão
  SPE-04: enviar somente campos alterados, nunca objeto vazio).
