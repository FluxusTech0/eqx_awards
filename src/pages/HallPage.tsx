import { motion } from 'motion/react';
import { useState, type MouseEvent } from 'react';
import { OscarIcon } from '../components/ui/OscarIcon';
import { countLabel, formatShare } from '../features/hall/chart';
import { VoteChart } from '../features/hall/VoteChart';
import { CategoryIcon } from '../features/categories/CategoryIcon';
import { ExportButtons } from '../features/export/ExportButtons';
import { Loading, Message } from '../components/ui/feedback';
import type { HallEdition, HallNominee } from '../features/hall/buildHall';
import { useHall } from '../features/hall/useHall';
import { errorMessage } from '../lib/errors';
import { supabase } from '../lib/supabase';

const HIDDEN = { opacity: 0, y: 24 };
const SHOWN = { opacity: 1, y: 0 };
const ONCE = { once: true };
const PILL =
  'rounded-full border border-white/25 px-5 py-2 font-semibold transition hover:border-gold hover:text-gold aria-pressed:border-gold aria-pressed:bg-gold aria-pressed:text-black';

type Category = HallEdition['categories'][number];

/** Quanto o vencedor levou dos votos da categoria, quando o banco já libera a contagem. */
function Score({ category, winner }: { category: Category; winner: HallNominee }) {
  const total = category.votes.reduce((sum, v) => sum + v.votes, 0);
  const votes = category.votes.find((v) => v.id === winner.id)?.votes;
  if (!total || votes === undefined) return null;

  return (
    <div className="space-y-1 text-sm">
      <p className="flex justify-between gap-2 text-muted">
        <span>
          {votes} de {countLabel(total)}
        </span>
        <span className="font-semibold text-gold tabular-nums">{formatShare(votes / total)}</span>
      </p>
      <div aria-hidden className="h-1.5 rounded-full bg-white/10">
        <div className="h-full rounded-full bg-gold" style={{ width: `${(votes / total) * 100}%` }} />
      </div>
    </div>
  );
}

/** Lido de cima para baixo: qual categoria, quem ganhou, com o quê e por quanto. */
function CategoryCard({ category }: { category: Category }) {
  const winners = category.nominees.filter((n) => n.isWinner);
  const others = category.nominees.filter((n) => !n.isWinner);

  return (
    <motion.li initial={HIDDEN} whileInView={SHOWN} viewport={ONCE}>
      <article className="flex h-full flex-col gap-4 rounded-2xl border border-white/10 bg-panel p-5 transition hover:border-gold">
        <header className="flex items-center gap-3 border-b border-white/10 pb-3">
          <CategoryIcon category={category} className="size-10 text-sm" />
          <h3 className="text-base leading-snug text-muted">{category.name}</h3>
        </header>
        <div className="flex flex-1 flex-col gap-5">
          {winners.length === 0 && <p className="text-muted">Sem vencedor registrado.</p>}
          {winners.map((winner) => (
            <div key={winner.id} className="flex flex-1 flex-col gap-3">
              {winner.imageUrl && (
                <img
                  src={winner.imageUrl}
                  alt=""
                  loading="lazy"
                  className="h-44 w-full rounded-xl bg-black/40 object-contain"
                />
              )}
              <p className="flex items-start gap-2 font-display text-2xl break-words text-gold">
                <OscarIcon label="Vencedor" className="h-8 w-auto shrink-0" />
                <span className="min-w-0">{winner.name}</span>
              </p>
              {winner.description && <blockquote className="text-lg">“{winner.description}”</blockquote>}
              <div className="mt-auto">
                <Score category={category} winner={winner} />
              </div>
            </div>
          ))}
        </div>
        {/* com o gráfico, a legenda já lista todos */}
        {category.votes.length === 0 && others.length > 0 && (
          <details className="border-t border-white/10 pt-3 text-sm text-muted">
            <summary className="hover:text-gold">Demais indicados ({others.length})</summary>
            <ul className="mt-2 space-y-1">
              {others.map((nominee) => (
                <li key={nominee.id}>
                  <strong>{nominee.name}</strong>
                  {nominee.description && ` — “${nominee.description}”`}
                </li>
              ))}
            </ul>
          </details>
        )}
      </article>
    </motion.li>
  );
}

/** Placar das pessoas: jogos e momentos premiados ficam só nos cards das categorias. */
function Ranking({ awards }: { awards: HallEdition['awards'] }) {
  const people = awards.filter((a) => a.isPerson);
  if (people.length === 0) return null;
  const best = people[0]!.categories.length;

  return (
    <section className="space-y-3 rounded-2xl border border-gold/40 bg-panel p-5">
      <h3 className="text-xl text-gold">Quem mais ganhou</h3>
      <ol aria-label="Premiados" className="space-y-2">
        {people.map((person) => {
          const total = person.categories.length;
          // empatados dividem a mesma colocação
          const position = people.findIndex((p) => p.categories.length === total) + 1;
          return (
            <li
              key={person.key}
              className={`grid grid-cols-[2.5rem_1fr_auto] items-center gap-x-3 gap-y-1 rounded-xl px-3 py-2 ${
                total === best ? 'bg-gold/15' : 'bg-white/5'
              }`}
            >
              <span className="font-display text-xl text-gold">{position}º</span>
              <span className="min-w-0">
                <span className="block font-display text-lg break-words">{person.name}</span>
                <span className="hidden text-sm text-muted sm:block">{person.categories.join(' · ')}</span>
              </span>
              <span className="flex items-center gap-2 font-semibold whitespace-nowrap">
                <OscarIcon className="h-7 w-auto" />
                {total} {total === 1 ? 'prêmio' : 'prêmios'}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Charts({ edition }: { edition: HallEdition }) {
  const voted = edition.categories.filter((c) => c.votes.some((v) => v.votes > 0));
  if (voted.length === 0) return <p className="text-center text-muted">Sem votos para mostrar nesta edição.</p>;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      {voted.map((category) => (
        <VoteChart
          key={category.id}
          title={category.name}
          subtitle={`${edition.name} ${edition.year}`}
          votes={category.votes}
        />
      ))}
    </div>
  );
}

function Winners({ edition }: { edition: HallEdition }) {
  return (
    <>
      <Ranking awards={edition.awards} />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {edition.categories.map((category) => (
          <CategoryCard key={category.id} category={category} />
        ))}
      </ul>
    </>
  );
}

const VIEWS = [
  { id: 'winners', label: 'Ganhadores', Content: Winners },
  { id: 'votes', label: 'Votação por categoria', Content: Charts },
] as const;

function Editions() {
  const hall = useHall();
  const [view, setView] = useState<string>('winners');
  const [editionId, setEditionId] = useState('');

  if (hall.error) return <Message tone="error">{errorMessage(hall.error)}</Message>;
  if (!hall.data) return <Loading />;
  if (hall.data.length === 0) {
    return <p className="text-center text-muted">Os vencedores aparecem aqui depois da cerimônia.</p>;
  }
  const { Content } = VIEWS.find((v) => v.id === view) ?? VIEWS[0];
  // sem escolha, vale a mais recente
  const edition = hall.data.find((e) => e.id === editionId) ?? hall.data[0]!;

  function handleEdition(event: MouseEvent<HTMLButtonElement>) {
    setEditionId(event.currentTarget.value);
  }

  function handleView(event: MouseEvent<HTMLButtonElement>) {
    setView(event.currentTarget.value);
  }

  return (
    <>
      <nav aria-label="Edições" className="flex flex-wrap items-center justify-center gap-3">
        <span className="text-sm text-muted">Edição:</span>
        {hall.data.map((option) => (
          <button
            key={option.id}
            type="button"
            value={option.id}
            title={option.name}
            aria-pressed={option.id === edition.id}
            onClick={handleEdition}
            className={PILL}
          >
            {option.year}
          </button>
        ))}
      </nav>
      <section className="space-y-5">
        <header className="space-y-1 text-center">
          <h2 className="text-3xl">{edition.name}</h2>
          <p className="text-muted">
            {/* o nome costuma já trazer o ano */}
            {!edition.name.includes(String(edition.year)) && `${edition.year} · `}
            {edition.categories.length} {edition.categories.length === 1 ? 'categoria' : 'categorias'}
          </p>
        </header>
        <nav aria-label="Seções do Hall da Fama" className="flex flex-wrap justify-center gap-3">
          {VIEWS.map((option) => (
            <button
              key={option.id}
              type="button"
              value={option.id}
              aria-pressed={option.id === view}
              onClick={handleView}
              className={PILL}
            >
              {option.label}
            </button>
          ))}
        </nav>
        <Content key={edition.id} edition={edition} />
        <ExportButtons key={`export-${edition.id}`} edition={edition} />
      </section>
    </>
  );
}

export default function HallPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-12 px-6 py-8">
      <h1 className="text-center text-4xl text-gold">Hall da Fama</h1>
      {supabase ? <Editions /> : <Message>O histórico aparece quando o site for configurado.</Message>}
    </div>
  );
}
