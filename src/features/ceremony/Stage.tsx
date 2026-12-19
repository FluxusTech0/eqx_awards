import { motion } from 'motion/react';
import { useEffect, useState, type CSSProperties } from 'react';
import { StageLights } from '../../components/ui/effects';
import { OscarIcon } from '../../components/ui/OscarIcon';
import { CategoryHeader } from './CategoryHeader';
import { Envelope } from './Envelope';
import { Nominees } from './Nominees';
import type { Scene } from './scene';
import { Winner } from './Winner';

const RISE = { hidden: { opacity: 0, y: 40 }, shown: { opacity: 1, y: 0 } };
const STAGGER = { hidden: {}, shown: { transition: { staggerChildren: 0.6, delayChildren: 0.8 } } };
const FADE_IN = { opacity: 1 };
const INVISIBLE = { opacity: 0 };
const SLOW = { duration: 1.2 };
const SHAKE = { rotate: [0, -6, 6, -4, 4, 0], scale: [1, 1.08, 1] };
const SHAKING = { duration: 1.1, repeat: Infinity };
const CURTAIN = { duration: 2.2, ease: 'easeInOut', delay: 0.3 } as const;
const OPEN_LEFT = { x: '-100%' };
const OPEN_RIGHT = { x: '100%' };
const CURTAIN_CLASS =
  'pointer-events-none absolute inset-y-0 z-20 w-1/2 bg-[repeating-linear-gradient(90deg,#4a0710,#7a0f1c_6%,#3a050c_12%)]';

const SWING = { '--sway-from': '-7deg', '--sway-to': '7deg', animationDuration: '1.8s' } as CSSProperties;

function Brand({ scene }: { scene: Scene }) {
  return (
    <motion.div variants={RISE} className="flex flex-col items-center gap-[2cqh]">
      {scene.logoUrl ? (
        <img src={scene.logoUrl} alt="" className="max-h-[28cqh]" />
      ) : (
        // quem balança é a caixa; o brilho fica na imagem parada, para não pesar
        <div style={SWING} className="origin-bottom will-change-transform motion-safe:animate-sway">
          <OscarIcon className="h-[36cqh] w-auto drop-shadow-[0_0_40px_var(--color-gold)]" />
        </div>
      )}
      <h1 className="text-[9cqh] leading-tight text-gold">{scene.siteName}</h1>
      <p className="text-[3cqh] tracking-[0.6em] text-muted">{scene.year}</p>
    </motion.div>
  );
}

function Countdown({ seconds }: { seconds: number }) {
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  if (left <= 0) return null;
  return (
    <p aria-live="polite" className="font-display text-[12cqh] text-white">
      {left}
    </p>
  );
}

function Opening({ scene }: { scene: Scene }) {
  return (
    <>
      <motion.div aria-hidden className={`${CURTAIN_CLASS} left-0`} animate={OPEN_LEFT} transition={CURTAIN} />
      <motion.div aria-hidden className={`${CURTAIN_CLASS} right-0`} animate={OPEN_RIGHT} transition={CURTAIN} />
      <Brand scene={scene} />
      {scene.text && (
        <motion.p variants={RISE} className="max-w-[70vw] text-[3.5cqh]">
          {scene.text}
        </motion.p>
      )}
      {scene.countdown > 0 && <Countdown seconds={scene.countdown} />}
    </>
  );
}

const SPIN_IN = { hidden: { opacity: 0, scale: 0.3, rotateY: 360 }, shown: { opacity: 1, scale: 1, rotateY: 0 } };

function CategoryTitle({ scene }: { scene: Scene }) {
  return (
    <>
      <motion.div variants={SPIN_IN} transition={SLOW} className="motion-safe:animate-float">
        <OscarIcon className="h-[26cqh] w-auto drop-shadow-[0_0_35px_var(--color-gold)]" />
      </motion.div>
      {scene.icon && (
        <motion.p variants={RISE} className="text-[12cqh]">
          {scene.icon}
        </motion.p>
      )}
      <motion.h1 variants={RISE} className="text-[10cqh] uppercase leading-tight text-gold">
        {scene.title}
      </motion.h1>
      {scene.text && (
        <motion.p variants={RISE} className="max-w-[70vw] text-[3.5cqh] text-muted">
          {scene.text}
        </motion.p>
      )}
    </>
  );
}

function Suspense({ scene }: { scene: Scene }) {
  return (
    <>
      <CategoryHeader title={scene.title} subtitle="Quem leva?" />
      <motion.div animate={SHAKE} transition={SHAKING}>
        <Envelope siteName={scene.siteName} />
      </motion.div>
      <p className="text-[4cqh] tracking-[0.3em]">E O VENCEDOR É…</p>
    </>
  );
}

/** A carta abre e anuncia a porcentagem, ainda sem dizer o nome. */
function Opened({ scene }: { scene: Scene }) {
  return (
    // espaço em cima para a carta subir
    <div className="mt-[14cqh]">
      <Envelope siteName={scene.siteName} open>
        <p className="font-display text-[3cqh] uppercase">{scene.title}</p>
        {scene.percent !== null && (
          <p className="font-display text-[7cqh] leading-none text-[#8a6a14]">Com {scene.percent}%</p>
        )}
        <p className="text-[2.8cqh] leading-tight">
          {scene.percent === null ? 'E o vencedor é…' : 'dos votos, o vencedor é…'}
        </p>
      </Envelope>
    </div>
  );
}

function Finale({ scene }: { scene: Scene }) {
  return (
    <>
      <Brand scene={scene} />
      <motion.p variants={RISE} className="max-w-[70vw] text-[4cqh]">
        {scene.text || 'Até a próxima edição!'}
      </motion.p>
    </>
  );
}

const SCREENS = {
  waiting: ({ scene }: { scene: Scene }) => <Brand scene={scene} />,
  opening: Opening,
  category: CategoryTitle,
  nominees: Nominees,
  suspense: Suspense,
  envelope: Opened,
  winner: Winner,
  finale: Finale,
};

export function Stage({ scene }: { scene: Scene }) {
  const Content = SCREENS[scene.screen];
  const dark = scene.screen === 'suspense' || scene.screen === 'envelope';

  return (
    <div className="absolute inset-0 overflow-hidden bg-black text-center [container-type:size]">
      {scene.backgroundUrl && (
        <img
          src={scene.backgroundUrl}
          alt=""
          className={`absolute inset-0 size-full object-cover transition-opacity duration-1000 ${dark ? 'opacity-10' : 'opacity-35'}`}
        />
      )}
      {/* holofotes e brilhos; no suspense o palco escurece */}
      {!dark && <StageLights />}
      {!dark && (
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--color-gold)_22%,transparent),transparent_60%)]" />
      )}
      {/* a key reinicia as animações a cada cena ou repetição */}
      <motion.div
        key={scene.cue}
        initial={INVISIBLE}
        animate={FADE_IN}
        transition={SLOW}
        className="absolute inset-0 z-10"
      >
        <motion.div
          initial="hidden"
          animate="shown"
          variants={STAGGER}
          className="flex size-full flex-col items-center justify-center gap-[2.5cqh] p-[2cqh]"
        >
          <Content scene={scene} />
        </motion.div>
      </motion.div>
    </div>
  );
}
