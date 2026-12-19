import { useQuery } from '@tanstack/react-query';
import { Message } from '../components/ui/feedback';
import { PageShell } from '../components/ui/PageShell';
import { useSettings } from '../features/settings/useSettings';
import { useRows } from '../lib/crud';
import type { EventStatus } from '../lib/database.types';
import { requireSupabase } from '../lib/supabase';

const STATUS: Record<EventStatus, string> = {
  draft: 'Em preparação',
  voting_open: 'Votação aberta',
  voting_closed: 'Votação encerrada',
  ceremony: 'Em cerimônia',
  archived: 'Arquivada',
};

async function fetchStats(eventId: string) {
  const { data, error } = await requireSupabase().rpc('get_vote_stats', { p_event_id: eventId });
  if (error) throw error;
  return data[0] ?? { total_votes: 0, total_voters: 0 };
}

export default function DashboardPage() {
  const { settings } = useSettings();
  const events = useRows('events', 'year');
  const categories = useRows('categories', 'display_order');
  const nominees = useRows('nominees', 'display_order');
  const phrases = useRows('phrases');
  const media = useRows('media_assets');
  const participants = useRows('participants', 'display_name');
  const eventId = settings.active_event_id;
  const stats = useQuery({
    queryKey: ['votes', 'stats', eventId],
    queryFn: () => fetchStats(eventId as string),
    enabled: eventId !== null,
  });

  return (
    <PageShell title="Visão geral" queries={[events, categories, nominees, phrases, media, participants]}>
      {() => {
        const event = events.data?.find((e) => e.id === eventId);
        const own = categories.data?.filter((c) => c.event_id === event?.id) ?? [];
        const ids = new Set(own.map((c) => c.id));
        const cards = [
          ['Edição atual', event ? `${event.year} · ${event.name}` : 'Nenhuma'],
          ['Status da votação', event ? STATUS[event.status] : '—'],
          ['Categorias', own.length],
          ['Indicados', nominees.data?.filter((n) => ids.has(n.category_id)).length],
          ['Frases cadastradas', phrases.data?.length],
          ['Arquivos', media.data?.length],
          ['Participantes', participants.data?.length],
          ['Votos', stats.data?.total_votes ?? 0],
          ['Quem já votou', stats.data?.total_voters ?? 0],
        ] as const;

        return (
          <>
            {!event && <Message>Crie uma edição e marque como ativa em Configurações.</Message>}
            <dl className="grid gap-3 sm:grid-cols-3">
              {cards.map(([label, value]) => (
                <div key={label} className="rounded-xl border border-white/10 p-4">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="mt-1 font-display text-2xl text-gold">{value}</dd>
                </div>
              ))}
            </dl>
          </>
        );
      }}
    </PageShell>
  );
}
