import { useQuery } from '@tanstack/react-query';
import { requireSupabase } from '../../lib/supabase';
import { fetchPublicUrls } from '../media/publicUrls';

async function fetchEvent(eventId: string) {
  const client = requireSupabase();
  const [event, categories, urls] = await Promise.all([
    client
      .from('events')
      .select('id, name, year, status, voting_starts_at, voting_ends_at, ceremony_at')
      .eq('id', eventId)
      .single(),
    client
      .from('categories')
      .select('id, name, description, icon, image_media_id')
      .eq('event_id', eventId)
      .eq('is_active', true)
      .order('display_order'),
    fetchPublicUrls(),
  ]);
  if (event.error) throw event.error;
  if (categories.error) throw categories.error;
  return {
    ...event.data,
    categories: categories.data.map((category) => ({
      ...category,
      iconUrl: category.image_media_id ? urls.get(category.image_media_id) : undefined,
    })),
  };
}

export type ActiveCategory = Awaited<ReturnType<typeof fetchEvent>>['categories'][number];

export function useActiveEvent(eventId: string | null) {
  return useQuery({
    queryKey: ['active-event', eventId],
    queryFn: () => fetchEvent(eventId as string),
    enabled: eventId !== null,
  });
}
