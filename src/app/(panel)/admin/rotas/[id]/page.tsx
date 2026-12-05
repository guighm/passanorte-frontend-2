import { Suspense } from 'react';
import Editor from '@/features/catalog/RouteEditor';
async function Record({params}:{params:Promise<{id:string}>}){const {id}=await params;return <Editor id={id}/>;}
export default function Page({params}:{params:Promise<{id:string}>}){return <Suspense fallback={<p role='status'>Carregando cadastro...</p>}><Record params={params}/></Suspense>;}
