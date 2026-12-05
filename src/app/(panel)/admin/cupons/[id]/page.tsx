import {Suspense} from 'react';
import CouponEditor from '@/features/coupons/Editor';
async function Record({params}:{params:Promise<{id:string}>}){const {id}=await params;return <CouponEditor id={id}/>;}
export default function Page({params}:{params:Promise<{id:string}>}){return <Suspense fallback={<p role='status'>Carregando cupom...</p>}><Record params={params}/></Suspense>;}
