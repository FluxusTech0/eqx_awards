import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { ADMIN_SECTIONS } from '../../app/adminSections';
import { errorMessage } from '../../lib/errors';
import { Loading, Message } from './feedback';

interface Query {
  isLoading: boolean;
  error: unknown;
  data: unknown;
}

interface Props {
  title: string;
  queries: Query[];
  children: () => ReactNode;
}

/** Título, carregamento e erro comuns das telas do admin. */
export function PageShell({ title, queries, children }: Props) {
  const failed = queries.find((query) => query.error);
  const ready = queries.every((query) => query.data !== undefined);
  const path = useLocation().pathname.replace(/^\/admin\/?/, '');
  const index = ADMIN_SECTIONS.findIndex((section) => section.path === path);
  const section = ADMIN_SECTIONS[index];
  const next = index > 0 ? ADMIN_SECTIONS[index + 1] : undefined;

  return (
    <div className="max-w-5xl space-y-6">
      <header className="border-b border-white/10 pb-4">
        <h1 className="text-2xl text-gold">{title}</h1>
        {section && <p className="mt-2 text-muted">{section.help}</p>}
      </header>
      {failed ? (
        <Message tone="error">{errorMessage(failed.error)}</Message>
      ) : ready ? (
        children()
      ) : (
        <Loading />
      )}
      {next && (
        <p className="flex justify-end border-t border-white/10 pt-4">
          <Link to={`/admin/${next.path}`} className="flex items-center gap-2 text-gold hover:underline">
            Próximo passo: {next.label}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </p>
      )}
    </div>
  );
}
