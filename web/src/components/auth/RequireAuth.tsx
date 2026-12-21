import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';

import { ChristmasFrame } from '@/components/ChristmasFrame';
import { api } from '@/lib/api';

export function RequireAuth({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<'pending' | 'ok' | 'no'>('pending');

  useEffect(() => {
    let active = true;
    api.auth.me()
      .then(() => { if (active) setStatus('ok'); })
      .catch(() => { if (active) setStatus('no'); });
    return () => { active = false; };
  }, []);

  if (status === 'pending') {
    return <ChristmasFrame><main className="center-page" role="status">Завантаження…</main></ChristmasFrame>;
  }
  return status === 'ok' ? <>{children}</> : <Navigate to="/login" replace />;
}
