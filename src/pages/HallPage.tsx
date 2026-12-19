import { motion } from 'motion/react';
import { useState, type MouseEvent } from 'react';
import { OscarIcon } from '../components/ui/OscarIcon';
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

/** O vencedor dentro do card: foto, nome e a frase que ganhou. */
function Winner({ nominee }: { nominee: HallNominee }) {
  return (
    <div className="flex w-full flex-col items-center gap-3 text-center">
      {nominee.imageUrl && (
        <img
          src={nominee.imageUrl}
          alt=""
          loading="lazy"
          className="h-44 w-full rounded-xl border border-gold/30 bg-black/40 object-contain"
        />
      )}
      <p className="flex items-center justify-center gap-2 font-display text-2xl text-gold">
        <OscarIcon label="Vencedor" className="h-9 w-auto" />
        {nominee.name}
      </p>
      {nominee.description && (
        <blockquote className="w-full rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-lg">
          “{nominee.description}”
        </blockquote>
      )}
    </div>
  );
}

interface CardProps {
  category: HallEdition['categories'][number];
  number: number;
}

/** Mesmo estilo dos cards de categoria: o que está sob o mouse sobe e os outros recuam. */
function CategoryCard({ category, number }: CardProps) {
  const winners = category.nominees.filter((n) => n.isWinner);
  const others = category.nominees.filter((n) => !n.isWinner);

  return (
    // o <motion.li> faz a entrada; a opacidade do hover fica no filho para não brigar com ela
    <motion.li initial={HIDDEN} whileInView={SHOWN} viewport={ONCE}>
      <div className="h-full transition duration-300 group-hover/grid:opacity-55 hover:!opacity-100">
        <article className="group flex h-full flex-col gap-4 rounded-2xl border border-white/10 bg-panel p-6 transition duration-300 hover:-translate-y-2 hover:border-gold hover:shadow-[0_18px_50px_-18px_var(--color-gold)] motion-reduce:transform-none">
          <div className="flex items-start justify-between">
            <CategoryIcon category={category} className="size-16 transition group-hover:scale-110" />
            <span className="font-mono text-sm text-muted">{String(number).padStart(2, '0')}</span>
          </div>
          <h3 className="font-display text-xl">{category.name}</h3>
          <div className="flex flex-1 flex-col items-center gap-6 border-t border-white/10 pt-4">
            {winners.length === 0 && <p className="text-muted">Sem vencedor registrado.</p>}
            {winners.map((winner) => (
              <Winner key={winner.id} nominee={winner} />
            ))}
          </div>
          {/* com o gráfico, a legenda já lista todos */}
          {category.votes.length === 0 && others.length > 0 && (
            <details className="border-t border-white/10 pt-3 text-sm text-muted">
              <summary className="cursor-pointer group-hover:text-gold">Demais indicados ({others.length})</summary>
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
      </div>
    </motion.li>
  );
}

function Awards({ awards }: { awards: HallEdition['awards'] }) {
  if (awards.length === 0) return null;
  return (
    <ul aria-label="Premiados" className="flex flex-wrap justify-center gap-4">
      {awards.map((person) => (
        <li key={person.key} className="min-w-60 rounded-2xl border border-gold/50 bg-panel p-4 text-center">
          <p className="font-display text-2xl text-gold">{person.name}</p>
          <p className="flex items-center justify-center gap-2 font-semibold">
            <OscarIcon className="h-8 w-auto" />
            {person.categories.length} {person.categories.length === 1 ? 'prêmio' : 'prêmios'}
          </p>
          <ul className="mt-2 flex flex-wrap justify-center gap-2 text-sm">
            {person.categories.map((category) => (
              <li key={category} className="rounded-full border border-white/15 px-3 py-0.5">
                {category}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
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
      <Awards awards={edition.awards} />
      <ul className="group/grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {edition.categories.map((category, index) => (
          <CategoryCard key={category.id} category={category} number={index + 1} />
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

  if (hall.error) return <Message tone="error">{errorMessage(hall.error)}</Message>;
  if (!hall.data) return <Loading />;
  if (hall.data.length === 0) {
    return <p className="text-center text-muted">Os vencedores aparecem aqui depois da cerimônia.</p>;
  }
  const { Content } = VIEWS.find((v) => v.id === view) ?? VIEWS[0];

  function handleView(event: MouseEvent<HTMLButtonElement>) {
    setView(event.currentTarget.value);
  }

  return (
    <>
      <nav aria-label="Seções do Hall da Fama" className="flex flex-wrap justify-center gap-3">
        {VIEWS.map((option) => (
          <button
            key={option.id}
            type="button"
            value={option.id}
            aria-pressed={option.id === view}
            onClick={handleView}
            className="rounded-full border border-white/25 px-5 py-2 font-semibold transition hover:border-gold hover:text-gold aria-pressed:border-gold aria-pressed:bg-gold aria-pressed:text-black"
          >
            {option.label}
          </button>
        ))}
      </nav>
      {hall.data.map((edition) => (
        <section key={edition.id} className="space-y-5">
          <h2 className="text-center text-3xl">
            {edition.name} <span className="text-gold">{edition.year}</span>
          </h2>
          <ExportButtons edition={edition} />
          <Content edition={edition} />
        </section>
      ))}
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
