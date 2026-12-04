import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Bricolage_Grotesque } from "next/font/google";
import ThemeProvider from "@/shared/components/ThemeProvider";
import QueryProviders from "@/shared/components/QueryProviders";
import SessionProvider from "@/features/auth/components/SessionProvider";
import "./globals.css";
const font = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });
export const metadata: Metadata = { title: "PassaNorte", description: "Painel administrativo PassaNorte" };
export default function RootLayout({ children }: {children: ReactNode}) {
  return <html lang="pt-BR" suppressHydrationWarning className={font.variable}>
    <body><ThemeProvider><QueryProviders><SessionProvider>{children}</SessionProvider></QueryProviders></ThemeProvider></body>
  </html>;
}
