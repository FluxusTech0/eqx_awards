import { useQuery } from '@tanstack/react-query';
import { requireSupabase } from '../../lib/supabase';
import { publicUrl } from '../media/useMedia';

async function fetchUrl(mediaId: string) {
  // Visitantes só têm acesso a estas colunas.
  const { data, error } = await requireSupabase()
    .from('media_assets')
    .select('storage_path')
    .eq('id', mediaId)
    .single();
  if (error) throw error;
  return publicUrl(data.storage_path);
}

export function usePublicImage(mediaId: string | null) {
  return useQuery({
    queryKey: ['media_assets', 'public', mediaId],
    queryFn: () => fetchUrl(mediaId as string),
    enabled: mediaId !== null,
  }).data;
}
