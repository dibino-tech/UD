import Link from 'next/link';
export default function ForbiddenPage(): React.JSX.Element { return <main className="shell"><section className="card"><h1>دسترسی ندارید</h1><p className="muted">این بخش برای نقش کاربری شما فعال نیست.</p><Link href="/">بازگشت به خانه</Link></section></main>; }
