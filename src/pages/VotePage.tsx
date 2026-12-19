import { Loading, Message } from '../components/ui/feedback';
import { AdminVoterPicker } from '../features/auth/AdminVoterPicker';
import { CodeLoginForm } from '../features/auth/CodeLoginForm';
import { signOut, useAuth } from '../features/auth/useAuth';
import { formatPeriod } from '../features/home/formatPeriod';
import { useSettings } from '../features/settings/useSettings';
import { Ballot } from '../features/voting/Ballot';
import { votingState } from '../features/voting/rules';
import { useBallot } from '../features/voting/useBallot';
import { useRows } from '../lib/crud';
import type { EventsRow } from '../lib/database.types';
import { errorMessage } from '../lib/errors';
import { supabase } from '../lib/supabase';

const STATE_MESSAGES = {
  not_open: 'A votação ainda não abriu.',
  scheduled: 'A votação abre em breve.',
  ended: 'A votação está encerrada. Os vencedores serão revelados na cerimônia.',
};

function OpenBallot({ event, userId }: { event: EventsRow; userId: string }) {
  const ballot = useBallot(event.id, userId);

  if (ballot.error) return <Message tone="error">{errorMessage(ballot.error)}</Message>;
  if (!ballot.data) return <Loading />;
  if (ballot.data.categories.length === 0) return <Message>Ainda não há indicados.</Message>;

  return (
    <Ballot
      categories={ballot.data.categories}
      saved={ballot.data.saved}
      allowChange={event.allow_vote_change}
      onSaved={ballot.refetch}
    />
  );
}

function VoteContent() {
  const { isLoading, userId, voter, isAdmin, error } = useAuth();
  const { settings } = useSettings();
  const events = useRows('events', 'year');

  if (isLoading) return <Loading />;
  if (error) return <Message tone="error">{errorMessage(error)}</Message>;
  if (!userId || !voter) return isAdmin ? <AdminVoterPicker /> : <CodeLoginForm />;
  if (events.error) return <Message tone="error">{errorMessage(events.error)}</Message>;
  if (!events.data) return <Loading />;

  const event = events.data.find((e) => e.id === settings.active_event_id);
  if (!event) return <Message>Nenhuma edição em andamento.</Message>;
  const state = votingState(event);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>{formatPeriod(event.voting_starts_at, event.voting_ends_at)}</span>
        <span>
          Votando como {voter.display_name} ·{' '}
          <button type="button" className="underline" onClick={signOut}>
            sair
          </button>
        </span>
      </div>
      {state === 'open' ? (
        <OpenBallot event={event} userId={voter.id} />
      ) : (
        <Message>{STATE_MESSAGES[state]}</Message>
      )}
    </div>
  );
}

export default function VotePage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-8">
      <h1 className="text-center text-4xl text-gold">Votação</h1>
      {supabase ? <VoteContent /> : <Message>A votação abre quando o site for configurado.</Message>}
    </div>
  );
}
