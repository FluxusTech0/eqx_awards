import { motion, useReducedMotion } from 'motion/react';
import type { CSSProperties } from 'react';

// Posições "espalhadas" fixas: o mesmo desenho a cada renderização.
const spread = (index: number, step: number) => (index * step) % 100;
const scatter = (seed: number) => Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 100;

// Atraso negativo: a tela já abre com as animações em andamento.
const DUST = Array.from({ length: 16 }, (_, i) => ({
  left: `${spread(i, 37)}%`,
  width: 2 + (i % 3),
  height: 2 + (i % 3),
  animationDuration: `${12 + (i % 7) * 2}s`,
  animationDelay: `-${i * 1.7}s`,
}));

/** Poeira dourada subindo devagar atrás da página. */
export function GoldDust() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden motion-reduce:hidden">
      {DUST.map((style, i) => (
        <span key={i} style={style} className="absolute -bottom-2 animate-rise rounded-full bg-gold opacity-0" />
      ))}
    </div>
  );
}

const COLORS = ['#d4af37', '#f5e6a8', '#ffffff', '#b8860b'];
const CONFETTI = Array.from({ length: 60 }, (_, i) => ({
  style: { left: `${spread(i, 61)}%`, backgroundColor: COLORS[i % COLORS.length] },
  animate: { y: '110vh', x: ((i % 9) - 4) * 18, rotate: (i % 2 ? 1 : -1) * 720 },
  transition: { duration: 3 + (i % 5) * 0.5, delay: (i % 20) * 0.12, ease: 'easeIn' as const },
}));
const ABOVE = { y: '-5vh' };

/** Uma chuva de confete, uma vez. */
export function Confetti() {
  if (useReducedMotion()) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {CONFETTI.map((piece, i) => (
        <motion.span
          key={i}
          initial={ABOVE}
          animate={piece.animate}
          transition={piece.transition}
          style={piece.style}
          className="absolute top-0 h-3 w-2 rounded-sm"
        />
      ))}
    </div>
  );
}

const GLINTS = Array.from({ length: 28 }, (_, i) => ({
  left: `${scatter(i + 1)}%`,
  top: `${scatter(i + 101)}%`,
  width: 6 + (i % 5) * 4,
  animationDuration: `${1.8 + (i % 5) * 0.6}s`,
  animationDelay: `-${(i % 11) * 0.35}s`,
}));
const beam = (from: number, to: number, seconds: number) =>
  ({ '--sway-from': `${from}deg`, '--sway-to': `${to}deg`, animationDuration: `${seconds}s` }) as CSSProperties;
const BEAMS = [
  { place: 'left-[8%]', style: beam(-28, 4, 5) },
  { place: 'left-[45%]', style: beam(14, -14, 6) },
  { place: 'right-[8%]', style: beam(28, -4, 5.5) },
];

/** Holofotes varrendo o palco e brilhos piscando. */
export function StageLights() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      {BEAMS.map(({ place, style }) => (
        <div
          key={place}
          style={style}
          className={`absolute -top-10 h-[115vh] w-56 origin-top bg-gradient-to-b from-gold/30 via-gold/10 to-transparent will-change-transform [clip-path:polygon(44%_0,56%_0,100%_100%,0_100%)] motion-safe:animate-sway ${place}`}
        />
      ))}
      {GLINTS.map((style, i) => (
        <span
          key={i}
          style={style}
          // no celular, metade dos brilhos
          className="absolute aspect-square bg-amber-100 opacity-40 [clip-path:polygon(50%_0,60%_40%,100%_50%,60%_60%,50%_100%,40%_60%,0_50%,40%_40%)] motion-safe:animate-twinkle max-sm:odd:hidden"
        />
      ))}
    </div>
  );
}
