import type { ReactNode } from 'react';

export function Loading() {
  return (
    <p role="status" className="p-8 text-center text-muted">
      Carregando…
    </p>
  );
}

const TONES = {
  error: 'border-red-500/40 text-red-300',
  success: 'border-emerald-500/40 text-emerald-300',
  info: 'border-gold/40 text-muted',
};

export function Message({ tone = 'info', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-lg border p-3 ${TONES[tone]}`}>
      {children}
    </p>
  );
}
