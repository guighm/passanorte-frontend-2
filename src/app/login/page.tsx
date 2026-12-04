import { Suspense } from 'react';
import Image from 'next/image';
import LoginForm from '@/features/auth/components/LoginForm';
import ThemeToggle from '@/shared/components/ThemeToggle';
export const metadata = { title: 'Entrar — PassaNorte' };
export default function LoginPage() {
  return <main className="login-layout">
    <section className="login-story" aria-label="PassaNorte">
      <div className="brand"><Image src="/logo.svg" alt="" width={64} height={64} /><span>PassaNorte</span></div>
      <div><p className="eyebrow">TURISMO QUE CONECTA</p><h1>Novos caminhos.<br />Mais encontros.</h1><p>Um lugar para cuidar dos destinos, das experiências e das pessoas que fazem a nossa região acontecer.</p></div>
      <span className="text-caption">Natureza, cultura e possibilidades.</span>
    </section>
    <section className="login-form-region"><div className="login-theme"><ThemeToggle /></div>
      <div className="login-card"><p className="eyebrow text-primary">PAINEL PASSANORTE</p><h2>Boas-vindas</h2>
        <p className="text-foreground-muted">Entre para acessar seu espaço de trabalho.</p>
        <Suspense fallback={<p role="status">Carregando acesso…</p>}><LoginForm /></Suspense>
      </div>
    </section>
  </main>;
}
