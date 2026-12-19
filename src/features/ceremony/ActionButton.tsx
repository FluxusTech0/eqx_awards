import { motion } from 'motion/react';
import type { ComponentType } from 'react';

const ENTER = { opacity: 0, scale: 0.85, y: 12 };
const SHOWN = { opacity: 1, scale: 1, y: 0 };
const HOVER = { scale: 1.04 };
const TAP = { scale: 0.95 };

interface Props {
  icon: ComponentType<{ className?: string }>;
  label: string;
  hint: string;
  onClick: () => void;
  disabled?: boolean;
}

/** O próximo passo do roteiro: um botão grande, com um halo que chama o olho. */
export function ActionButton({ icon: Icon, label, hint, onClick, disabled = false }: Props) {
  return (
    <div className="flex flex-col items-center gap-1.5 text-center">
      {/* a key troca o elemento a cada passo, repetindo a entrada */}
      <motion.div key={label} initial={ENTER} animate={SHOWN} className="relative w-full max-w-sm">
        {!disabled && (
          <span aria-hidden className="absolute inset-0 rounded-2xl border-2 border-gold motion-safe:animate-halo" />
        )}
        <motion.button
          type="button"
          onClick={onClick}
          disabled={disabled}
          whileHover={disabled ? undefined : HOVER}
          whileTap={disabled ? undefined : TAP}
          className="relative flex w-full items-center justify-center gap-4 rounded-2xl bg-gradient-to-r from-amber-600 via-gold to-amber-300 px-6 py-3.5 font-display text-xl text-black shadow-[0_0_40px_-10px_var(--color-gold)] disabled:opacity-40"
        >
          <Icon aria-hidden className="size-7 shrink-0" />
          {label}
        </motion.button>
      </motion.div>
      <p className="text-sm text-muted">{hint}</p>
    </div>
  );
}
