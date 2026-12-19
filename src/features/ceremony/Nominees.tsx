import { AnimatePresence, motion, type TargetAndTransition } from 'motion/react';
import { useEffect, useState } from 'react';
import { CategoryHeader } from './CategoryHeader';
import { FitBox } from './FitBox';
import type { NomineeAnimation, Scene, SceneNominee } from './scene';

const CENTER = { opacity: 1, x: 0, y: 0, scale: 1, rotateY: 0 };
// Só transform e opacidade: fica fluido mesmo compartilhando a tela.
const ANIMATIONS: Record<NomineeAnimation, { from: TargetAndTransition; out: TargetAndTransition }> = {
  subir: { from: { opacity: 0, y: 120 }, out: { opacity: 0, y: -120 } },
  deslizar: { from: { opacity: 0, x: 400 }, out: { opacity: 0, x: -400 } },
  zoom: { from: { opacity: 0, scale: 0.4 }, out: { opacity: 0, scale: 1.3 } },
  girar: { from: { opacity: 0, rotateY: 90 }, out: { opacity: 0, rotateY: -90 } },
};
const ENTER = { duration: 0.6, ease: 'easeOut' } as const;
const PERSPECTIVE = { transformPerspective: 1200 };

function Spotlight({ nominee, animation }: { nominee: SceneNominee; animation: NomineeAnimation }) {
  const { from, out } = ANIMATIONS[animation];
  return (
    <motion.article
      initial={from}
      animate={CENTER}
      exit={out}
      transition={ENTER}
      style={PERSPECTIVE}
      className="flex w-[70cqw] max-w-4xl flex-col items-center gap-[2cqh] rounded-3xl border-2 border-gold/60 bg-black/80 p-[3cqh]"
    >
      {nominee.imageUrl && (
        <img src={nominee.imageUrl} alt="" className="max-h-[30cqh] rounded-2xl object-contain" />
      )}
      {nominee.description && <p className="text-[4.5cqh] leading-snug">“{nominee.description}”</p>}
      <p className="font-display text-[6cqh] text-gold">{nominee.name}</p>
    </motion.article>
  );
}

/** Um abaixo do outro; com muitos indicados, em colunas para caber na tela. */
function AllNominees({ nominees }: { nominees: SceneNominee[] }) {
  const count = nominees.length;
  const columns =
    count <= 3 ? 'w-[70cqw] grid-cols-1' : count <= 8 ? 'w-[92cqw] grid-cols-2' : 'w-[96cqw] grid-cols-3';
  return (
    <ul className={`grid gap-[1.5cqh] ${columns}`}>
      {nominees.map((nominee, index) => (
        <motion.li
          key={nominee.id}
          initial={ANIMATIONS.subir.from}
          animate={CENTER}
          transition={{ ...ENTER, delay: index * 0.12 }}
          className="flex items-center gap-[2cqh] rounded-2xl border border-gold/40 bg-black/70 p-[1.5cqh] text-left"
        >
          {nominee.imageUrl && (
            <img src={nominee.imageUrl} alt="" className="size-[16cqh] shrink-0 rounded-xl object-cover" />
          )}
          <div className="min-w-0">
            {nominee.description && <p className="text-[3.6cqh] leading-snug">“{nominee.description}”</p>}
            <p className="font-display text-[4.2cqh] text-gold">{nominee.name}</p>
          </div>
        </motion.li>
      ))}
    </ul>
  );
}

/** Apresenta um indicado por vez e, depois do último, mostra todos. */
export function Nominees({ scene }: { scene: Scene }) {
  // a cena é recriada a cada "cue", então a contagem sempre recomeça do primeiro
  const [index, setIndex] = useState(0);
  const current = scene.nominees[index];

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => setIndex((value) => value + 1), scene.nomineeSeconds * 1000);
    return () => clearTimeout(timer);
  }, [current, scene.nomineeSeconds]);

  return (
    <>
      <CategoryHeader
        title={scene.title}
        subtitle={current ? `Indicado ${index + 1} de ${scene.nominees.length}` : 'Os indicados são'}
      />
      <FitBox>
        {current ? (
          <AnimatePresence mode="wait">
            <Spotlight key={current.id} nominee={current} animation={scene.nomineeAnimation} />
          </AnimatePresence>
        ) : (
          <AllNominees nominees={scene.nominees} />
        )}
      </FitBox>
    </>
  );
}
