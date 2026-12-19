import { Check, ChevronLeft, ChevronRight, Quote } from 'lucide-react';
import { motion } from 'motion/react';
import { startTransition, useActionState, useRef, useState, type ChangeEvent } from 'react';
import { OscarIcon } from '../../components/ui/OscarIcon';
import { Button } from '../../components/ui/Button';
import { Message } from '../../components/ui/feedback';
import { errorMessage } from '../../lib/errors';
import { castVote } from './api';

export interface BallotNominee {
  id: string;
  name: string;
  description: string | null;
  imageUrl?: string;
}

export interface BallotCategory {
  id: string;
  name: string;
  description: string | null;
  nominees: BallotNominee[];
}

/** categoria -> indicado */
export type Choices = Record<string, string>;

interface Props {
  categories: BallotCategory[];
  saved: Choices;
  allowChange: boolean;
  onSaved: () => Promise<unknown>;
}

interface State {
  saved?: number;
  errors: string[];
}

interface CardProps {
  categoryId: string;
  nominee: BallotNominee;
  checked: boolean;
  disabled: boolean;
  onChoose: (event: ChangeEvent<HTMLInputElement>) => void;
}

const HOVER = { y: -4 };

function NomineeCard({ categoryId, nominee, checked, disabled, onChoose }: CardProps) {
  return (
    <motion.label
      whileHover={disabled ? undefined : HOVER}
      className={`relative flex cursor-pointer flex-col gap-4 rounded-2xl border-2 bg-panel p-4 pr-12 transition sm:flex-row sm:items-center sm:gap-5 has-focus-visible:outline-2 has-focus-visible:outline-gold has-disabled:cursor-default ${
        checked ? 'border-gold shadow-[0_0_30px_-8px_var(--color-gold)]' : 'border-white/10'
      }`}
    >
      <input
        type="radio"
        className="sr-only"
        name={categoryId}
        value={nominee.id}
        checked={checked}
        disabled={disabled}
        onChange={onChoose}
      />
      {checked && (
        <Check aria-hidden className="absolute top-3 right-3 size-7 rounded-full bg-gold p-1 text-black" />
      )}
      {nominee.imageUrl && (
        <img src={nominee.imageUrl} alt="" className="h-40 w-full shrink-0 rounded-xl object-cover sm:size-28" />
      )}
      <span className="flex w-full min-w-0 flex-col gap-1.5 sm:flex-1">
        {nominee.description ? (
          <>
            {/* a frase é o destaque; o nome assina embaixo */}
            <Quote aria-hidden className="size-5 fill-gold text-gold opacity-70" />
            <span className="font-display text-lg leading-relaxed break-words sm:text-xl">{nominee.description}</span>
            <span className="font-semibold text-gold">— {nominee.name}</span>
          </>
        ) : (
          <span className="font-display text-2xl break-words sm:text-3xl">{nominee.name}</span>
        )}
      </span>
    </motion.label>
  );
}

export function Ballot({ categories, saved, allowChange, onSaved }: Props) {
  const [choices, setChoices] = useState<Choices>(saved);
  const [confirming, setConfirming] = useState(false);
  // um prêmio por tela; quem volta recomeça no primeiro que ainda não votou
  const [step, setStep] = useState(() => Math.max(0, categories.findIndex((c) => !saved[c.id])));
  const top = useRef<HTMLDivElement>(null);

  const index = Math.min(step, categories.length - 1);
  const category = categories[index];
  const isLast = index === categories.length - 1;
  // categoria sem indicados não pode travar o caminho
  const answered = !category || category.nominees.length === 0 || Boolean(choices[category.id]);
  const pending = categories.filter((c) => choices[c.id] && choices[c.id] !== saved[c.id]);

  async function send(): Promise<State> {
    const errors: string[] = [];
    let count = 0;
    // Um por vez: uma categoria com problema não impede as outras.
    for (const category of pending) {
      try {
        await castVote(category.id, choices[category.id] as string);
        count += 1;
      } catch (cause) {
        errors.push(`${category.name}: ${errorMessage(cause)}`);
      }
    }
    await onSaved();
    setConfirming(false);
    return { saved: count, errors };
  }

  const [result, submit, isSending] = useActionState(send, { errors: [] });

  function handleChoose(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    setChoices((previous) => ({ ...previous, [name]: value }));
    setConfirming(false);
  }
  function review() {
    setConfirming(true);
  }
  function cancel() {
    setConfirming(false);
  }
  function confirm() {
    startTransition(submit);
  }
  function goTo(next: number) {
    setStep(next);
    setConfirming(false);
    top.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }
  function previous() {
    goTo(index - 1);
  }
  function next() {
    goTo(index + 1);
  }

  if (!category) return null;

  return (
    <div ref={top} className="mx-auto max-w-2xl scroll-mt-24 space-y-6">
      <div className="space-y-2">
        <p className="text-center text-sm tracking-widest text-muted uppercase" aria-live="polite">
          Prêmio {index + 1} de {categories.length}
        </p>
        <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full origin-left rounded-full bg-gold transition-transform duration-300"
            style={{ transform: `scaleX(${(index + 1) / categories.length})` }}
          />
        </div>
      </div>

      {/* a key refaz a entrada a cada categoria */}
      <fieldset key={category.id} className="min-w-0 motion-safe:animate-pop">
        {/* float: único jeito confiável de centralizar o título de um fieldset */}
        <legend className="float-left w-full text-center">
          <span aria-hidden className="flex items-center justify-center gap-3 text-gold">
            <span className="h-px w-16 bg-gradient-to-r from-transparent to-gold sm:w-28" />
            <OscarIcon className="h-16 w-auto motion-safe:animate-float" />
            <span className="h-px w-16 bg-gradient-to-l from-transparent to-gold sm:w-28" />
          </span>
          <span className="mt-2 block font-display text-3xl text-gold [text-shadow:0_0_20px_color-mix(in_srgb,var(--color-gold)_55%,transparent)] sm:text-4xl">
            {category.name}
          </span>
        </legend>
        <div className="clear-both text-center">
          {category.description && <p className="pt-1 text-muted">{category.description}</p>}
          {!allowChange && saved[category.id] && <p className="text-sm text-muted">Voto registrado.</p>}
        </div>
        <div className="mt-5 grid gap-3">
          {category.nominees.map((nominee) => (
            <NomineeCard
              key={nominee.id}
              categoryId={category.id}
              nominee={nominee}
              checked={choices[category.id] === nominee.id}
              disabled={isSending || (!allowChange && Boolean(saved[category.id]))}
              onChoose={handleChoose}
            />
          ))}
        </div>
      </fieldset>

      <div className="sticky bottom-0 space-y-3 rounded-t-2xl border border-gold/30 bg-ink/95 p-4">
        {result.errors.map((error) => (
          <Message key={error} tone="error">
            {error}
          </Message>
        ))}
        {result.saved !== undefined && result.saved > 0 && pending.length === 0 && (
          <Message tone="success">
            {result.saved === 1 ? '1 voto registrado.' : `${result.saved} votos registrados.`}
          </Message>
        )}
        {confirming ? (
          <div className="space-y-3">
            <h2 className="text-lg">Confirme seus votos</h2>
            <ul className="max-h-40 overflow-auto text-sm">
              {pending.map((item) => (
                <li key={item.id}>
                  {item.name}: <strong>{item.nominees.find((n) => n.id === choices[item.id])?.name}</strong>
                </li>
              ))}
            </ul>
            {!allowChange && <p className="text-sm text-gold">Depois de enviar, não é possível trocar.</p>}
            <div className="flex flex-wrap items-center gap-4">
              <Button type="button" onClick={confirm} disabled={isSending}>
                {isSending ? 'Enviando…' : 'Confirmar envio'}
              </Button>
              <button type="button" className="underline" onClick={cancel} disabled={isSending}>
                Voltar
              </button>
            </div>
          </div>
        ) : (
          <>
            {!answered && <p className="text-center text-sm text-muted">Escolha um indicado para continuar.</p>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={previous}
                disabled={index === 0}
                className="flex items-center gap-1 rounded-full border border-white/25 px-5 py-3 font-semibold transition hover:border-gold hover:text-gold disabled:invisible"
              >
                <ChevronLeft aria-hidden className="size-5" />
                Anterior
              </button>
              {isLast ? (
                <Button type="button" onClick={review} disabled={!answered || pending.length === 0}>
                  Revisar e enviar ({pending.length})
                </Button>
              ) : (
                <Button type="button" onClick={next} disabled={!answered}>
                  Próximo
                  <ChevronRight aria-hidden className="size-5" />
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
