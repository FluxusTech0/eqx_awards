import { useQueryClient } from '@tanstack/react-query';
import { startTransition, useActionState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button';
import { INPUT_CLASS } from '../../components/ui/EntityForm';
import { Loading, Message } from '../../components/ui/feedback';
import { useRows } from '../../lib/crud';
import { errorMessage } from '../../lib/errors';
import { linkAdminAsVoter } from './useAuth';

/** O admin já provou quem é pelo e-mail e senha: basta dizer qual participante ele é. */
export function AdminVoterPicker() {
  const queryClient = useQueryClient();
  const participants = useRows('participants', 'display_name');

  async function enter(_previous: string, formData: FormData): Promise<string> {
    try {
      await linkAdminAsVoter(String(formData.get('participant')));
      await Promise.all(
        ['account', 'participants', 'voters'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      );
      return '';
    } catch (cause) {
      return errorMessage(cause);
    }
  }

  const [error, action, isPending] = useActionState(enter, '');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  }

  if (participants.error) return <Message tone="error">{errorMessage(participants.error)}</Message>;
  if (!participants.data) return <Loading />;
  const voters = participants.data.filter((p) => p.can_vote);
  if (voters.length === 0) {
    return (
      <Message>
        Para votar, cadastre seu nome em{' '}
        <Link to="/admin/participantes" className="text-gold underline">
          Admin › Participantes
        </Link>
        .
      </Message>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-sm space-y-4">
      <label className="block">
        Você é admin. Qual participante é você?
        <select name="participant" className={INPUT_CLASS} required>
          <option value="">Escolha o seu nome…</option>
          {voters.map((p) => (
            <option key={p.id} value={p.id}>
              {p.display_name}
            </option>
          ))}
        </select>
      </label>
      <p className="text-sm text-muted">
        Não precisa digitar código. Se esse nome já tinha um código, ele deixa de funcionar para novas entradas.
      </p>
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? 'Entrando…' : 'Votar'}
      </Button>
      {error && <Message tone="error">{error}</Message>}
    </form>
  );
}
