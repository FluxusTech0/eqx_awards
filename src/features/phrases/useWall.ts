import { useQuery } from '@tanstack/react-query';
import { requireSupabase, supabase } from '../../lib/supabase';
import { useHall } from '../hall/useHall';
import { buildWall } from './buildWall';

// Sem a migração 0010 a função não existe: o mural mostra só o que concorreu.
async function fetchArchive() {
  const { data } = await requireSupabase().rpc('phrase_archive');
  return data ?? [];
}

export function useWall() {
  const hall = useHall();
  const archive = useQuery({ queryKey: ['phrase-archive'], queryFn: fetchArchive, enabled: supabase !== null });
  const data = hall.data && archive.data ? buildWall(hall.data, archive.data) : undefined;
  return { data, error: hall.error };
}
