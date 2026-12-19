import { confirmAction } from '../components/ui/confirmStore';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { OscarIcon } from '../components/ui/OscarIcon';
import { Button } from '../components/ui/Button';
import { Message } from '../components/ui/feedback';
import { PageShell } from '../components/ui/PageShell';
import { EventPicker, useSelectedEvent } from '../features/events/EventPicker';
import { formatPeriod } from '../features/home/formatPeriod';
import { useSettings } from '../features/settings/useSettings';
import { votingState } from '../features/voting/rules';
import { saveRow, useRows } from '../lib/crud';
import type { CategoriesRow, EventsRow, NomineesRow } from '../lib/database.types';
import { errorMessage } from '../lib/errors';
import { requireSupabase } from '../lib/supabase';

const STATE_LABELS = {
  not_open: 'Em preparação',
  scheduled: 'Agendada',
  open: 'Aberta',
  ended: 'Fora do período ou encerrada',
};

async function fetchStats(eventId: string) {
  const { data, error } = await requireSupabase().rpc('get_vote_stats', { p_event_id: eventId });
  if (error) throw error;
  return data[0] ?? { total_votes: 0, total_voters: 0 };
}

async function fetchTally(eventId: string) {
  const { data, error } = await requireSupabase().rpc('get_tally', { p_event_id: eventId });
  if (error) throw error;
  return new Map(data.map((row) => [row.nominee_id, Number(row.votes_count)]));
}

async function closeVoting(eventId: string) {
  const { error } = await requireSupabase().rpc('close_voting', { p_event_id: eventId });
  if (error) throw error;
}

async function setWinner(categoryId: string, nomineeId: string) {
  const { error } = await requireSupabase().rpc('set_winner', {
    p_category_id: categoryId,
    p_nominee_id: nomineeId,
  });
  if (error) throw error;
}

interface TallyRowProps {
  nominee: NomineesRow;
  votes: number;
  isWinner: boolean;
  canChoose: boolean;
  onChoose: (nominee: NomineesRow) => void;
}

function TallyRow({ nominee, votes, isWinner, canChoose, onChoose }: TallyRowProps) {
  function handleChoose() {
    onChoose(nominee);
  }

  return (
    <li className={`flex flex-wrap items-center gap-3 ${isWinner ? 'text-gold' : ''}`}>
      <span className="flex-1">
        {isWinner && <OscarIcon label="Vencedor" className="mr-1 inline h-6 w-auto" />}
        {nominee.name}
      </span>
      <span>{votes} voto(s)</span>
      {canChoose && (
        <button type="button" className="underline" onClick={handleChoose}>
          Definir vencedor
        </button>
      )}
    </li>
  );
}

interface TallyProps {
  event: EventsRow;
  categories: CategoriesRow[];
  nominees: NomineesRow[];
}

function Tally({ event, categories, nominees }: TallyProps) {
  const queryClient = useQueryClient();
  const tally = useQuery({ queryKey: ['votes', 'tally', event.id], queryFn: () => fetchTally(event.id) });
  const results = useRows('category_results', 'category_id');
  const [error, setError] = useState('');
  const failure = tally.error ?? results.error;
  const editable = event.status !== 'archived';

  async function choose(nominee: NomineesRow) {
    setError('');
    try {
      await setWinner(nominee.category_id, nominee.id);
      await queryClient.invalidateQueries({ queryKey: ['category_results'] });
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  if (failure) return <Message tone="error">{errorMessage(failure)}</Message>;
  if (!tally.data || !results.data) return <Message>Carregando apuração…</Message>;
  const votes = tally.data;

  return (
    <div className="space-y-4">
      {error && <Message tone="error">{error}</Message>}
      {categories.map((category) => {
        const own = nominees
          .filter((n) => n.category_id === category.id)
          .sort((a, b) => (votes.get(b.id) ?? 0) - (votes.get(a.id) ?? 0));
        const winners = results.data.filter((r) => r.category_id === category.id);
        const winnerIds = new Set(winners.map((r) => r.nominee_id));
        const top = votes.get(own[0]?.id ?? '') ?? 0;
        const undecided = winners.length !== 1 && !winners.some((r) => r.revealed_at);

        return (
          <section key={category.id} className="rounded-xl border border-white/10 p-4">
            <h3 className="text-lg">{category.name}</h3>
            {winners.length === 0 && <p className="text-sm text-gold">Sem vencedor definido.</p>}
            <ul className="mt-2 space-y-1">
              {own.map((nominee) => (
                <TallyRow
                  key={nominee.id}
                  nominee={nominee}
                  votes={votes.get(nominee.id) ?? 0}
                  isWinner={winnerIds.has(nominee.id)}
                  canChoose={editable && undecided && (votes.get(nominee.id) ?? 0) === top}
                  onChoose={choose}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

interface ControlsProps {
  event: EventsRow;
  categories: CategoriesRow[];
  nominees: NomineesRow[];
  isActive: boolean;
}

function Controls({ event, categories, nominees, isActive }: ControlsProps) {
  const queryClient = useQueryClient();
  const stats = useQuery({
    queryKey: ['votes', 'stats', event.id],
    queryFn: () => fetchStats(event.id),
    refetchInterval: event.status === 'voting_open' ? 30_000 : false,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showTally, setShowTally] = useState(false);

  const empty = categories.filter((c) => !nominees.some((n) => n.category_id === c.id));
  const closed = event.status !== 'draft' && event.status !== 'voting_open';

  async function run(operation: () => Promise<unknown>) {
    setError('');
    setBusy(true);
    try {
      await operation();
      await queryClient.invalidateQueries();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function open() {
    const accepted = await confirmAction({
      title: 'Abrir a votação?',
      message: 'Categorias e indicados ficam travados.',
      confirmLabel: 'Abrir votação',
    });
    if (accepted) {
      void run(() => saveRow('events', { status: 'voting_open' }, event.id));
    }
  }
  function backToDraft() {
    void run(() => saveRow('events', { status: 'draft' }, event.id));
  }
  async function close() {
    const accepted = await confirmAction({
      title: 'Encerrar a votação?',
      message: 'Ela não poderá ser reaberta.',
      confirmLabel: 'Encerrar',
      danger: true,
    });
    if (accepted) {
      void run(() => closeVoting(event.id));
    }
  }
  function toggleTally() {
    setShowTally((value) => !value);
  }

  return (
    <>
      <dl className="grid gap-3 sm:grid-cols-3">
        <div>
          <dt className="text-sm text-muted">Situação</dt>
          <dd>{STATE_LABELS[votingState(event)]}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Período</dt>
          <dd>{formatPeriod(event.voting_starts_at, event.voting_ends_at)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Participação</dt>
          <dd>
            {stats.data?.total_voters ?? '—'} pessoa(s), {stats.data?.total_votes ?? '—'} voto(s)
          </dd>
        </div>
      </dl>

      {event.status === 'draft' && (
        <>
          {!isActive && <Message>Marque esta como "Edição ativa" em Configurações para abrir.</Message>}
          {categories.length === 0 && <Message>Cadastre ao menos uma categoria ativa.</Message>}
          {empty.length > 0 && (
            <Message>Sem indicados: {empty.map((c) => c.name).join(', ')}.</Message>
          )}
          <Button
            type="button"
            onClick={open}
            disabled={busy || !isActive || categories.length === 0 || empty.length > 0}
          >
            Abrir votação
          </Button>
        </>
      )}

      {event.status === 'voting_open' && (
        <div className="flex flex-wrap items-center gap-4">
          <Button type="button" onClick={close} disabled={busy}>
            Encerrar e apurar
          </Button>
          {stats.data?.total_votes === 0 && (
            <button type="button" className="underline" onClick={backToDraft} disabled={busy}>
              Voltar para preparação
            </button>
          )}
        </div>
      )}

      {error && <Message tone="error">{error}</Message>}

      {closed && (
        <>
          <Button type="button" onClick={toggleTally}>
            {showTally ? 'Esconder apuração' : 'Mostrar apuração (cuidado com spoilers)'}
          </Button>
          {showTally && <Tally event={event} categories={categories} nominees={nominees} />}
        </>
      )}
    </>
  );
}

export default function VotingAdminPage() {
  const { settings } = useSettings();
  const events = useRows('events', 'year');
  const categories = useRows('categories', 'display_order');
  const nominees = useRows('nominees', 'display_order');
  const { event, select } = useSelectedEvent(events.data);

  return (
    <PageShell title="Votação" queries={[events, categories, nominees]}>
      {() => {
        if (!event) return <Message>Crie uma edição em Configurações.</Message>;

        return (
          <>
            <EventPicker events={events.data ?? []} value={event.id} onSelect={select} />
            <Controls
              key={event.id}
              event={event}
              categories={categories.data?.filter((c) => c.event_id === event.id && c.is_active) ?? []}
              nominees={nominees.data ?? []}
              isActive={settings.active_event_id === event.id}
            />
          </>
        );
      }}
    </PageShell>
  );
}
