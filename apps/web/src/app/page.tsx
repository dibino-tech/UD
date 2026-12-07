'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { logout } from '@/shared/api';
import { useAuthStore } from '@/shared/auth-store';

export default function HomePage(): React.JSX.Element {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);
  useEffect(() => { if (status === 'anonymous') router.replace('/login'); }, [router, status]);
  if (!user) return <main className="shell"><section className="card"><p className="muted">در حال بارگذاری…</p></section></main>;
  return <main className="shell"><section className="card">
    <div className="eyebrow">داشبورد</div><h1>سلام، {user.fullName}</h1><p className="muted">نقش شما: {user.role === 'ADMIN' ? 'مدیر سامانه' : user.role === 'ACCOUNTANT' ? 'حسابدار' : 'اپراتور'}</p>
    <div className="actions">{user.role === 'ADMIN' ? <Link className="primary link-button" href="/users">مدیریت کاربران</Link> : null}<button className="secondary" onClick={() => void logout().then(() => router.replace('/login'))}>خروج</button></div>
  </section></main>;
}
