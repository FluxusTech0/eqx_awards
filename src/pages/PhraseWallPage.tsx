import { Search, Shuffle, X } from 'lucide-react';
import { useState, type ChangeEvent, type MouseEvent } from 'react';
import { Loading, Message } from '../components/ui/feedback';
import { OscarIcon } from '../components/ui/OscarIcon';
import { filterWall, type Status, type WallFilter, type WallPhrase } from '../features/phrases/buildWall';
import { useWall } from '../features/phrases/useWall';
import { errorMessage } from '../lib/errors';
import { supabase } from '../lib/supabase';

const PILL =
  'rounded-full border border-white/25 px-4 py-1.5 text-sm font-semibold transition hover:border-gold hover:text-gold aria-pressed:border-gold aria-pressed:bg-gold aria-pressed:text-black';
const SELECT = 'rounded-xl border border-white/20 bg-black/30 px-3 py-2 focus:border-gold';
const EMPTY: WallFilter = { search: '', author: '', year: 0, status: '' };
const STATUS: { id: Status | ''; label: string }[] = [
  { id: '', label: 'Todas' },
  { id: 'champion', label: 'Campeãs' },
  { id: 'nominated', label: 'Indicadas que não ganharam' },
  { id: 'listed', label: 'Ficaram só na lista' },
];
const BADGE: Record<Status, { label: string; card: string }> = {
  champion: { label: 'Campeã', card: 'border-gold bg-gold/10' },
  nominated: { label: 'Indicada', card: 'border-white/30 bg-panel' },
  listed: { label: 'Na lista', card: 'border-white/10 bg-panel/60' },
};

function Card({ phrase, onAuthor }: { phrase: WallPhrase; onAuthor: (name: string) => void }) {
  const champion = phrase.status === 'champion';
  function pick() {
    onAuthor(phrase.author);
  }
  return (
    <li className={`mb-3 break-inside-avoid space-y-3 rounded-2xl border p-4 ${BADGE[phrase.status].card}`}>
      {champion && (
        <p className="flex items-center gap-1 text-sm font-semibold text-gold">
          <OscarIcon className="h-6 w-auto" />
          Campeã
        </p>
      )}
      <blockquote className={`break-words ${champion ? 'font-display text-xl' : ''}`}>“{phrase.text}”</blockquote>
      <p className="flex items-center justify-between gap-2 text-sm">
        <button type="button" onClick={pick} className="flex items-center gap-2 font-semibold hover:text-gold">
          <Avatar name={phrase.author} className="size-7 text-xs" />
          {phrase.author}
        </button>
        {!champion && <span className="text-muted">{BADGE[phrase.status].label}</span>}
      </p>
      {(phrase.won.length > 0 || phrase.lost.length > 0) && (
        <ul className="flex flex-wrap gap-1.5 text-xs">
          {phrase.won.map((name) => (
            <li key={name} className="rounded-full bg-gold px-2 py-0.5 font-semibold text-black">
              {name}
            </li>
          ))}
          {phrase.lost.map((name) => (
            <li key={name} className="rounded-full border border-white/20 px-2 py-0.5 text-muted">
              {name}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** Uma cor fixa por pessoa, para reconhecer de quem é a frase sem ler o nome. */
function Avatar({ name, className }: { name: string; className: string }) {
  const hue = [...name].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7) % 360;
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full font-bold text-black ${className}`}
      style={{ background: `hsl(${hue} 70% 65%)` }}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Resumo de quem está filtrado. */
function Profile({ name, phrases }: { name: string; phrases: WallPhrase[] }) {
  const count = (status: Status) => phrases.filter((p) => p.status === status).length;
  const items = [
    ['frases', phrases.length],
    ['campeãs', count('champion')],
    ['indicadas sem vencer', count('nominated')],
    ['só na lista', count('listed')],
  ] as const;
  return (
    <section className="flex animate-pop flex-wrap items-center justify-center gap-6 rounded-2xl border border-gold/50 bg-gold/10 p-5">
      <p className="flex items-center gap-3">
        <Avatar name={name} className="size-14 text-2xl" />
        <span className="font-display text-3xl text-gold">{name}</span>
      </p>
      <dl className="flex flex-wrap justify-center gap-6 text-center">
        {items.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="font-display text-2xl">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const PAGE = 12;

/** Um ano por vez na tela: as primeiras frases (campeãs na frente) e o resto sob pedido. */
function YearSection({ year, phrases, onAuthor }: { year: number; phrases: WallPhrase[]; onAuthor: (name: string) => void }) {
  const [limit, setLimit] = useState(PAGE);
  const rest = phrases.length - limit;
  function showAll() {
    setLimit(phrases.length);
  }
  return (
    <section className="space-y-4">
      <h2 className="flex items-baseline gap-3 border-b border-gold/30 pb-2 text-3xl text-gold">
        {year}
        <span className="font-sans text-sm text-muted">
          {phrases.length} {phrases.length === 1 ? 'frase' : 'frases'}
        </span>
      </h2>
      <ul className="gap-3 sm:columns-2 lg:columns-3">
        {phrases.slice(0, limit).map((phrase) => (
          <Card key={phrase.id} phrase={phrase} onAuthor={onAuthor} />
        ))}
      </ul>
      {rest > 0 && (
        <button type="button" onClick={showAll} className={`${PILL} mx-auto block`}>
          Ver mais {rest} de {year}
        </button>
      )}
    </section>
  );
}

function Wall({ wall }: { wall: WallPhrase[] }) {
  const [filter, setFilter] = useState(EMPTY);
  const [drawn, setDrawn] = useState<WallPhrase>();

  const shown = filterWall(wall, filter);
  const years = [...new Set(wall.map((p) => p.year))].sort((a, b) => b - a);
  // a contagem de cada pessoa acompanha os outros filtros
  const pool = filterWall(wall, { ...filter, author: '' });
  const people = [...new Set(wall.map((p) => p.author))]
    .map((name) => ({ name, total: pool.filter((p) => p.author === name).length }))
    .filter((p) => p.total > 0 || p.name === filter.author)
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  const shownYears = years.filter((year) => shown.some((p) => p.year === year));
  // muda com o filtro, para cada ano voltar a mostrar só as primeiras
  const filterKey = JSON.stringify(filter);

  function handleSearch(event: ChangeEvent<HTMLInputElement>) {
    setFilter({ ...filter, search: event.target.value });
  }
  function selectAuthor(author: string) {
    setFilter({ ...filter, author });
  }
  function handleAuthor(event: ChangeEvent<HTMLSelectElement>) {
    selectAuthor(event.target.value);
  }
  function handleYear(event: ChangeEvent<HTMLSelectElement>) {
    setFilter({ ...filter, year: Number(event.target.value) });
  }
  function handleStatus(event: MouseEvent<HTMLButtonElement>) {
    setFilter({ ...filter, status: event.currentTarget.value as Status | '' });
  }
  function draw() {
    setDrawn(shown[Math.floor(Math.random() * shown.length)]);
  }
  function clear() {
    setFilter(EMPTY);
    setDrawn(undefined);
  }

  return (
    <>
      <div className="space-y-4 text-center">
        <button
          type="button"
          onClick={draw}
          disabled={shown.length === 0}
          className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 font-semibold text-black transition hover:brightness-110 disabled:opacity-50"
        >
          <Shuffle aria-hidden className="size-4" />
          Sortear uma frase
        </button>
        <div aria-live="polite">
          {drawn && (
            <figure key={drawn.id} className="animate-pop rounded-3xl border border-gold bg-gold/10 p-8">
              <blockquote className="font-display text-2xl break-words sm:text-3xl">“{drawn.text}”</blockquote>
              <figcaption className="mt-4 text-gold">
                {drawn.author}, {drawn.year}
              </figcaption>
            </figure>
          )}
        </div>
      </div>

      <section aria-label="Filtros" className="space-y-3 rounded-2xl border border-white/10 bg-panel p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <label className="flex items-center gap-2 rounded-xl border border-white/20 bg-black/30 px-3 focus-within:border-gold">
            <Search aria-hidden className="size-4 text-muted" />
            <input
              type="search"
              value={filter.search}
              onChange={handleSearch}
              placeholder="Procurar uma palavra na frase"
              aria-label="Procurar uma palavra na frase"
              className="w-full bg-transparent py-2 outline-none"
            />
          </label>
          <select aria-label="Quem falou" value={filter.author} onChange={handleAuthor} className={SELECT}>
            <option value="">Todo mundo</option>
            {people.map((person) => (
              <option key={person.name} value={person.name}>
                {person.name} ({person.total})
              </option>
            ))}
          </select>
          <select aria-label="Ano" value={filter.year} onChange={handleYear} className={SELECT}>
            <option value={0}>Todos os anos</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>
        <div role="group" aria-label="Resultado" className="flex flex-wrap justify-center gap-2">
          {STATUS.map((option) => (
            <button
              key={option.id}
              type="button"
              value={option.id}
              aria-pressed={option.id === filter.status}
              onClick={handleStatus}
              className={PILL}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>

      {filter.author && <Profile name={filter.author} phrases={shown} />}

      <p className="flex flex-wrap items-center justify-center gap-3 text-muted">
        <span>
          <strong className="text-white">{shown.length}</strong> {shown.length === 1 ? 'frase' : 'frases'}
        </span>
        {filter !== EMPTY && (
          <button type="button" onClick={clear} className="flex items-center gap-1 text-gold hover:underline">
            <X aria-hidden className="size-4" />
            Limpar filtros
          </button>
        )}
      </p>
      {shown.length === 0 && <p className="text-center text-muted">Nenhuma frase com esses filtros.</p>}
      {shownYears.map((year) => (
        <YearSection
          key={`${year} ${filterKey}`}
          year={year}
          phrases={shown.filter((p) => p.year === year)}
          onAuthor={selectAuthor}
        />
      ))}
    </>
  );
}

function Content() {
  const wall = useWall();
  if (wall.error) return <Message tone="error">{errorMessage(wall.error)}</Message>;
  if (!wall.data) return <Loading />;
  if (wall.data.length === 0) {
    return <p className="text-center text-muted">As frases aparecem depois da primeira edição arquivada.</p>;
  }
  return <Wall wall={wall.data} />;
}

export default function PhraseWallPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-6 py-8">
      <h1 className="text-center text-4xl text-gold">Mural de Frases</h1>
      {supabase ? <Content /> : <Message>O mural aparece quando o site for configurado.</Message>}
    </div>
  );
}
