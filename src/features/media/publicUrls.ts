import { requireSupabase } from '../../lib/supabase';
import { publicUrl } from './useMedia';

/** id -> URL das mídias públicas. Visitantes só leem algumas colunas de media_assets. */
export async function fetchPublicUrls() {
  const { data, error } = await requireSupabase()
    .from('media_assets')
    .select('id, storage_path')
    .eq('bucket', 'publico');
  if (error) throw error;
  return new Map(data.map((m) => [m.id, publicUrl(m.storage_path)]));
}
