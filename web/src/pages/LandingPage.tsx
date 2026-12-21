import { Link } from 'react-router-dom';

import { ChristmasFrame } from '@/components/ChristmasFrame';

export function LandingPage() {
  return (
    <ChristmasFrame>
      <main className="center-page landing">
        <h1>Найкращий різдвяний образ</h1>
        <div className="button-row">
          <Link className="button" to="/vote">Голосувати</Link>
          <Link className="button secondary" to="/present">Стейдж</Link>
          <Link className="button secondary" to="/admin">Адмінпанель</Link>
        </div>
      </main>
    </ChristmasFrame>
  );
}
