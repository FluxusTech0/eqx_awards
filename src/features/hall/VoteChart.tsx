import { Download } from 'lucide-react';
import { useState } from 'react';
import { errorMessage } from '../../lib/errors';
import type { HallVote } from './buildHall';
import { buildSlices, countLabel, formatShare, labelPosition } from './chart';
import { downloadChart } from './exportChart';

interface Props {
  title: string;
  /** edição, para identificar a imagem baixada */
  subtitle: string;
  votes: HallVote[];
}

/** Pizza em CSS puro (sem biblioteca), com legenda para quem não distingue as cores. */
export function VoteChart({ title, subtitle, votes }: Props) {
  const [error, setError] = useState('');
  const total = votes.reduce((sum, v) => sum + v.votes, 0);
  const slices = buildSlices(votes);
  const gradient = slices.map((s) => `${s.color} ${s.start}turn ${s.start + s.share}turn`).join(', ');

  async function handleDownload() {
    setError('');
    try {
      await downloadChart({ title, subtitle, slices });
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  return (
    <figure className="space-y-4 rounded-2xl border border-white/10 bg-panel p-6">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
        <span className="font-display text-xl text-gold">{title}</span>
        <span className="text-sm text-muted">{countLabel(total)}</span>
      </figcaption>
      <div className="flex flex-col items-center gap-6 sm:flex-row">
        <div
          aria-hidden
          className="relative size-52 shrink-0 rounded-full"
          style={{ background: `conic-gradient(${gradient})` }}
        >
          {slices
            // fatia muito fina não comporta o número; a legenda mostra
            .filter((s) => s.share >= 0.07)
            .map((s) => {
              const { x, y } = labelPosition(s);
              return (
                <span
                  key={s.id}
                  className="absolute -translate-1/2 text-sm font-semibold text-white [text-shadow:0_1px_3px_black]"
                  style={{ left: `${50 + 50 * x}%`, top: `${50 + 50 * y}%` }}
                >
                  {formatShare(s.share)}
                </span>
              );
            })}
        </div>
        <ul className="w-full min-w-0 flex-1 space-y-3 text-sm">
          {slices.map((s) => (
            <li key={s.id} className="space-y-1">
              <div className="flex gap-2">
                <span aria-hidden className="mt-1 size-3 shrink-0 rounded-full" style={{ background: s.color }} />
                <span className="min-w-0 flex-1 break-words">
                  {s.description && `“${s.description}” `}
                  <strong>{s.name}</strong>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatShare(s.share)}</span>
              </div>
              {/* barra: compara os indicados mais fácil que as fatias */}
              <div aria-hidden className="h-1.5 rounded-full bg-white/10">
                <div className="h-full rounded-full" style={{ width: `${s.share * 100}%`, background: s.color }} />
              </div>
            </li>
          ))}
        </ul>
      </div>
      <button
        type="button"
        onClick={handleDownload}
        aria-label={`Baixar imagem do gráfico ${title}`}
        className="ml-auto flex items-center gap-2 rounded-full border border-white/20 px-3 py-1.5 text-sm font-semibold transition hover:border-gold hover:text-gold"
      >
        <Download aria-hidden className="size-4" />
        Baixar imagem
      </button>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    </figure>
  );
}
