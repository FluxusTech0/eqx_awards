import { useQuery } from '@tanstack/react-query';
import type { Option } from '../../components/ui/fields';
import { listRows } from '../../lib/crud';
import type { MediaAssetsRow } from '../../lib/database.types';
import { requireSupabase, supabase } from '../../lib/supabase';
import { isImage } from './api';

export type Media = MediaAssetsRow & { url?: string };

export function publicUrl(path: string) {
  return requireSupabase().storage.from('publico').getPublicUrl(path).data.publicUrl;
}

async function fetchMedia(): Promise<Media[]> {
  const rows = await listRows('media_assets', 'created_at');
  const privatePaths = rows.filter((r) => r.bucket === 'biblioteca').map((r) => r.storage_path);
  const signed = new Map<string, string>();

  if (privatePaths.length) {
    const { data, error } = await requireSupabase()
      .storage.from('biblioteca')
      .createSignedUrls(privatePaths, 3600);
    if (error) throw error;
    for (const item of data) {
      if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
    }
  }

  return rows.map((row) => ({
    ...row,
    url: row.bucket === 'publico' ? publicUrl(row.storage_path) : signed.get(row.storage_path),
  }));
}

/** Mídias com URL pronta para exibir (assinada quando privada). Só para o admin. */
export function useMedia() {
  return useQuery({
    queryKey: ['media_assets', 'with-urls'],
    queryFn: fetchMedia,
    enabled: supabase !== null,
    // As URLs assinadas expiram em 1 hora.
    staleTime: 30 * 60_000,
    refetchInterval: 45 * 60_000,
  });
}

export function mediaOptions(media: Media[], kind: 'image' | 'audio'): Option[] {
  return media
    .filter((asset) => isImage(asset) === (kind === 'image'))
    .map((asset) => ({
      value: asset.id,
      label: `${asset.description || asset.file_name}${asset.bucket === 'biblioteca' ? ' (biblioteca)' : ''}`,
      preview: asset.url,
    }));
}
