import { useQuery } from '@tanstack/react-query';
import { Play, X } from 'lucide-react';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { Loading, Message } from '../components/ui/feedback';
import { useAuth } from '../features/auth/useAuth';
import { videoSource, type Clip } from '../features/clips/clips';
import { errorMessage } from '../lib/errors';
import { requireSupabase, supabase } from '../lib/supabase';

async function fetchClips(): Promise<Clip[]> {
  const { data, error } = await requireSupabase().rpc('list_clips');
  if (error) throw error;
  return data;
}

function hide(event: SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.hidden = true;
}

function ClipCard({ clip, onPlay }: { clip: Clip; onPlay: (clip: Clip) => void }) {
  const source = videoSource(clip.url);
  if (!source) return null;
  function play() {
    onPlay(clip);
  }
  return (
    <li>
      <button
        type="button"
        onClick={play}
        className="group w-full overflow-hidden rounded-2xl border border-white/10 bg-panel text-left transition hover:-translate-y-1 hover:border-gold"
      >
        <span className="relative grid aspect-video place-items-center bg-black">
          {/* sem miniatura (vídeo restrito, por exemplo) sobra o fundo com o botão */}
          <img src={source.thumbnail} alt="" loading="lazy" onError={hide} className="absolute inset-0 size-full object-cover opacity-80 transition group-hover:opacity-100" />
          <span className="relative grid size-16 place-items-center rounded-full bg-gold text-black transition group-hover:scale-110">
            <Play aria-hidden className="ml-1 size-7 fill-current" />
          </span>
        </span>
        <span className="block space-y-1 p-4">
          <span className="block font-display text-lg">{clip.title}</span>
          <span className="block text-sm text-muted">{clip.game}</span>
        </span>
      </button>
    </li>
  );
}

/** <dialog> nativo: fecha com Esc e devolve o foco ao cartão. */
function Player({ clip, onClose }: { clip: Clip; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal?.();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={clip.title}
      className="m-auto w-[min(60rem,94vw)] rounded-2xl border border-gold bg-panel p-3 text-white backdrop:bg-black/85"
    >
      <header className="flex items-center justify-between gap-3 pb-3">
        <h2 className="text-xl text-gold">{clip.title}</h2>
        <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-full border border-white/25 p-2 hover:border-gold hover:text-gold">
          <X aria-hidden className="size-5" />
        </button>
      </header>
      <iframe
        src={videoSource(clip.url)!.embed}
        title={clip.title}
        allow="autoplay; fullscreen"
        allowFullScreen
        className="aspect-video w-full rounded-xl bg-black"
      />
    </dialog>
  );
}

function FilterPill({ game, count, active, onSelect }: { game: string; count: number; active: boolean; onSelect: (game: string) => void }) {
  function select() {
    onSelect(game);
  }
  return (
    <button
      type="button"
      onClick={select}
      aria-pressed={active}
      className={`rounded-full border px-4 py-2 text-sm transition ${active ? 'border-gold bg-gold text-black' : 'border-white/25 hover:border-gold hover:text-gold'}`}
    >
      {game} <span className="opacity-70">{count}</span>
    </button>
  );
}

function Gallery({ clips }: { clips: Clip[] }) {
  const [game, setGame] = useState('Todos');
  const games = [...new Set(clips.map((clip) => clip.game))];
  const shown = game === 'Todos' ? clips : clips.filter((clip) => clip.game === game);
  const [playing, setPlaying] = useState<Clip>();
  function close() {
    setPlaying(undefined);
  }
  return (
    <>
      <div role="group" aria-label="Filtrar por jogo" className="flex flex-wrap justify-center gap-2">
        <FilterPill game="Todos" count={clips.length} active={game === 'Todos'} onSelect={setGame} />
        {games.map((name) => (
          <FilterPill key={name} game={name} count={clips.filter((clip) => clip.game === name).length} active={game === name} onSelect={setGame} />
        ))}
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((clip) => (
          <ClipCard key={clip.url} clip={clip} onPlay={setPlaying} />
        ))}
      </ul>
      {playing && <Player clip={playing} onClose={close} />}
    </>
  );
}

function ClipsContent() {
  const { userId } = useAuth();
  const clips = useQuery({ queryKey: ['clips', userId], queryFn: fetchClips });

  if (clips.error) return <Message tone="error">{errorMessage(clips.error)}</Message>;
  if (!clips.data) return <Loading />;
  if (clips.data.length === 0) return <Message>Ainda não há cortes.</Message>;
  return <Gallery clips={clips.data} />;
}

export default function ClipsPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-6 py-8">
      <h1 className="text-center text-4xl text-gold">Cortes</h1>
      {supabase ? <ClipsContent /> : <Message>Os cortes aparecem quando o site for configurado.</Message>}
    </div>
  );
}
