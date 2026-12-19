import { confirmAction } from '../components/ui/confirmStore';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { Message } from '../components/ui/feedback';
import { PageShell } from '../components/ui/PageShell';
import { saveRow, useRows } from '../lib/crud';
import type { CategoriesRow, CategoryResultsRow, EventsRow } from '../lib/database.types';
import { errorMessage } from '../lib/errors';
import { requireSupabase } from '../lib/supabase';

async function publish(categoryIds: string[]) {
  for (const id of categoryIds) {
    const { error } = await requireSupabase().rpc('reveal_category', { p_category_id: id });
    if (error) throw error;
  }
}

interface Props {
  event: EventsRow;
  categories: CategoriesRow[];
  results: CategoryResultsRow[];
}

function Edition({ event, categories, results }: Props) {
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const own = categories.filter((c) => c.event_id === event.id && c.is_active);
  const of = (id: string) => results.filter((r) => r.category_id === id);
  const published = own.filter((c) => of(c.id).some((r) => r.revealed_at));
  const pending = own.filter((c) => of(c.id).some((r) => !r.revealed_at));
  const undecided = own.length - published.length - pending.length;

  async function run(operation: () => Promise<unknown>) {
    setError('');
    setBusy(true);
    try {
      await operation();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      await queryClient.invalidateQueries();
      setBusy(false);
    }
  }

  async function publishPending() {
    const accepted = await confirmAction({
      title: `Publicar ${pending.length} resultado(s)?`,
      message: 'Os vencedores ficam públicos. Não é possível desfazer.',
      confirmLabel: 'Publicar',
      danger: true,
    });
    if (accepted) {
      void run(() => publish(pending.map((c) => c.id)));
    }
  }
  async function archive() {
    const accepted = await confirmAction({
      title: 'Arquivar a edição?',
      message: 'Todos os indicados ficam públicos no Hall da Fama.',
      confirmLabel: 'Arquivar',
    });
    if (accepted) {
      void run(() => saveRow('events', { status: 'archived' }, event.id));
    }
  }

  return (
    <li className="space-y-3 rounded-xl border border-white/10 p-4">
      <p className="font-display text-lg">
        {event.year} · {event.name}
        {event.status === 'archived' && <span className="text-sm text-muted"> (arquivada)</span>}
      </p>
      <p className="text-sm text-muted">
        {published.length} de {own.length} categorias publicadas
        {undecided > 0 && ` · ${undecided} sem vencedor definido (veja em Votação)`}
      </p>
      <div className="flex flex-wrap gap-3">
        {pending.length > 0 && (
          <Button type="button" onClick={publishPending} disabled={busy}>
            Publicar resultados pendentes
          </Button>
        )}
        {event.status !== 'archived' && (
          <Button type="button" onClick={archive} disabled={busy}>
            Arquivar edição
          </Button>
        )}
      </div>
      {error && <Message tone="error">{error}</Message>}
    </li>
  );
}

export default function HallAdminPage() {
  const events = useRows('events', 'year');
  const categories = useRows('categories', 'display_order');
  const results = useRows('category_results', 'category_id');

  return (
    <PageShell title="Hall da Fama" queries={[events, categories, results]}>
      {() => {
        const finished = (events.data ?? [])
          .filter((e) => e.status !== 'draft' && e.status !== 'voting_open')
          .reverse();
        if (finished.length === 0) return <Message>Nenhuma edição com votação encerrada.</Message>;

        return (
          <ul className="space-y-3">
            {finished.map((event) => (
              <Edition
                key={event.id}
                event={event}
                categories={categories.data ?? []}
                results={results.data ?? []}
              />
            ))}
          </ul>
        );
      }}
    </PageShell>
  );
}
