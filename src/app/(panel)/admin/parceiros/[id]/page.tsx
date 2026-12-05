import { Suspense } from 'react';
import PartnerEditor from '@/features/partners/PartnerEditor';
type Props = {params: Promise<{id: string}>};
async function Record({params}: Props){const {id}=await params;return <PartnerEditor id={id}/>;}
export default function Page(props:Props){return <Suspense fallback={<p role="status">Carregando cadastro…</p>}><Record {...props}/></Suspense>;}
