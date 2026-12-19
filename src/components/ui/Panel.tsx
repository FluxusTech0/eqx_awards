import type { ReactNode } from 'react';

interface Props {
  title: string;
  description?: string;
  children: ReactNode;
}

/** Bloco de uma tela do admin: título, explicação e conteúdo. */
export function Panel({ title, description, children }: Props) {
  return (
    <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5">
      <header>
        <h2 className="text-lg text-gold">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </header>
      {children}
    </section>
  );
}
