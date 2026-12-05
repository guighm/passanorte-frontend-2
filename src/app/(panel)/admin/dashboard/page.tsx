import Link from 'next/link';
import { MapPin, Handshake, Ticket, CalendarDays } from 'lucide-react';
import { publicConfig } from '@/shared/lib/config';
export default function Dashboard() {
  const areas = [
    {href:'/admin/pontos', title:'Pontos turísticos', text:'Os lugares que tornam cada visita especial.', Icon:MapPin, ready:true},
    {href:'/admin/eventos', title:'Eventos', text:'Experiências que aproximam pessoas e cultura.', Icon:CalendarDays, ready:true},
    {href:'/admin/parceiros', title:'Parceiros', text:'Conexões locais que fortalecem o turismo.', Icon:Handshake, ready:true},
    {href:'/admin/cupons', title:'Cupons', text:'Benefícios para descobrir e aproveitar.', Icon:Ticket},
  ];
  return <div className="page-stack">
    <div className="page-heading"><div><p className="eyebrow text-primary">PAINEL ADMINISTRATIVO</p><h1>Visão geral</h1><p className="text-foreground-muted">Um olhar sobre os caminhos que estamos construindo.</p></div><span className="location-label"><MapPin size={16} aria-hidden />{publicConfig.city}</span></div>
    <section className="welcome-banner"><p className="eyebrow">CUIDAR DO DESTINO É CONECTAR PESSOAS</p><h2>Seu próximo caminho<br />começa aqui.</h2><p>Organize experiências e acompanhe o turismo da sua região em um só lugar.</p><Link href="/perfil" className="solar-link">Revisar meu perfil</Link></section>
    <section><div className="section-heading"><h2>Explore seu espaço</h2><span className="text-caption text-foreground-muted">Áreas do painel</span></div>
      <div className="area-grid">{areas.map(({href,title,text,Icon,ready}) => <Link href={href} key={href} className="area-card"><Icon size={24} aria-hidden /><h3>{title}</h3><p>{text}</p><span className="text-caption">{ready?'Gerenciar cadastros':'Disponível em breve'}</span></Link>)}</div>
    </section>
    <section className="notice-card"><h2>Indicadores em preparação</h2><p>Os números de visitas, acessos e benefícios aparecerão aqui após a integração dos indicadores. Ainda não há dados disponíveis nesta tela.</p></section>
  </div>;
}
