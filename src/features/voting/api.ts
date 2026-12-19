import { requireSupabase } from '../../lib/supabase';

export async function castVote(categoryId: string, nomineeId: string) {
  const { error } = await requireSupabase().rpc('cast_vote', {
    p_category_id: categoryId,
    p_nominee_id: nomineeId,
  });
  if (error) throw error;
}
