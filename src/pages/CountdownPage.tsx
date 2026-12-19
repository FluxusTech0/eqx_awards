import { PartyPopper, Play } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { BUTTON_CLASS } from '../components/ui/buttonClass';
import { Confetti, StageLights } from '../components/ui/effects';
import { Loading, Message } from '../components/ui/feedback';
import { useAuth } from '../features/auth/useAuth';
import { timeLeft } from '../features/countdown/timeLeft';
import { useActiveEvent } from '../features/home/useActiveEvent';
import { useSettings } from '../features/settings/useSettings';
import { STATUETTE_URL } from '../lib/assets';
import { supabase } from '../lib/supabase';

function useNow() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return now;
}

const DIGIT_IN = { y: '-100%', opacity: 0 };
const DIGIT = { y: '0%', opacity: 1 };
const DIGIT_OUT = { y: '100%', opacity: 0 };
// balança como um pêndulo de cabeça para baixo, apoiado na base
const SWING = { '--sway-from': '-9deg', '--sway-to': '9deg', animationDuration: '1.6s' } as CSSProperties;

/** O número novo cai no lugar do antigo. */
function Digits({ value }: { value: number }) {
  const text = String(value).padStart(2, '0');
  return (
    <p className="relative overflow-hidden font-display text-5xl leading-tight text-gold lining-nums tabular-nums [text-shadow:0_0_18px_var(--color-gold)] sm:text-7xl">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={text} initial={DIGIT_IN} animate={DIGIT} exit={DIGIT_OUT} className="block">
          {text}
        </motion.span>
      </AnimatePresence>
    </p>
  );
}

const FORMAT = { dateStyle: 'full', timeStyle: 'short' } as const;

function Countdown({ target }: { target: Date }) {
  const { isAdmin } = useAuth();
  const left = timeLeft(target, useNow());
  const units = [
    ['dias', left.days],
    ['horas', left.hours],
    ['minutos', left.minutes],
    ['segundos', left.seconds],
  ] as const;

  return (
    <>
      {left.bigDay && <Confetti />}
      {left.bigDay && (
        <p className="flex items-center justify-center gap-3 font-display text-3xl text-gold">
          <PartyPopper aria-hidden className="size-8" />
          Chegou o grande dia!
        </p>
      )}
      {!left.reached && (
        <div role="timer" aria-label="Tempo até a cerimônia" className="grid grid-cols-4 gap-2 sm:gap-4">
          {units.map(([label, value]) => (
            <div key={label} className="rounded-3xl border border-gold/60 bg-panel/85 py-6 shadow-[0_0_45px_-12px_var(--color-gold)] sm:py-4">
              <Digits value={value} />
              <p className="mt-2 text-xs tracking-widest text-muted uppercase sm:text-base">{label}</p>
            </div>
          ))}
        </div>
      )}
      <p className="text-lg text-muted first-letter:uppercase sm:text-2xl">{target.toLocaleString('pt-BR', FORMAT)}</p>
      {left.bigDay && isAdmin && (
        <Link
          to="/cerimonia"
          className={`${BUTTON_CLASS} animate-pulse text-xl motion-reduce:animate-none`}
        >
          <Play aria-hidden className="size-6 fill-current" />
          INICIAR CERIMÔNIA
        </Link>
      )}
      {left.bigDay && isAdmin && (
        <p className="text-sm text-muted">Abre a tela que você compartilha no Discord, já com os botões.</p>
      )}
      {left.bigDay && !isAdmin && <p>Entre na call: a premiação vai começar.</p>}
    </>
  );
}

function Content() {
  const { settings } = useSettings();
  const event = useActiveEvent(settings.active_event_id);

  if (event.error) return <Message tone="error">Não foi possível carregar a edição.</Message>;
  if (event.isLoading) return <Loading />;
  if (event.data?.status === 'archived') {
    return (
      <p>
        A cerimônia já aconteceu.{' '}
        <Link to="/hall-da-fama" className="text-gold underline">
          Veja os vencedores no Hall da Fama
        </Link>
        .
      </p>
    );
  }
  if (!event.data?.ceremony_at) return <p className="text-muted">A data do grande dia ainda será anunciada.</p>;

  return <Countdown target={new Date(event.data.ceremony_at)} />;
}

export default function CountdownPage() {
  const { settings } = useSettings();

  return (
    <div className="relative mx-auto max-w-6xl space-y-4 px-4 py-8 text-center">
      <StageLights />
      {/* o conteúdo fica acima das luzes */}
      <div className="relative space-y-4">
        {/* o brilho fica na imagem; quem se move é a caixa, para não pesar */}
        <div style={SWING} className="mx-auto w-fit origin-bottom will-change-transform motion-safe:animate-sway">
          <img
            src={STATUETTE_URL}
            alt=""
            width={275}
            height={688}
            className="h-44 w-auto drop-shadow-[0_0_35px_color-mix(in_srgb,var(--color-gold)_60%,transparent)] sm:h-56"
          />
        </div>
        <h1 className="text-4xl text-gold sm:text-6xl">{settings.site_name}</h1>
        {supabase ? <Content /> : <Message>A contagem aparece quando o site for configurado.</Message>}
      </div>
    </div>
  );
}
