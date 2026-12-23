import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import type { Candidate, DisplaySettings, RankedCandidate, TelegramVoter } from '@shared/types';
import { ChristmasFrame } from '@/components/ChristmasFrame';
import { Modal } from '@/components/Modal';
import { ApiError, api } from '@/lib/api';
import { useLivePoll } from '@/lib/socket';

const displayFields = [
  { field: 'showRanking', label: 'Показувати рейтинг' },
  { field: 'showQr', label: 'Показувати QR для голосування' },
] as const;

const eventTime = new Intl.DateTimeFormat('uk-UA', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Kyiv',
});

function CandidateNameFields({ candidate }: { candidate?: Candidate }) {
  return <>
    <label>Ім’я<input name="firstName" defaultValue={candidate?.firstName} maxLength={60} required /></label>
    <label>Прізвище<input name="lastName" defaultValue={candidate?.lastName} maxLength={60} required /></label>
  </>;
}

function RemoveCandidateModal({ candidate, close, removed }: {
  candidate: Candidate;
  close: () => void;
  removed: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function confirm() {
    setPending(true);
    setError(false);
    try {
      await api.admin.removeCandidate(candidate.id);
      removed();
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal title="Видалити учасника?" onClose={close}>
      <p>{candidate.firstName} {candidate.lastName} зникне зі списку й рейтингу. Ті, хто вже проголосував за цього учасника, зможуть обрати іншого.</p>
      {error && <p className="error" role="alert">Не вдалося видалити учасника. Спробуй ще раз.</p>}
      <div className="button-row">
        <button className="button secondary" type="button" onClick={close} disabled={pending}>Скасувати</button>
        <button className="button danger" type="button" onClick={confirm} disabled={pending}>
          {pending ? 'Видаляємо…' : 'Так, видалити'}
        </button>
      </div>
    </Modal>
  );
}

function EditCandidateModal({ candidate, close, saved }: {
  candidate: Candidate;
  close: () => void;
  saved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const firstName = String(fields.get('firstName')).trim();
    const lastName = String(fields.get('lastName')).trim();
    if (!firstName || !lastName) {
      setError('Введи ім’я та прізвище.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.admin.renameCandidate(candidate.id, firstName, lastName);
      saved();
    } catch {
      setError('Не вдалося зберегти зміни. Спробуй ще раз.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Редагувати учасника" onClose={close}>
      <form className="edit-form" onSubmit={rename}>
        <CandidateNameFields candidate={candidate} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button" disabled={saving}>{saving ? 'Зберігаємо…' : 'Зберегти'}</button>
      </form>
    </Modal>
  );
}

function VotersModal({ candidate, close }: { candidate: RankedCandidate; close: () => void }) {
  const [voters, setVoters] = useState<TelegramVoter[]>(null);
  const [error, setError] = useState(false);
  const pending = useRef<AbortController>();
  const refresh = useCallback(() => {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    api.admin.voters(candidate.id, request.signal).then(next => {
      if (request.signal.aborted) return;
      setVoters(next);
      setError(false);
    }).catch(() => { if (!request.signal.aborted) setError(true); });
  }, [candidate.id]);

  useEffect(() => {
    refresh();
    return () => pending.current?.abort();
  }, [refresh]);
  useLivePoll(refresh);

  return (
    <Modal title={`Голоси за ${candidate.firstName} ${candidate.lastName}`} onClose={close}>
      {error && <p className="error" role="alert">Не вдалося завантажити голоси.</p>}
      {!voters && !error && <p role="status">Завантаження…</p>}
      {voters?.length === 0 && <p className="muted">Поки немає голосів.</p>}
      {voters?.length > 0 && (
        <ul className="voter-list">
          {voters.map(voter => (
            <li key={voter.telegramId}>
              <div>
                <strong>{voter.firstName} {voter.lastName}</strong>
                <div className="muted">{voter.username && `@${voter.username} · `}ID {voter.telegramId}</div>
              </div>
              <time dateTime={voter.votedAt}>{eventTime.format(new Date(voter.votedAt))}</time>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export function AdminPage() {
  const navigate = useNavigate();
  const [candidates, setCandidates] = useState<RankedCandidate[]>(null);
  const [settings, setSettings] = useState<DisplaySettings>(null);
  const [openCandidateId, setOpenCandidateId] = useState<string>(null);
  const [editing, setEditing] = useState<Candidate>(null);
  const [removing, setRemoving] = useState<Candidate>(null);
  const [loadError, setLoadError] = useState(false);
  const [formError, setFormError] = useState('');
  const [displayError, setDisplayError] = useState('');
  const [adding, setAdding] = useState(false);
  const [savingDisplay, setSavingDisplay] = useState(false);
  const [query, setQuery] = useState('');
  const pending = useRef<AbortController>();
  const refresh = useCallback(() => {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    Promise.all([api.admin.candidates(request.signal), api.admin.display(request.signal)])
      .then(([list, display]) => {
        if (request.signal.aborted) return;
        setCandidates(list);
        setSettings(display);
        setLoadError(false);
      })
      .catch(error => {
        if (request.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) navigate('/login', { replace: true });
        else setLoadError(true);
      });
  }, [navigate]);

  useEffect(() => {
    refresh();
    const interval = window.setInterval(refresh, 15_000);
    return () => {
      pending.current?.abort();
      window.clearInterval(interval);
    };
  }, [refresh]);
  useLivePoll(refresh);

  async function addCandidate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const firstName = String(values.get('firstName')).trim();
    const lastName = String(values.get('lastName')).trim();
    if (!firstName || !lastName) {
      setFormError('Введи ім’я та прізвище.');
      return;
    }
    setAdding(true);
    setFormError('');
    try {
      await api.admin.addCandidate(firstName, lastName);
      form.reset();
      refresh();
    } catch {
      setFormError('Не вдалося додати учасника. Спробуй ще раз.');
    } finally {
      setAdding(false);
    }
  }

  async function changeDisplay(change: Partial<DisplaySettings>, save: () => Promise<DisplaySettings>) {
    const previous = settings;
    pending.current?.abort();
    setSettings({ ...previous, ...change });
    setSavingDisplay(true);
    setDisplayError('');
    try {
      const updated = await save();
      pending.current?.abort();
      setSettings(updated);
      refresh();
    } catch {
      setSettings(previous);
      setDisplayError('Не вдалося оновити стейдж.');
    } finally {
      setSavingDisplay(false);
    }
  }

  async function logout() {
    try {
      await api.auth.logout();
      navigate('/login', { replace: true });
    } catch {
      setLoadError(true);
    }
  }

  const normalizedQuery = query.trim().toLocaleLowerCase('uk');
  const openCandidate = candidates?.find(candidate => candidate.id === openCandidateId);
  const filtered = candidates?.filter(({ firstName, lastName }) =>
    [`${firstName} ${lastName}`, `${lastName} ${firstName}`].some(name => name.toLocaleLowerCase('uk').includes(normalizedQuery)));

  return (
    <ChristmasFrame actions={<>
      <Link className="button secondary compact" to="/present" target="_blank" rel="noreferrer">Стейдж ↗</Link>
      <button className="button secondary compact" type="button" onClick={logout}>Вийти</button>
    </>}>
      <main className="admin-page">
        <h1>Панель ведучого</h1>
        {loadError && <p className="error" role="alert">Не вдалося оновити дані.</p>}
        <div className="admin-controls">
          <section className="panel admin-panel" aria-labelledby="display-heading">
            <h2 id="display-heading">Стейдж</h2>
            {displayFields.map(({ field, label }) => (
              <label className="toggle-row" key={field}>
                <span>{label}</span>
                <input type="checkbox" role="switch" checked={settings?.[field] ?? false}
                  disabled={!settings || savingDisplay} onChange={event => {
                    const visible = event.target.checked;
                    changeDisplay({ [field]: visible }, () => api.admin.setDisplay(field, visible));
                  }} />
              </label>
            ))}
            <label className="toggle-row">
              <span>Скільки учасників показувати</span>
              <select className="ranking-select" value={settings?.rankingLimit ?? 5}
                disabled={!settings || savingDisplay} onChange={event => {
                  const rankingLimit = event.target.value === '3' ? 3 : 5;
                  changeDisplay({ rankingLimit }, () => api.admin.setRankingLimit(rankingLimit));
                }}>
                <option value={3}>Топ-3</option>
                <option value={5}>Топ-5</option>
              </select>
            </label>
            {displayError && <p className="error" role="alert">{displayError}</p>}
          </section>
          <section className="panel admin-panel" aria-labelledby="add-heading">
            <h2 id="add-heading">Додати учасника</h2>
            <form className="add-form" onSubmit={addCandidate}>
              <CandidateNameFields />
              <button className="button" disabled={adding}>{adding ? 'Додаємо…' : 'Додати'}</button>
            </form>
            {formError && <p className="error" role="alert">{formError}</p>}
          </section>
        </div>

        <section className="panel admin-panel roster" aria-labelledby="roster-heading">
          <div className="section-heading">
            <h2 id="roster-heading">Учасники{candidates && <span className="muted"> · {candidates.length}</span>}</h2>
            <input type="search" placeholder="Пошук за ім’ям" aria-label="Знайти учасника"
              value={query} onChange={event => setQuery(event.target.value)} />
          </div>
          {!candidates && !loadError && <p role="status">Завантаження…</p>}
          {filtered?.length === 0 && <p className="muted">Учасників не знайдено.</p>}
          {!!filtered?.length && (
            <table>
              <thead><tr><th scope="col">Учасник</th><th scope="col">Голосів</th><th scope="col">Дії</th></tr></thead>
              <tbody>
                {filtered.map(candidate => (
                  <tr key={candidate.id}>
                    <td><button className="text-button" type="button" onClick={() => setOpenCandidateId(candidate.id)}>
                      {candidate.firstName} {candidate.lastName}
                    </button></td>
                    <td><strong className="gold">{candidate.votes}</strong></td>
                    <td><div className="roster-actions">
                      <button className="button secondary compact" type="button" onClick={() => setEditing(candidate)}
                        aria-label={`Редагувати · ${candidate.firstName} ${candidate.lastName}`}>Редагувати</button>
                      <button className="button secondary compact" type="button" onClick={() => setRemoving(candidate)}
                        aria-label={`Видалити · ${candidate.firstName} ${candidate.lastName}`}>Видалити</button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
      {openCandidate && <VotersModal candidate={openCandidate} close={() => setOpenCandidateId(null)} />}
      {editing && <EditCandidateModal candidate={editing} close={() => setEditing(null)} saved={() => {
        setEditing(null);
        refresh();
      }} />}
      {removing && <RemoveCandidateModal candidate={removing} close={() => setRemoving(null)} removed={() => {
        setRemoving(null);
        refresh();
      }} />}
    </ChristmasFrame>
  );
}
