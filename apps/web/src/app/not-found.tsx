import Link from 'next/link';
export default function NotFound(): React.JSX.Element { return <main className="shell"><section className="card"><div className="eyebrow">صفحه پیدا نشد</div><h1>این نشانی در دسترس نیست</h1><p className="muted">ممکن است نشانی تغییر کرده باشد.</p><Link className="primary link-button" href="/">بازگشت به خانه</Link></section></main>; }
