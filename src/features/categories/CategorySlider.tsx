import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type MouseEvent } from 'react';
import type { ActiveCategory } from '../home/useActiveEvent';
import { CategoryIcon } from './CategoryIcon';

const ENTER = { opacity: 0, x: 80 };
const CENTER = { opacity: 1, x: 0 };
const EXIT = { opacity: 0, x: -80 };
const SLIDE = { duration: 0.6, ease: 'easeOut' } as const;
const ARROW = 'rounded-full border border-white/20 bg-black/40 p-2 transition hover:border-gold hover:text-gold';

/** Vitrine que passa sozinha pelas categorias; só para se a pessoa apertar "Pausar". */
export function CategorySlider({ categories }: { categories: ActiveCategory[] }) {
  const [position, setPosition] = useState(0);
  const [paused, setPaused] = useState(false);
  const total = categories.length;
  const index = position % total;
  const category = categories[index] as ActiveCategory;

  useEffect(() => {
    if (paused || total < 2) return;
    const timer = setTimeout(() => setPosition(index + 1), 3500);
    return () => clearTimeout(timer);
  }, [index, paused, total]);

  function togglePause() {
    setPaused((value) => !value);
  }
  function previous() {
    setPosition((index - 1 + total) % total);
  }
  function next() {
    setPosition(index + 1);
  }
  function goTo(event: MouseEvent<HTMLButtonElement>) {
    setPosition(Number(event.currentTarget.value));
  }

  return (
    <div
      aria-roledescription="carrossel"
      aria-label="Categorias em destaque"
      className="relative overflow-hidden rounded-3xl border border-gold/30 bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--color-gold)_25%,transparent),transparent_70%)] px-4 py-10 text-center"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={category.id}
          initial={ENTER}
          animate={CENTER}
          exit={EXIT}
          transition={SLIDE}
          className="flex min-h-64 flex-col items-center justify-center gap-4"
        >
          <CategoryIcon category={category} className="size-32 text-2xl shadow-[0_0_70px_-10px_var(--color-gold)]" />
          <p className="text-xs tracking-[0.5em] text-muted">
            PRÊMIO {index + 1} DE {total}
          </p>
          <h2 className="text-3xl text-gold sm:text-5xl">{category.name}</h2>
          {category.description && <p className="max-w-xl text-muted">{category.description}</p>}
        </motion.div>
      </AnimatePresence>
      {total > 1 && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button type="button" className={ARROW} onClick={previous} aria-label="Categoria anterior">
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          {categories.map((item, dot) => (
            <button
              key={item.id}
              type="button"
              value={dot}
              onClick={goTo}
              aria-label={item.name}
              aria-current={dot === index}
              className={`h-2 rounded-full transition-all ${dot === index ? 'w-8 bg-gold' : 'w-2 bg-white/25'}`}
            />
          ))}
          <button type="button" className={ARROW} onClick={next} aria-label="Próxima categoria">
            <ChevronRight aria-hidden className="size-5" />
          </button>
          <button type="button" className={ARROW} onClick={togglePause} aria-label={paused ? 'Retomar' : 'Pausar'}>
            {paused ? <Play aria-hidden className="size-5" /> : <Pause aria-hidden className="size-5" />}
          </button>
        </div>
      )}
    </div>
  );
}
