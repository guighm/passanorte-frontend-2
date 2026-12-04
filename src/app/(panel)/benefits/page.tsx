"use client";
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/features/auth/components/SessionProvider';
export default function LegacyBenefits() {
 const session = useSession(); const router = useRouter();
 useEffect(() => { if (session) router.replace(session.operator.role === 'supplier' ? '/fornecedor/validar-cupom' : '/admin/validar-cupom'); }, [session,router]);
 return null;
}
