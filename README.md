This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## SPE-09 — Parceiros e Cupons (domínio Benefícios v2.0)

Áreas `/admin/partners` e `/admin/coupons` (RF05/RF10 da Matriz de
Rastreabilidade v2.0), construídas sobre o **contrato esperado**
`specs/009-partners-coupons/contracts/benefits-api.md` porque o microserviço
Benefícios ainda não existe no Swagger real.

- **Modo mock governado (TEMPORÁRIO):** rodar com
  `NEXT_PUBLIC_BENEFITS_MOCKS=1 pnpm dev` — o flag é lido uma única vez em
  `src/shared/lib/mocks.ts` e alimenta deterministicamente dados fictícios
  (`src/features/{partners,coupons}/api/mocks.ts`). Sem o flag, as telas
  tentam a API real via túnel BFF (404/endpoints inexistentes até o backend
  expor o domínio).
- **Compare de contrato (gate de encerramento — Governança 5):** comparar o
  contrato esperado campo a campo contra o Swagger real, atualizar
  contrato/spec com divergências, fazer o flip (remover mocks + flag) e
  reexecutar os cenários C1–C6 de `specs/009-partners-coupons/quickstart.md`
  contra a API real.
