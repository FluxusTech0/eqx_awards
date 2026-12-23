import { useQuery, useQueryClient } from '@tanstack/react-query';
import { startTransition, useActionState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { INPUT_CLASS } from '../../components/ui/EntityForm';
import { Loading, Message } from '../../components/ui/feedback';
import { errorMessage } from '../../lib/errors';
import { requireSupabase } from '../../lib/supabase';
import { signInVoter } from './useAuth';

async function fetchVoters() {
  const { data, error } = await requireSupabase().rpc('list_voters');
  if (error) throw error;
  return data;
}

export function CodeLoginForm({ submitLabel = 'Entrar e votar' }: { submitLabel?: string }) {
  const queryClient = useQueryClient();
  const voters = useQuery({ queryKey: ['voters'], queryFn: fetchVoters });

  async function enter(_previous: string, formData: FormData): Promise<string> {
    try {
      await signInVoter(String(formData.get('participant')), String(formData.get('code')));
      await queryClient.invalidateQueries({ queryKey: ['account'] });
      return '';
    } catch (cause) {
      return errorMessage(cause);
    }
  }

  const [error, action, isPending] = useActionState(enter, '');

  // onSubmit em vez de action={}: o nome escolhido continua lá se o código estiver errado.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  }

  if (voters.error) return <Message tone="error">{errorMessage(voters.error)}</Message>;
  if (!voters.data) return <Loading />;
  if (voters.data.length === 0) return <Message>Os códigos de acesso ainda não foram gerados.</Message>;

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-sm space-y-4">
      <label className="block">
        Seu nome
        <select name="participant" className={INPUT_CLASS} required>
          <option value="">Escolha…</option>
          {voters.data.map((voter) => (
            <option key={voter.id} value={voter.id}>
              {voter.display_name}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        Seu código
        <input
          name="code"
          className={`${INPUT_CLASS} uppercase tracking-widest`}
          placeholder="XXXX-XXXX"
          autoComplete="off"
          required
        />
      </label>
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? 'Entrando…' : submitLabel}
      </Button>
      {error && <Message tone="error">{error}</Message>}
    </form>
  );
}
