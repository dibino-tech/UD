'use client';

import { useEffect, useState } from 'react';
import { bootstrapSession } from './api';
import { useAuthStore } from './auth-store';

export function AuthProvider({ children }: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  const [ready, setReady] = useState(false);
  const setUnknown = useAuthStore((state) => state.setUnknown);
  useEffect(() => {
    setUnknown();
    void bootstrapSession().finally(() => setReady(true));
  }, [setUnknown]);
  return <>{ready ? children : <main className="shell"><section className="card"><p className="muted">در حال بررسی نشست…</p></section></main>}</>;
}
