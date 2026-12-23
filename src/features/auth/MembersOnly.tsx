import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Loading, Message } from '../../components/ui/feedback';
import { OscarIcon } from '../../components/ui/OscarIcon';
import { errorMessage } from '../../lib/errors';
import { useSettings } from '../settings/useSettings';
import { CodeLoginForm } from './CodeLoginForm';
import { signOut, useAuth } from './useAuth';

/** Só mostra o conteúdo a quem entrou com o código de acesso, ou ao admin. O banco confere de novo. */
export function MembersOnly({ children, showSignOut }: { children: ReactNode; showSignOut: boolean }) {
  const { isLoading, voter, isAdmin, error } = useAuth();
  const { settings } = useSettings();

  if (isLoading) return <Loading />;
  if (error) return <Message tone="error">{errorMessage(error)}</Message>;
  if (!voter && !isAdmin) {
    return (
      <div className="mx-auto max-w-xl space-y-6 px-6 py-10">
        <div className="space-y-3 text-center">
          <OscarIcon className="mx-auto h-24 w-auto" />
          <p className="font-display text-xl text-gold">{settings.site_name}</p>
          <h1 className="text-4xl">Quem é você?</h1>
          <p className="text-muted">Escolha o seu nome e digite o seu código.</p>
        </div>
        <CodeLoginForm submitLabel="Entrar" />
        <p className="text-center text-sm text-muted">
          <Link to="/entrar" className="underline">
            Sou admin
          </Link>
        </p>
      </div>
    );
  }
  return (
    <>
      {showSignOut && voter && (
        <p className="px-6 pt-3 text-right text-sm text-muted">
          {voter.display_name} ·{' '}
          <button type="button" className="underline" onClick={signOut}>
            sair
          </button>
        </p>
      )}
      {children}
    </>
  );
}
