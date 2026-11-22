"use client"

// Provider transversal de tema (SPE-01, Princípio IV): next-themes define
// a classe light/dark + color-scheme inline na <html> — a troca de tokens
// acontece em globals.css (light-dark()/color-scheme), nunca aqui.
// defaultTheme="system" preserva o comportamento anterior (preferência do
// OS); a escolha do operador persiste em localStorage. O script de
// pré-hidratação do provider evita flash; por isso <html> leva
// suppressHydrationWarning em src/app/layout.tsx (único nível afetado).
// Montado uma única vez no root layout — reusável por SPE-02..07.

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

export default function ThemeProvider({
  children,
  ...props
}: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      enableColorScheme
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}
