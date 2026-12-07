'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createUserSchema, paginatedSchema, roleSchema, updateUserSchema, userSchema } from '@repo/contracts';
import type { CreateUserInput, UserDto } from '@repo/contracts';
import { apiRequest, ApiError } from '@/shared/api';
import { useAuthStore } from '@/shared/auth-store';

const usersResponse = paginatedSchema(userSchema);
type PageData = ReturnType<typeof usersResponse.parse>;

export default function UsersPage(): React.JSX.Element {
  return <Suspense fallback={<main className="shell"><section className="card"><p className="muted">در حال بارگذاری کاربران…</p></section></main>}><UsersContent /></Suspense>;
}

function UsersContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const page = Math.max(1, Math.floor(Number(searchParams.get('page') ?? '1') || 1));
  const pageSize = 20;
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);
  const [data, setData] = useState<PageData | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const roleFilter = searchParams.get('role') ?? '';
  const activeFilter = searchParams.get('isActive') ?? '';
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<UserDto | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<CreateUserInput['role']>('OPERATOR');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const query = new URLSearchParams(queryString);
    query.set('page', String(page)); query.set('pageSize', String(pageSize));
    query.set('sortBy', 'createdAt'); query.set('sortOrder', 'desc');
    try { setData(await apiRequest(`users?${query}`, usersResponse)); setError(''); }
    catch (caught) { setError(caught instanceof ApiError ? caught.message : 'بارگذاری کاربران انجام نشد؛ دوباره تلاش کنید.'); }
  }, [page, pageSize, queryString]);
  useEffect(() => { setSearch(searchParams.get('search') ?? ''); }, [queryString, searchParams]);
  useEffect(() => { if (status === 'anonymous') router.replace('/login'); else if (user && user.role !== 'ADMIN') router.replace('/403'); }, [router, status, user]);
  useEffect(() => { if (user?.role === 'ADMIN') void load(); }, [load, user]);
  function updateQuery(key: string, value: string): void {
    const params = new URLSearchParams(queryString);
    if (value) params.set(key, value); else params.delete(key);
    if (key !== 'page') params.delete('page');
    router.replace(`/users${params.size ? `?${params.toString()}` : ''}`);
  }
  function openCreate(): void { setEditing(null); setFullName(''); setEmail(''); setRole('OPERATOR'); setPassword(''); setFormOpen(true); }
  function openEdit(item: UserDto): void { setEditing(item); setFullName(item.fullName); setEmail(item.email); setRole(item.role); setPassword(''); setFormOpen(true); }
  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (editing) {
        const payload = updateUserSchema.parse({ fullName, role, ...(password ? { password } : {}) });
        await apiRequest(`users/${encodeURIComponent(editing.id)}`, userSchema, { method: 'PATCH', body: JSON.stringify(payload) });
      } else {
        const payload = createUserSchema.parse({ fullName, email, role, password });
        await apiRequest('users', userSchema, { method: 'POST', body: JSON.stringify(payload) });
      }
      setFormOpen(false); await load();
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : 'اطلاعات واردشده معتبر نیست.'); }
    finally { setBusy(false); }
  }
  async function toggleActive(item: UserDto): Promise<void> {
    const action = item.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی';
    if (!window.confirm(`${action} حساب ${item.fullName}؟`)) return;
    try { await apiRequest(`users/${encodeURIComponent(item.id)}`, userSchema, { method: 'PATCH', body: JSON.stringify({ isActive: !item.isActive }) }); await load(); }
    catch (caught) { setError(caught instanceof ApiError ? caught.message : 'تغییر وضعیت انجام نشد؛ دوباره تلاش کنید.'); }
  }
  if (!user || user.role !== 'ADMIN') return <main className="shell"><section className="card"><p className="muted">در حال بررسی دسترسی…</p></section></main>;
  return <main className="shell"><section className="card users-card">
    <div className="toolbar"><div><div className="eyebrow">مدیریت دسترسی‌ها</div><h1>کاربران</h1></div><button className="primary" onClick={openCreate}>کاربر جدید</button></div>
    <div className="search-row"><form className="search-form" onSubmit={(event) => { event.preventDefault(); updateQuery('search', search.trim()); }}><input aria-label="جستجوی کاربران" placeholder="جستجو بر اساس نام یا ایمیل" value={search} onChange={(event) => setSearch(event.target.value)} /><button className="secondary">جستجو</button></form><select aria-label="فیلتر نقش" value={roleFilter} onChange={(event) => updateQuery('role', event.target.value)}><option value="">همه نقش‌ها</option><option value="ADMIN">مدیر</option><option value="ACCOUNTANT">حسابدار</option><option value="OPERATOR">اپراتور</option></select><select aria-label="فیلتر وضعیت" value={activeFilter} onChange={(event) => updateQuery('isActive', event.target.value)}><option value="">همه وضعیت‌ها</option><option value="true">فعال</option><option value="false">غیرفعال</option></select><button className="text-button" onClick={() => router.push('/')}>بازگشت</button></div>
    {error ? <p className="error" role="alert">{error}</p> : null}
    <div className="table-wrap"><table><thead><tr><th>نام</th><th>ایمیل</th><th>نقش</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>
      {data?.items.map((item) => <tr key={item.id}><td>{item.fullName}</td><td dir="ltr" className="email-cell">{item.email}</td><td><span className="badge">{item.role === 'ADMIN' ? 'مدیر' : item.role === 'ACCOUNTANT' ? 'حسابدار' : 'اپراتور'}</span></td><td>{item.isActive ? 'فعال' : 'غیرفعال'}</td><td className="row-actions"><button className="text-button" onClick={() => openEdit(item)}>ویرایش</button><button className="text-button" onClick={() => void toggleActive(item)}>{item.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}</button></td></tr>)}
      {data && data.items.length === 0 ? <tr><td colSpan={5} className="muted empty">کاربری پیدا نشد.</td></tr> : null}
    </tbody></table></div>
    {data ? <div className="pagination"><span className="muted">صفحه {data.meta.page} از {Math.max(1, data.meta.totalPages)} · {data.meta.total} کاربر</span><div className="actions"><button className="secondary" disabled={page <= 1} onClick={() => updateQuery('page', String(page - 1))}>قبلی</button><button className="secondary" disabled={page >= data.meta.totalPages} onClick={() => updateQuery('page', String(page + 1))}>بعدی</button></div></div> : null}
  </section>
  {formOpen ? <div className="overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><section className="dialog card" role="dialog" aria-modal="true" aria-labelledby="user-form-title"><h2 id="user-form-title">{editing ? 'ویرایش کاربر' : 'ایجاد کاربر'}</h2><form onSubmit={(event) => void save(event)} className="form">
    <label>نام کامل<input required value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
    {!editing ? <label>ایمیل<input type="email" dir="ltr" required value={email} onChange={(event) => setEmail(event.target.value)} /></label> : null}
    <label>نقش<select value={role} onChange={(event) => { const result = roleSchema.safeParse(event.target.value); if (result.success) setRole(result.data); }}><option value="ACCOUNTANT">حسابدار</option><option value="OPERATOR">اپراتور</option><option value="ADMIN">مدیر</option></select></label>
    <label>رمز عبور{editing ? ' (اختیاری)' : ''}<input type="password" dir="ltr" minLength={8} required={!editing} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
    <div className="actions"><button className="primary" disabled={busy}>{busy ? 'در حال ذخیره…' : 'ذخیره'}</button><button type="button" className="secondary" onClick={() => setFormOpen(false)}>انصراف</button></div>
  </form></section></div> : null}
  </main>;
}
