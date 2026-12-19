import confetti from 'canvas-confetti';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { CategoryHeader } from './CategoryHeader';
import { FitBox } from './FitBox';
import type { Scene, SceneNominee } from './scene';
import { Statuette } from './Statuette';

// Entra maior e assenta: partindo de pequeno (ou em 3D) o navegador amplia uma imagem pequena e ela fica embaçada.
const WINNER_FROM = { opacity: 0, scale: 1.18 };
const WINNER_TO = { opacity: 1, scale: 1 };
const WINNER_SPRING = { type: 'spring', duration: 1.4, delay: 0.4 } as const;

function useConfetti(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const options = { particleCount: 140, spread: 80, disableForReducedMotion: true, zIndex: 30 };
    const burst = () => {
      void confetti({ ...options, angle: 60, origin: { x: 0, y: 0.8 } });
      void confetti({ ...options, angle: 120, origin: { x: 1, y: 0.8 } });
    };
    const timers = [600, 1600, 3000].map((delay) => setTimeout(burst, delay));
    return () => {
      timers.forEach(clearTimeout);
      confetti.reset();
    };
  }, [active]);
}

/** Com um vencedor, estatueta ao lado da frase; em empate, um card ao lado do outro. */
function WinnerCard({ winner, single }: { winner: SceneNominee; single: boolean }) {
  return (
    <motion.article
      initial={WINNER_FROM}
      animate={WINNER_TO}
      transition={WINNER_SPRING}
      className={`flex items-center justify-center gap-[3cqh] rounded-3xl border-2 border-gold bg-black/90 p-[3cqh] shadow-[0_0_80px_-10px_var(--color-gold)] ${single ? 'max-w-[92cqw] flex-row' : 'max-w-[45cqw] flex-col'}`}
    >
      <Statuette name={winner.name} photoUrl={winner.photoUrl} />
      <div className="flex min-w-0 flex-col items-center gap-[2cqh]">
        <p className={`font-display leading-tight text-gold ${single ? 'text-[9cqh]' : 'text-[6cqh]'}`}>{winner.name}</p>
        {winner.description && (
          <blockquote
            className={`rounded-2xl border border-gold/60 bg-gold/10 px-[3cqh] py-[2cqh] leading-snug ${single ? 'max-w-[55cqw] text-[6cqh]' : 'text-[3.5cqh]'}`}
          >
            “{winner.description}”
          </blockquote>
        )}
        {/* imagem própria do indicado (um print, por exemplo), além da foto */}
        {winner.imageUrl && winner.imageUrl !== winner.photoUrl && (
          <img src={winner.imageUrl} alt="" className="max-h-[18cqh] rounded-xl" />
        )}
      </div>
    </motion.article>
  );
}

export function Winner({ scene }: { scene: Scene }) {
  useConfetti(scene.confetti);
  const single = scene.winners.length === 1;
  const who = single ? 'Vencedor' : 'Vencedores';

  return (
    <>
      <CategoryHeader
        title={scene.title}
        subtitle={scene.percent === null ? who : `${who} com ${scene.percent}% dos votos${single ? '' : ' cada'}`}
      />
      <FitBox>
        <div className="flex justify-center gap-[3cqw]">
          {scene.winners.map((winner) => (
            <WinnerCard key={winner.id} winner={winner} single={single} />
          ))}
        </div>
      </FitBox>
    </>
  );
}
