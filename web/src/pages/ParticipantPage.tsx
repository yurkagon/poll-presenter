import { useCallback, useEffect, useRef, useState } from 'react';

import type { Candidate, MiniAppSnapshot } from '@shared/types';
import { ChristmasFrame } from '@/components/ChristmasFrame';
import { Modal } from '@/components/Modal';
import { ApiError, api } from '@/lib/api';
import { loadTelegramWebApp, telegramWebApp } from '@/lib/telegram';

function Invitation({ candidate, close }: { candidate: Candidate; close: () => void }) {
  const name = `${candidate.firstName} ${candidate.lastName}`;
  const file = `/api/candidates/${candidate.id}/story.png?v=${encodeURIComponent(name)}`;
  const telegram = telegramWebApp();
  const nativeDownload = telegram?.downloadFile && telegram.isVersionAtLeast('8.0');
  const [url, setUrl] = useState('');
  const [linkError, setLinkError] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const linkInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const request = new AbortController();
    api.invitation(candidate.id, request.signal)
      .then(({ url }) => { if (!request.signal.aborted) setUrl(url); })
      .catch(() => { if (!request.signal.aborted) setLinkError(true); });
    return () => request.abort();
  }, [candidate.id]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus('Посилання скопійовано.');
    } catch {
      linkInput.current?.focus();
      linkInput.current?.select();
      setCopyStatus('Посилання виділено. Скопіюй його вручну.');
    }
  }

  const shareUrl = 'https://t.me/share/url?' + new URLSearchParams({
    url, text: `Голосуйте за мене — ${name}`,
  });

  return (
    <Modal title={`QR для сторіс · ${name}`} onClose={close}>
      <img className="story-preview" src={file} alt={`Голосуйте за мене — ${name}`} width={270} height={480} />
      {nativeDownload ? (
        <button className="button" type="button" onClick={() => telegram.downloadFile({
          url: new URL(`${file}&download=1`, window.location.origin).href,
          file_name: 'rizdvianyi-obraz.png',
        })}>Завантажити картинку</button>
      ) : (
        <a className="button" href={`${file}&download=1`} download="rizdvianyi-obraz.png">Завантажити картинку</a>
      )}
      {linkError && <p className="error" role="alert">Не вдалося завантажити посилання.</p>}
      {!url && !linkError && <p role="status">Завантажуємо посилання…</p>}
      {url && (
        <div className="invitation-link">
          <label>
            Посилання для голосування
            <input ref={linkInput} type="url" value={url} readOnly />
          </label>
          <div className="button-row">
            <button className="button secondary" type="button" onClick={copyLink}>Скопіювати</button>
            <a className="button secondary" href={shareUrl} target="_blank" rel="noreferrer"
              onClick={event => {
                if (!telegram?.openTelegramLink) return;
                event.preventDefault();
                telegram.openTelegramLink(shareUrl);
              }}>Надіслати в Telegram</a>
          </div>
          {copyStatus && <p className="muted" role="status">{copyStatus}</p>}
        </div>
      )}
    </Modal>
  );
}

export function ParticipantPage() {
  const [initData, setInitData] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<MiniAppSnapshot>(null);
  const [joinUrl, setJoinUrl] = useState<string>(null);
  const [joinLoaded, setJoinLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(null);
  const [invitationId, setInvitationId] = useState<string>(null);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [voting, setVoting] = useState(false);
  const [changingVote, setChangingVote] = useState(false);
  const [query, setQuery] = useState('');
  const voteVersion = useRef(0);

  useEffect(() => {
    let active = true;
    loadTelegramWebApp().then(telegram => {
      if (active) setInitData(telegram?.initData || '');
    });
    return () => { active = false; };
  }, []);

  const load = useCallback(async (signal?: AbortSignal) => {
    const version = voteVersion.current;
    const next = await api.miniApp(initData, signal);
    if (!signal?.aborted && version === voteVersion.current) {
      setSnapshot(next);
    }
    return next;
  }, [initData]);

  useEffect(() => {
    if (initData === null) return;
    const request = new AbortController();
    const telegram = telegramWebApp();
    if (initData) {
      telegram.ready();
      telegram.expand();
      if (telegram.isVersionAtLeast('6.9')) {
        telegram.setHeaderColor('#1b1b1d');
        telegram.setBackgroundColor('#1b1b1d');
      }
      let hydrated = false;
      let inFlight = false;
      let expired = false;
      async function refresh() {
        if (inFlight || expired || document.hidden) return;
        inFlight = true;
        try {
          const next = await load(request.signal);
          if (!request.signal.aborted && !hydrated) {
            hydrated = true;
            setLoadError(false);
            setError('');
            if (!next.votedForId) setSelectedId(next.invitedCandidateId);
          }
        } catch (error) {
          if (request.signal.aborted) return;
          expired = error instanceof ApiError && error.status === 401;
          if (expired || !hydrated) {
            setLoadError(true);
            setError(expired
              ? 'Сеанс завершився. Відкрий голосування з Telegram ще раз.'
              : 'Не вдалося завантажити голосування. Оновлюємо…');
          }
        } finally {
          inFlight = false;
        }
      }
      refresh();
      const interval = window.setInterval(refresh, 3000);
      document.addEventListener('visibilitychange', refresh);
      return () => {
        request.abort();
        window.clearInterval(interval);
        document.removeEventListener('visibilitychange', refresh);
      };
    } else {
      api.joinLink(request.signal).then(({ url }) => {
        if (request.signal.aborted) return;
        setJoinUrl(url);
        setJoinLoaded(true);
      }).catch(() => { if (!request.signal.aborted) setError('Не вдалося завантажити посилання.'); });
    }
    return () => request.abort();
  }, [initData, load]);

  const selected = snapshot?.candidates.find(candidate => candidate.id === selectedId);
  const votedFor = snapshot?.candidates.find(candidate => candidate.id === snapshot.votedForId);
  const invitation = snapshot?.candidates.find(candidate => candidate.id === invitationId);
  const hasVoted = Boolean(snapshot?.votedForId);
  const canChoose = !hasVoted || changingVote;

  async function confirmVote() {
    if (!selected || voting || !canChoose) return;
    setVoting(true);
    setError('');
    try {
      const result = await api.vote(initData, selected.id);
      voteVersion.current += 1;
      setSnapshot(previous => ({ ...previous, votedForId: result.votedForId }));
      setSelectedId(null);
      setChangingVote(false);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setError('Сеанс завершився. Відкрий голосування з Telegram ще раз.');
      } else if (error instanceof ApiError && error.status === 404) {
        await load().catch(() => null);
        setSelectedId(null);
        setError('Цього учасника знято з голосування. Обери когось зі списку.');
      } else {
        setError('Не вдалося підтвердити голос. Спробуй ще раз.');
      }
    } finally {
      setVoting(false);
    }
  }

  const filter = query.trim().toLocaleLowerCase('uk');
  const visible = snapshot?.candidates.filter(({ firstName, lastName }) =>
    [`${firstName} ${lastName}`, `${lastName} ${firstName}`].some(name => name.toLocaleLowerCase('uk').includes(filter)));

  return (
    <ChristmasFrame className="phone-frame">
      <main className="phone-page">
        <h1>Найкращий різдвяний образ</h1>
        {initData === '' && (
          <div className="panel phone-panel">
            <p>{joinLoaded && !joinUrl ? 'Telegram ще не підключено.' : 'Відкрий голосування в Telegram.'}</p>
            {joinUrl && <a className="button" href={joinUrl}>Відкрити Telegram</a>}
          </div>
        )}
        {!snapshot && initData !== '' && !loadError && <p role="status">Завантаження…</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {hasVoted && (
          <div className="panel phone-panel voted" role="status">
            <strong>Голос зараховано</strong>
            <p>{votedFor ? `${votedFor.firstName} ${votedFor.lastName}` : 'Учасника знято з голосування.'}</p>
            {!changingVote && <button className="button secondary" type="button" onClick={() => {
              setQuery('');
              setChangingVote(true);
            }}>Переголосувати</button>}
          </div>
        )}
        {selected && canChoose ? (
          <section className="panel phone-panel vote-confirm" aria-labelledby="confirm-heading">
            <h2 id="confirm-heading">{selected.firstName} {selected.lastName}</h2>
            <p>{hasVoted ? 'Новий голос замінить попередній.' : 'Підтвердь свій голос за цей образ.'}</p>
            <button className="button" type="button" disabled={voting} onClick={confirmVote}>
              {voting ? 'Зараховуємо…' : hasVoted ? 'Підтвердити новий голос' : 'Підтвердити голос'}
            </button>
            <button className="button secondary" type="button" disabled={voting} onClick={() => setSelectedId(null)}>
              До списку учасників
            </button>
          </section>
        ) : snapshot && (
          <section className="candidate-section" aria-labelledby="candidates-heading">
            <h2 id="candidates-heading">{canChoose ? 'За кого голосуєш?' : 'Знайди себе, щоб поширити QR'}</h2>
            {changingVote && <button className="button secondary" type="button" onClick={() => {
              setChangingVote(false);
              setSelectedId(null);
            }}>Скасувати переголосування</button>}
            <input type="search" placeholder="Ім’я або прізвище" aria-label="Знайти учасника"
              value={query} onChange={event => setQuery(event.target.value)} />
            {visible.length === 0 && <p className="muted">Учасників не знайдено.</p>}
            <ul className="candidate-list">
              {visible.map(candidate => (
                <li className="panel candidate-card" key={candidate.id}>
                  {!canChoose || candidate.id === snapshot.votedForId
                    ? <span className="candidate-name">{candidate.firstName} {candidate.lastName}</span>
                    : <button className="text-button candidate-name" type="button" onClick={() => setSelectedId(candidate.id)}>
                      {candidate.firstName} {candidate.lastName}
                    </button>}
                  <button className="button secondary compact" type="button" onClick={() => setInvitationId(candidate.id)}
                    aria-label={`QR для сторіс · ${candidate.firstName} ${candidate.lastName}`}>QR</button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      {invitation && <Invitation candidate={invitation} close={() => setInvitationId(null)} />}
    </ChristmasFrame>
  );
}
