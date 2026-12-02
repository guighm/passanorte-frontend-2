"use client"

// Alternador claro ↔ escuro (SPE-01, Princípio V): escrita/leitura via
// useTheme; tokens de cor vêm de globals.css (sem cor ad hoc). Ícone está
// sob aria-hidden — o rótulo acessível é o aria-label, que anuncia o
// DESTINO do clique, não o estado atual (prática de toggles). Antes da
// hidratação o botão fica desabilitado com o ícone inicial — evita
// mismatch de SSR e clique sem efeito; a largura/altura fixos evitam
// pulo de layout quando o ícone troca. Tocar no tema aqui NÃO apaga o
// padrão do app: quem nunca escolheu continua em "system" (localStorage).

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { cn } from "@/shared/lib/cn";

// "Snap" de hidratação seguro (substituo do padrão mounted-useEffect —
// rejeitado pelo react-hooks/set-state-in-effect): SSR = false, cliente = true.
const subscribeSempre = () => () => {};

export default function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribeSempre, () => true, () => false);

  // O visual inteiro (ícone/rótulo) fica colado ao que o SSR imprimiu
  // até a hidratação terminar: resolvedTheme JÁ chega do provider no
  // primeiro render do cliente (localStorage), o que gerava mismatch de
  // hidratação (React + / -). O `mounted` do snap governa também o
  // conteúdo, não só o disabled — o re-render pós-hidratação é
  // síncrono e sem custo (mesmo mecanismo do useSyncExternalStore).
  const escuro = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      disabled={!mounted}
      onClick={() => setTheme(escuro ? "light" : "dark")}
      aria-label={`Alternar para tema ${escuro ? "claro" : "escuro"}`}
      title={`Alternar para tema ${escuro ? "claro" : "escuro"}`}
      className={cn(
        "text-body flex h-10 w-10 items-center justify-center rounded-md text-foreground transition-colors duration-[var(--duration-fast)] hover:bg-surface-muted disabled:opacity-60",
        className,
      )}
    >
      {escuro ? <Sun aria-hidden className="size-5" /> : <Moon aria-hidden className="size-5" />}
    </button>
  );
}
