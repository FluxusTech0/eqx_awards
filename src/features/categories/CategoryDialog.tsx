import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useEffect, useRef, type MouseEvent } from 'react';
import { Loading, Message } from '../../components/ui/feedback';
import { requireSupabase } from '../../lib/supabase';
import type { ActiveCategory } from '../home/useActiveEvent';
import { fetchPublicUrls } from '../media/publicUrls';
import { CategoryIcon } from './CategoryIcon';

async function fetchNominees(categoryId: string) {
  const [nominees, urls] = await Promise.all([
    requireSupabase().rpc('category_nominees', { p_category_id: categoryId }),
    fetchPublicUrls(),
  ]);
  if (nominees.error) throw nominees.error;
  return nominees.data.map((n) => ({
    ...n,
    imageUrl: n.image_media_id ? urls.get(n.image_media_id) : undefined,
  }));
}

// A data vem como AAAA-MM-DD: o meio-dia evita que o fuso troque o dia.
const formatDay = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('pt-BR');

function Nominees({ categoryId }: { categoryId: string }) {
  // staleTime 0: cada abertura do pop-up busca de novo, para refletir edições recentes do admin
  const nominees = useQuery({
    queryKey: ['showcase', categoryId],
    queryFn: () => fetchNominees(categoryId),
    staleTime: 0,
  });

  if (nominees.error) return <Message tone="error">Não foi possível carregar os concorrentes.</Message>;
  if (!nominees.data) return <Loading />;
  if (nominees.data.length === 0) return <p className="text-muted">Os concorrentes serão anunciados em breve.</p>;

  return (
    <ul className="space-y-3">
      {nominees.data.map((nominee) => (
        <li key={nominee.id} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-black/30 p-4">
          {nominee.imageUrl && (
            <img
              src={nominee.imageUrl}
              alt=""
              loading="lazy"
              className="size-28 shrink-0 rounded-xl object-cover sm:size-44"
            />
          )}
          <div className="min-w-0 flex-1 space-y-2">
            <p className="font-display text-xl text-gold">{nominee.name}</p>
            {nominee.description && (
              <blockquote className="text-lg break-words">
                {nominee.kind === 'moment' ? nominee.description : `“${nominee.description}”`}
              </blockquote>
            )}
            {nominee.happened_on && <p className="text-sm text-muted">{formatDay(nominee.happened_on)}</p>}
            {nominee.context && <p className="text-sm text-muted">{nominee.context}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CategoryDialog({ category, onClose }: { category: ActiveCategory; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  // <dialog> nativo: prende o foco e fecha com Esc.
  useEffect(() => {
    ref.current?.showModal?.();
  }, []);

  function handleBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-label={category.name}
      onClose={onClose}
      onClick={handleBackdrop}
      className="m-auto max-h-[85vh] w-[min(42rem,94vw)] rounded-3xl border border-gold/40 bg-panel p-0 text-white backdrop:bg-black/80 backdrop:backdrop-blur-sm"
    >
      <div className="space-y-5 p-5 sm:p-7">
        <header className="flex items-start gap-4">
          <CategoryIcon category={category} className="size-16" />
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl text-gold">{category.name}</h2>
            {category.description && <p className="text-sm text-muted">{category.description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-full border border-white/20 p-2 transition hover:border-gold hover:text-gold"
          >
            <X aria-hidden className="size-5" />
          </button>
        </header>
        <Nominees categoryId={category.id} />
      </div>
    </dialog>
  );
}
