import { ArrowRight, Quote, Sparkle } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router';
import { BUTTON_CLASS } from '../components/ui/buttonClass';
import { Message } from '../components/ui/feedback';
import { formatPeriod } from '../features/home/formatPeriod';
import { useActiveEvent } from '../features/home/useActiveEvent';
import { usePublicImage } from '../features/settings/usePublicImage';
import { useSettings } from '../features/settings/useSettings';
import { STATUETTE_URL } from '../lib/assets';

const HIDDEN = { opacity: 0, y: 30 };
const SHOWN = { opacity: 1, y: 0 };
const STAGGER = { hidden: {}, shown: { transition: { staggerChildren: 0.15 } } };
const ITEM = { hidden: HIDDEN, shown: SHOWN };
const SPARKLES = [
  { place: 'left-[6%] top-[18%] size-5', delay: '0s' },
  { place: 'right-[10%] top-[8%] size-7', delay: '-0.8s' },
  { place: 'right-[4%] bottom-[30%] size-4', delay: '-1.5s' },
];

// Estatueta sob o holofote, com anéis girando e um cartão solto.
function Art() {
  return (
    <div aria-hidden className="relative mx-auto h-[26rem] w-full max-w-md sm:h-[32rem]">
      <div className="absolute inset-x-6 top-0 h-full bg-gradient-to-b from-gold/25 via-gold/5 to-transparent [clip-path:polygon(38%_0,62%_0,100%_100%,0_100%)]" />
      <div className="absolute top-1/2 left-1/2 -mt-40 -ml-40 size-80 rounded-full border border-dashed border-gold/30 motion-safe:animate-[spin_40s_linear_infinite]" />
      <div className="absolute bottom-3 left-1/2 h-10 w-56 -translate-x-1/2 rounded-[100%] bg-gold/30 blur-xl" />
      {/* o brilho fica na imagem parada dentro da caixa que flutua: não é recalculado a cada quadro */}
      <div className="relative h-full will-change-transform motion-safe:animate-float">
        <img
          src={STATUETTE_URL}
          alt=""
          className="mx-auto h-full drop-shadow-[0_0_45px_color-mix(in_srgb,var(--color-gold)_55%,transparent)]"
        />
      </div>
      {SPARKLES.map((sparkle) => (
        <span
          key={sparkle.place}
          style={{ animationDelay: sparkle.delay }}
          className={`absolute text-gold motion-safe:animate-twinkle ${sparkle.place}`}
        >
          <Sparkle className="size-full fill-current" />
        </span>
      ))}
      <div className="absolute bottom-10 left-0 flex -rotate-3 items-center gap-3 rounded-2xl border border-gold/30 bg-panel/90 px-4 py-3 backdrop-blur">
        <Quote className="size-6 text-gold" />
        <p className="text-sm leading-tight">
          <span className="block text-muted">Dito na call,</span>
          <strong>guardado para sempre.</strong>
        </p>
      </div>
    </div>
  );
}

export function HomePage() {
  const { settings } = useSettings();
  const event = useActiveEvent(settings.active_event_id);
  const logo = usePublicImage(settings.logo_media_id);
  const background = usePublicImage(settings.background_media_id);

  return (
    <div className="relative overflow-hidden">
      {background && (
        <img
          src={background}
          alt=""
          className="pointer-events-none absolute inset-x-0 top-0 h-[40rem] w-full object-cover opacity-20"
        />
      )}
      {/* só a abertura, ocupando a tela: as categorias têm página própria */}
      <section className="relative mx-auto grid min-h-[calc(100dvh-5rem)] max-w-6xl content-center items-center gap-10 px-6 py-8 lg:grid-cols-2">
        <div className="order-2 lg:order-1">
          <Art />
        </div>
        <motion.div
          initial="hidden"
          animate="shown"
          variants={STAGGER}
          className="order-1 flex flex-col items-center gap-6 text-center lg:order-2 lg:items-start lg:text-left"
        >
          <motion.p variants={ITEM} className="flex items-center gap-2 rounded-full border border-gold/30 px-4 py-1 text-sm text-gold">
            {logo ? <img src={logo} alt="" className="h-5 w-auto" /> : <Sparkle aria-hidden className="size-4" />}
            {event.data ? `Temporada ${event.data.year}` : 'Temporada de prêmios'}
          </motion.p>
          <motion.h1 variants={ITEM} className="text-5xl leading-tight md:text-6xl">
            <span className="bg-gradient-to-r from-gold via-amber-100 to-gold bg-clip-text text-transparent">
              {settings.site_name}
            </span>
          </motion.h1>
          <motion.p variants={ITEM} className="text-xl">
            {settings.tagline}
          </motion.p>
          {settings.intro_text && (
            <motion.p variants={ITEM} className="text-muted">
              {settings.intro_text}
            </motion.p>
          )}
          <motion.div variants={ITEM} className="flex flex-wrap items-center justify-center gap-5">
            <Link to="/votar" className={BUTTON_CLASS}>
              PARTICIPAR DA VOTAÇÃO
              <ArrowRight aria-hidden className="size-4" />
            </Link>
            <Link to="/categorias" className="underline decoration-gold underline-offset-4 hover:text-gold">
              Ver categorias
            </Link>
          </motion.div>
          {event.error && <Message tone="error">Não foi possível carregar a edição.</Message>}
          {event.data && (
            <motion.p variants={ITEM} className="text-sm text-muted">
              {formatPeriod(event.data.voting_starts_at, event.data.voting_ends_at)}
            </motion.p>
          )}
        </motion.div>
      </section>
    </div>
  );
}
