import { startTransition, useActionState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { Button } from '../components/ui/Button';
import { INPUT_CLASS } from '../components/ui/EntityForm';
import { Message } from '../components/ui/feedback';
import { signInAdmin, useAuth } from '../features/auth/useAuth';
import { errorMessage } from '../lib/errors';
import { supabase } from '../lib/supabase';

async function enter(_previous: string, formData: FormData): Promise<string> {
  try {
    await signInAdmin(String(formData.get('email')), String(formData.get('password')));
    return '';
  } catch (cause) {
    return errorMessage(cause);
  }
}

export function LoginPage() {
  const { isSignedIn } = useAuth();
  const location = useLocation();
  const [error, action, isPending] = useActionState(enter, '');
  const from = (location.state as { from?: string } | null)?.from ?? '/admin';

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  }

  if (isSignedIn) return <Navigate to={from} replace />;

  return (
    <div className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="text-center text-3xl text-gold">Administração</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          E-mail
          <input name="email" type="email" className={INPUT_CLASS} autoComplete="username" required />
        </label>
        <label className="block">
          Senha
          <input
            name="password"
            type="password"
            className={INPUT_CLASS}
            autoComplete="current-password"
            required
          />
        </label>
        <Button type="submit" className="w-full" disabled={!supabase || isPending}>
          {isPending ? 'Entrando…' : 'Entrar'}
        </Button>
        {error && <Message tone="error">{error}</Message>}
      </form>
      <p className="text-center text-sm text-muted">
        Quer só votar?{' '}
        <Link to="/votar" className="underline">
          Entre com nome e código
        </Link>
      </p>
    </div>
  );
}
