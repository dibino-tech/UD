'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { login, ApiError } from '@/shared/api';

export default function LoginPage(): React.JSX.Element {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setError(''); setBusy(true);
    try { await login(email, password); router.replace('/'); }
    catch (caught) { setError(caught instanceof ApiError ? 'ایمیل یا رمز عبور درست نیست.' : 'ارتباط با سامانه برقرار نشد.'); }
    finally { setBusy(false); }
  }
  return <main className="shell"><section className="card login-card">
    <div className="eyebrow">ورود امن</div><h1>خوش آمدید</h1><p className="muted">برای ادامه وارد حساب کاربری خود شوید.</p>
    <form onSubmit={submit} className="form">
      <label>ایمیل<input type="email" dir="ltr" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label>رمز عبور<input type="password" dir="ltr" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      {error ? <p role="alert" className="error">{error}</p> : null}
      <button className="primary" disabled={busy}>{busy ? 'در حال ورود…' : 'ورود به سامانه'}</button>
    </form>
  </section></main>;
}
