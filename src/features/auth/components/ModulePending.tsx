import { Construction } from 'lucide-react';
export default function ModulePending({title, description}: {title: string; description: string}) {
  return <section className="page-stack"><div><p className="eyebrow text-primary">PAINEL PASSANORTE</p><h1>{title}</h1><p className="text-foreground-muted">{description}</p></div>
    <div className="empty-module"><Construction size={32} aria-hidden /><h2>Em preparação</h2>
      <p>Esta área estará disponível em uma próxima entrega. Nenhuma operação pode ser realizada por aqui neste momento.</p>
    </div>
  </section>;
}
