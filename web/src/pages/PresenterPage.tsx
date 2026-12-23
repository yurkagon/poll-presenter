import { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'react-qr-code';

import type { StageSnapshot } from '@shared/types';
import { ChristmasFrame } from '@/components/ChristmasFrame';
import { api } from '@/lib/api';
import { useLivePoll } from '@/lib/socket';

export function PresenterPage() {
  const [snapshot, setSnapshot] = useState<StageSnapshot>(null);
  const [error, setError] = useState(false);
  const pending = useRef<AbortController>();
  const refresh = useCallback(() => {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    api.stage(request.signal).then(next => {
      if (request.signal.aborted) return;
      setSnapshot(next);
      setError(false);
    }).catch(() => {
      if (!request.signal.aborted) setError(true);
    });
  }, []);

  useEffect(() => {
    refresh();
    const interval = window.setInterval(refresh, 15_000);
    return () => {
      pending.current?.abort();
      window.clearInterval(interval);
    };
  }, [refresh]);
  useLivePoll(refresh);

  const showRanking = snapshot?.showRanking;
  const showQr = snapshot?.showQr;
  return (
    <ChristmasFrame className="stage">
      <main className="stage-main">
        <h1>Найкращий<br className="stage-title-break" /> різдвяний образ</h1>
        {!snapshot && !error && <p role="status">Завантаження…</p>}
        {error && <p className="error" role="status">Оновлення недоступне. Відновлюємо зв’язок…</p>}
        {snapshot && (showRanking || showQr) && (
          <div className={`stage-content ${showRanking && showQr ? 'stage-content--split' : ''}`}>
            {showRanking && (
              <section className="stage-ranking" aria-label={`Топ-${snapshot.rankingLimit} голосування`}>
                {snapshot.top.length === 0 ? <p className="stage-empty">Поки немає голосів</p> : (
                  <ol className="rank-list">
                    {snapshot.top.map((candidate, index) => (
                      <li key={candidate.id} className={index === 0 ? 'rank-leader' : undefined}>
                        <span className="rank-position">{index + 1}</span>
                        <span className="rank-name">{candidate.firstName} {candidate.lastName}</span>
                        <strong className="rank-votes" aria-label={`Голосів: ${candidate.votes}`}>{candidate.votes}</strong>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}
            {showQr && (
              <section className="stage-join" aria-label="Посилання на голосування">
                {snapshot.joinUrl ? (
                  <>
                    <a className="stage-qr" href={snapshot.joinUrl} aria-label="Голосувати в Telegram">
                      <QRCode value={snapshot.joinUrl} size={320} title="Голосувати в Telegram" />
                    </a>
                    <p>Скануй і голосуй у Telegram</p>
                  </>
                ) : <p className="stage-empty">Telegram ще не підключено</p>}
              </section>
            )}
          </div>
        )}
      </main>
    </ChristmasFrame>
  );
}
