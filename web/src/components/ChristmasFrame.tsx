import type { ReactNode } from 'react';

export function ChristmasFrame({ children, className = '', actions }: {
  children: ReactNode;
  className?: string;
  actions?: ReactNode;
}) {
  return (
    <div className={`christmas-frame ${className}`}>
      <div className="ornament" aria-hidden="true" />
      <header className="brand-bar">
        <div className="brand">d<span>.</span>youth <span aria-hidden="true">✶</span> Різдво</div>
        {actions && <div className="brand-actions">{actions}</div>}
      </header>
      {children}
      <div className="ornament" aria-hidden="true" />
    </div>
  );
}
