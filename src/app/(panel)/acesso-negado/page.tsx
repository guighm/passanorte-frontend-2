import Link from 'next/link';
export default function Denied() { return <section className="empty-module"><h1>Acesso negado</h1><p>Seu perfil não tem permissão para acessar esta área.</p><Link href="/" className="solar-link">Voltar ao meu espaço</Link></section>; }
