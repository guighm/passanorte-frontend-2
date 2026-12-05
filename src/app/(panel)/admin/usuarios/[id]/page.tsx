import { Suspense } from 'react';
import UserEditor from '@/features/panel-users/UserEditor';
type Props = {params: Promise<{id: string}>};
async function Record({params}: Props){const {id}=await params;return <UserEditor id={id}/>;}
export default function Page(props:Props){return <Suspense fallback={<p role="status">Carregando cadastro…</p>}><Record {...props}/></Suspense>;}
