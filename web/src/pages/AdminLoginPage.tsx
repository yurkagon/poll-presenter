import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { ChristmasFrame } from '@/components/ChristmasFrame';
import { ApiError, api } from '@/lib/api';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api.auth.login(String(data.get('nickname')).trim(), String(data.get('password')));
      navigate('/admin', { replace: true });
    } catch (error) {
      setError(error instanceof ApiError && error.status === 401
        ? 'Неправильний логін або пароль.'
        : 'Не вдалося увійти. Спробуй ще раз.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ChristmasFrame>
      <main className="center-page">
        <form className="panel login-form" onSubmit={submit}>
          <h1>Вхід для адміна</h1>
          <label>Логін<input name="nickname" autoComplete="username" required /></label>
          <label>Пароль<input name="password" type="password" autoComplete="current-password" required /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button" disabled={busy}>{busy ? 'Входимо…' : 'Увійти'}</button>
        </form>
      </main>
    </ChristmasFrame>
  );
}
