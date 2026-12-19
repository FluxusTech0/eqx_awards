import { ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import type { ActiveCategory } from '../home/useActiveEvent';
import { CategoryDialog } from './CategoryDialog';
import { CategoryIcon } from './CategoryIcon';

const HIDDEN = { opacity: 0, y: 40 };
const SHOWN = { opacity: 1, y: 0 };

interface CardProps {
  category: ActiveCategory;
  number: number;
  onOpen: (category: ActiveCategory) => void;
}

function CategoryCard({ category, number, onOpen }: CardProps) {
  function handleOpen() {
    onOpen(category);
  }

  return (
    // o card sob o mouse sobe e brilha; os outros recuam.
    // o <motion.li> faz a entrada; a opacidade do hover fica no filho para não brigar com ela
    <motion.li initial={HIDDEN} animate={SHOWN} transition={{ delay: 0.1 * number, duration: 0.4 }}>
      <div className="h-full transition duration-300 group-hover/grid:opacity-55 hover:!opacity-100">
        <button
          type="button"
          onClick={handleOpen}
          className="group flex size-full flex-col gap-4 rounded-2xl border border-white/10 bg-panel p-6 text-left transition duration-300 hover:-translate-y-2 hover:scale-[1.02] hover:border-gold hover:shadow-[0_18px_50px_-18px_var(--color-gold)] motion-reduce:transform-none"
        >
          <span className="flex w-full items-start justify-between">
            <CategoryIcon category={category} className="size-16 transition group-hover:scale-110" />
            <span className="font-mono text-sm text-muted">{String(number).padStart(2, '0')}</span>
          </span>
          <span className="font-display text-xl">{category.name}</span>
          {category.description && <span className="flex-1 text-sm text-muted">{category.description}</span>}
          <span className="mt-auto flex w-full items-center justify-between border-t border-white/10 pt-4 text-sm text-muted group-hover:text-gold">
            Ver concorrentes
            <ArrowRight aria-hidden className="size-5 text-gold transition group-hover:translate-x-1" />
          </span>
        </button>
      </div>
    </motion.li>
  );
}

/** Cards das categorias; o clique abre o pop-up com quem concorre. */
export function CategoryGrid({ categories }: { categories: ActiveCategory[] }) {
  const [open, setOpen] = useState<ActiveCategory | null>(null);

  function close() {
    setOpen(null);
  }

  return (
    <>
      <ul className="group/grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category, index) => (
          <CategoryCard key={category.id} category={category} number={index + 1} onOpen={setOpen} />
        ))}
      </ul>
      {open && <CategoryDialog category={open} onClose={close} />}
    </>
  );
}
