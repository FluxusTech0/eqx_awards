import { useQuery } from '@tanstack/react-query';
import { listRows } from '../../lib/crud';
import { requireSupabase, supabase } from '../../lib/supabase';
import { fetchPublicUrls } from '../media/publicUrls';
import { buildHall } from './buildHall';

// Sem a migração 0007 a função não existe: o Hall continua, só sem os gráficos.
async function fetchTally() {
  const { data } = await requireSupabase().rpc('hall_results');
  return data ?? [];
}

async function fetchHall() {
  const [events, categories, nominees, results, urls, tally] = await Promise.all([
    listRows('events', 'year'),
    listRows('categories', 'display_order'),
    listRows('nominees', 'display_order'),
    listRows('category_results', 'category_id'),
    fetchPublicUrls(),
    fetchTally(),
  ]);
  return buildHall({ events, categories, nominees, results, urls, tally });
}

export function useHall() {
  return useQuery({ queryKey: ['hall'], queryFn: fetchHall, enabled: supabase !== null });
}
