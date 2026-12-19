import { motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { OscarIcon } from '../../components/ui/OscarIcon';

/** Tempo da carta abrindo, antes de o vencedor aparecer. */
export const ENVELOPE_MS = 6500;

const CLOSED = { rotateX: 0 };
const OPENED = { rotateX: 180 };
const FLAP = { duration: 0.9, delay: 0.6 };
const HIDDEN_LETTER = { y: '0%', scale: 1 };
// sai inteiro por cima do envelope e só então vem para a frente
const SHOWN_LETTER = { y: ['0%', '-108%', '-20%'], scale: [1, 1, 1.35] };
const RISE = { duration: 2.4, delay: 1.6, times: [0, 0.55, 1] };
const FLAP_BEHIND_MS = 1050;
const LETTER_FRONT_MS = (RISE.delay + RISE.duration * RISE.times[1]!) * 1000;
const SEAL_OUT = { opacity: 0, scale: 1.8 };
const SEAL = { duration: 0.5 };

function useDelayed(active: boolean, delay: number) {
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setDone(true), delay);
    return () => clearTimeout(timer);
  }, [active, delay]);

  return done;
}

interface Props {
  siteName: string;
  open?: boolean;
  /** o que está escrito na carta */
  children?: ReactNode;
}

/** Envelope com o nome da premiação. Anima só transform e opacidade. */
export function Envelope({ siteName, open = false, children }: Props) {
  // as camadas trocam por tempo: animar o z-index faria o papel aparecer antes de sair
  const flapBehind = useDelayed(open, FLAP_BEHIND_MS);
  const letterInFront = useDelayed(open, LETTER_FRONT_MS);

  return (
    <div className="relative h-[38cqh] w-[62cqh] [perspective:1200px]">
      <div className="absolute inset-0 rounded-[2cqh] border-2 border-gold bg-[#2a1d05]" />

      {children && (
        <motion.div
          initial={HIDDEN_LETTER}
          animate={open ? SHOWN_LETTER : HIDDEN_LETTER}
          transition={RISE}
          className={`${letterInFront ? 'z-40' : 'z-10'} absolute inset-x-[4%] inset-y-[6%] flex flex-col items-center justify-center gap-[1cqh] rounded-[1.5cqh] border-4 border-double border-gold bg-[#fbf3da] p-[2cqh] text-black`}
        >
          {children}
        </motion.div>
      )}

      {/* bolso da frente */}
      <div className="absolute inset-0 z-20 rounded-[2cqh] bg-gradient-to-t from-[#8a6a14] to-[#d4af37] [clip-path:polygon(0_0,50%_52%,100%_0,100%_100%,0_100%)]" />
      <p className="absolute inset-x-[8%] bottom-[6%] z-20 font-display text-[3cqh] leading-tight text-black">
        {siteName}
      </p>

      {/* aba */}
      <motion.div
        aria-hidden
        initial={CLOSED}
        animate={open ? OPENED : CLOSED}
        transition={FLAP}
        className={`${flapBehind ? 'z-0' : 'z-30'} absolute inset-x-0 top-0 h-[55%] origin-top bg-gradient-to-b from-[#f0d678] to-[#b8921f] [clip-path:polygon(0_0,100%_0,50%_100%)]`}
      />

      <motion.div
        aria-hidden
        animate={open ? SEAL_OUT : undefined}
        transition={SEAL}
        className="absolute top-[52%] left-1/2 z-30 -mt-[5cqh] -ml-[5cqh] grid size-[10cqh] place-content-center rounded-full border-2 border-gold bg-[#6d0f18] shadow-lg"
      >
        <OscarIcon className="h-[7cqh] w-auto" />
      </motion.div>
    </div>
  );
}
