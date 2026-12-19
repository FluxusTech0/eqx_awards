import { useQuery } from '@tanstack/react-query';
import { listRows } from '../../lib/crud';
import { publicUrl } from '../media/useMedia';
import type { BallotCategory, Choices } from './Ballot';

async function fetchBallot(eventId: string) {
  const [categories, nominees, media, votes] = await Promise.all([
    listRows('categories', 'display_order'),
    listRows('nominees', 'display_order'),
    listRows('media_assets', 'created_at'),
    listRows('votes', 'created_at'), // o RLS devolve somente os votos de quem está logado
  ]);
  const images = new Map(
    media.filter((m) => m.bucket === 'publico').map((m) => [m.id, publicUrl(m.storage_path)]),
  );

  const list: BallotCategory[] = categories
    .filter((c) => c.event_id === eventId && c.is_active)
    .map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      nominees: nominees
        .filter((n) => n.category_id === c.id)
        .map((n) => ({
          id: n.id,
          name: n.name,
          description: n.description,
          imageUrl: n.image_media_id ? images.get(n.image_media_id) : undefined,
        })),
    }))
    .filter((c) => c.nominees.length > 0);

  const saved: Choices = Object.fromEntries(votes.map((v) => [v.category_id, v.nominee_id]));

  return { categories: list, saved };
}

export function useBallot(eventId: string, userId: string) {
  return useQuery({
    // inclui o usuário para nunca mostrar os votos de outra conta no mesmo navegador
    queryKey: ['ballot', eventId, userId],
    queryFn: () => fetchBallot(eventId),
  });
}
