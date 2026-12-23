import { motion } from 'motion/react';
import { Loading, Message } from '../components/ui/feedback';
import { OscarIcon } from '../components/ui/OscarIcon';
import { countLabel, formatShare } from '../features/hall/chart';
import { useHall } from '../features/hall/useHall';
import { buildStats, type Duel, type Medalist, type Stats, type Winning } from '../features/stats/buildStats';
import { errorMessage } from '../lib/errors';
import { supabase } from '../lib/supabase';

const HIDDEN = { opacity: 0, y: 24 };
const SHOWN = { opacity: 1, y: 0 };
const ONCE = { once: true };
const PANEL = 'rounded-2xl border border-white/10 bg-panel p-5';

function Numbers({ stats }: { stats: Stats }) {
  const items = [
    ['edições', stats.years.length],
    ['categorias disputadas', stats.categories],
    ['votos', stats.votes],
    ['frases campeãs', stats.phrases],
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className={`${PANEL} flex flex-col-reverse text-center`}>
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="font-display text-4xl text-gold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Record({ title, help, winning }: { title: string; help: string; winning: Winning }) {
  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-gold/50 bg-gold/10 p-5">
      <header>
        <h3 className="text-xl text-gold">{title}</h3>
        <p className="text-sm text-muted">{help}</p>
      </header>
      <p className="font-display text-5xl">{formatShare(winning.share)}</p>
      <p className="font-display text-2xl break-words text-gold">{winning.name}</p>
      {winning.phrase && <blockquote className="text-lg">“{winning.phrase}”</blockquote>}
      <p className="mt-auto text-sm text-muted">
        {winning.category} · {winning.year} · {winning.votes} de {countLabel(winning.total)}
      </p>
    </article>
  );
}

/** Pessoas x anos: quanto mais forte o quadrado, mais prêmios naquele ano. */
function MedalTable({ medals, years }: { medals: Medalist[]; years: number[] }) {
  const most = Math.max(1, ...medals.flatMap((m) => Object.values(m.byYear)));
  return (
    <section className={`${PANEL} space-y-3`}>
      <header>
        <h2 className="text-2xl text-gold">Quadro de medalhas de todos os tempos</h2>
        <p className="text-sm text-muted">Prêmios de cada pessoa, ano a ano.</p>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 text-center">
          <thead className="text-sm text-muted">
            <tr>
              <th scope="col" className="text-left">Quem</th>
              {years.map((year) => (
                <th key={year} scope="col">{year}</th>
              ))}
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {medals.map((person, index) => (
              <tr key={person.key}>
                <th scope="row" className="pr-3 text-left font-display whitespace-nowrap">
                  {index === 0 && <OscarIcon className="mr-1 inline h-6 w-auto" />}
                  {person.name}
                </th>
                {years.map((year) => {
                  const won = person.byYear[year] ?? 0;
                  return (
                    <td
                      key={year}
                      className="min-w-12 rounded-lg bg-white/5 py-2 font-semibold"
                      style={
                        won
                          ? { background: `color-mix(in srgb, var(--color-gold) ${25 + (75 * won) / most}%, transparent)`, color: 'black' }
                          : undefined
                      }
                    >
                      {won || <span className="text-muted">–</span>}
                    </td>
                  );
                })}
                <td className="font-display text-xl text-gold">{person.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** A mesma categoria, um campeão por ano, lado a lado. */
function DuelRow({ duel }: { duel: Duel }) {
  return (
    <motion.li initial={HIDDEN} whileInView={SHOWN} viewport={ONCE} className={`${PANEL} space-y-3`}>
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-xl text-gold">{duel.name}</h3>
        {duel.repeat.map((champion) => (
          <span key={champion.name} className="rounded-full bg-gold px-3 py-0.5 text-sm font-semibold text-black">
            {champion.name} levou {champion.times} vezes
          </span>
        ))}
      </header>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {duel.years.map(({ year, winners }) => {
          const top = duel.best > 0 && winners.some((w) => w.share === duel.best);
          return (
            <li
              key={year}
              className={`flex flex-col gap-2 rounded-xl border p-3 ${top ? 'border-gold bg-gold/10' : 'border-white/10'}`}
            >
              <p className="flex justify-between gap-2 text-sm text-muted">
                <span>{year}</span>
                {top && <span className="font-semibold text-gold">mais forte</span>}
              </p>
              {winners.map((winner) => (
                <div key={winner.name + winner.phrase} className="flex flex-1 flex-col gap-2">
                  <p className="font-display text-lg break-words">{winner.name}</p>
                  {winner.phrase && <blockquote>“{winner.phrase}”</blockquote>}
                  {winner.total > 0 && (
                    <div className="mt-auto space-y-1">
                      <p className="text-right text-sm font-semibold text-gold tabular-nums">{formatShare(winner.share)}</p>
                      <div aria-hidden className="h-1.5 rounded-full bg-white/10">
                        <div className="h-full rounded-full bg-gold" style={{ width: `${winner.share * 100}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </li>
          );
        })}
      </ol>
    </motion.li>
  );
}

function Content() {
  const hall = useHall();
  if (hall.error) return <Message tone="error">{errorMessage(hall.error)}</Message>;
  if (!hall.data) return <Loading />;
  if (hall.data.length === 0) {
    return <p className="text-center text-muted">As estatísticas aparecem depois da primeira cerimônia.</p>;
  }
  const stats = buildStats(hall.data);

  return (
    <>
      <Numbers stats={stats} />
      {stats.landslide && stats.tightest && (
        <div className="grid gap-4 md:grid-cols-2">
          <Record title="A maior lavada" help="O campeão que ficou com a maior parte dos votos." winning={stats.landslide} />
          <Record title="A vitória mais suada" help="O campeão que venceu com a menor parte dos votos." winning={stats.tightest} />
        </div>
      )}
      {stats.medals.length > 0 && <MedalTable medals={stats.medals} years={stats.years} />}
      <section className="space-y-4">
        <header className="text-center">
          <h2 className="text-3xl">Duelo através dos anos</h2>
          <p className="text-muted">
            Os campeões da mesma categoria, lado a lado. A comparação é pela porcentagem, porque o número de votantes muda.
          </p>
        </header>
        {stats.duels.length === 0 && (
          <p className="text-center text-muted">Ainda não há categoria repetida em dois anos.</p>
        )}
        <ul className="space-y-4">
          {stats.duels.map((duel) => (
            <DuelRow key={duel.key} duel={duel} />
          ))}
        </ul>
      </section>
    </>
  );
}

export default function StatsPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-6 py-8">
      <h1 className="text-center text-4xl text-gold">Estatísticas</h1>
      {supabase ? <Content /> : <Message>As estatísticas aparecem quando o site for configurado.</Message>}
    </div>
  );
}
