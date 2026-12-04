"use client";
import { useRef } from 'react';
import { useRouter } from 'next/navigation';
import { logout } from '@/features/auth/session';
export default function LogoutButton() {
  const router = useRouter(); const busy = useRef(false);
  return <button className="quiet-button" onClick={async () => {
    if (busy.current) return; busy.current = true;
    const pending = logout();
    router.replace('/login');
    const confirmed = await pending;
    if (!confirmed) router.replace('/login?reason=logout-unconfirmed');
    busy.current = false;
  }}>Sair</button>;
}
