import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useRows } from '../../lib/crud';
import { requireSupabase } from '../../lib/supabase';
import { useSelectedEvent } from '../events/EventPicker';
import { useMedia } from '../media/useMedia';
import { usePublicImage } from '../settings/usePublicImage';
import { useSettings } from '../settings/useSettings';
import type { CeremonyData } from './scene';

async function fetchTally(eventId: string) {
  const { data, error } = await requireSupabase().rpc('get_tally', { p_event_id: eventId });
  if (error) throw error;
  return data;
}

/** Tudo o que a cerimônia de uma edição precisa (só o admin consegue ler). */
export function useCeremonyData(eventId?: string) {
  const { settings } = useSettings();
  const logoUrl = usePublicImage(settings.logo_media_id);
  const events = useRows('events', 'year');
  const categories = useRows('categories', 'display_order');
  const nominees = useRows('nominees', 'display_order');
  const results = useRows('category_results', 'category_id');
  const participants = useRows('participants', 'display_name');
  const media = useMedia();
  const selected = useSelectedEvent(events.data);
  const event = events.data?.find((e) => e.id === eventId) ?? selected.event;

  // O banco só entrega a contagem a um admin e com a votação encerrada.
  const tally = useQuery({
    queryKey: ['tally', event?.id],
    queryFn: () => fetchTally(event!.id),
    enabled: event !== undefined && event.status !== 'draft' && event.status !== 'voting_open',
  });

  // Memorizado: a cena só muda quando algo realmente muda.
  const data = useMemo<CeremonyData | null>(() => {
    if (!event || !categories.data || !nominees.data || !results.data || !participants.data || !media.data) {
      return null;
    }
    return {
      siteName: settings.site_name,
      logoUrl,
      event,
      categories: categories.data.filter((c) => c.event_id === event.id && c.is_active),
      nominees: nominees.data,
      results: results.data,
      tally: tally.data,
      participants: participants.data,
      urls: new Map(media.data.map((m) => [m.id, m.url])),
    };
  }, [event, categories.data, nominees.data, results.data, tally.data, participants.data, media.data, settings.site_name, logoUrl]);

  const queries = [events, categories, nominees, results, participants, media];
  return { data, event, events, select: selected.select, queries, error: queries.find((q) => q.error)?.error };
}
