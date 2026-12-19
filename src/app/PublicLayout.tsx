import { Clock, Crown, LayoutGrid, Settings, Vote } from 'lucide-react';
import { motion } from 'motion/react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { OscarIcon } from '../components/ui/OscarIcon';
import { GoldDust } from '../components/ui/effects';
import { Message } from '../components/ui/feedback';
import { usePublicImage } from '../features/settings/usePublicImage';
import { useSettings } from '../features/settings/useSettings';
import { supabase } from '../lib/supabase';
import { ErrorBoundary } from './ErrorBoundary';

const ENTER = { opacity: 0, y: 16 };
const SHOWN = { opacity: 1, y: 0 };

const NAV_ITEM =
  'flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition sm:px-4 sm:text-base';

function voteClass({ isActive }: { isActive: boolean }) {
  return `${NAV_ITEM} border-gold bg-gold text-black hover:brightness-110 ${isActive ? 'ring-2 ring-white/70' : ''}`;
}

function navClass({ isActive }: { isActive: boolean }) {
  return `${NAV_ITEM} ${
    isActive
      ? 'border-gold bg-gold/15 text-gold'
      : 'border-white/25 text-white hover:border-gold hover:text-gold'
  }`;
}

export function PublicLayout() {
  const { settings, error } = useSettings();
  const logo = usePublicImage(settings.logo_media_id);
  // primeiro trecho do endereço: trocar de tela no admin não remonta o painel inteiro
  const section = useLocation().pathname.split('/')[1] ?? '';

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gold/25 bg-panel px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2 font-display text-xl text-gold">
          {logo ? (
            <img src={logo} alt="" className="h-8 w-auto" />
          ) : (
            <OscarIcon className="h-10 w-auto" />
          )}
          {settings.site_name}
        </Link>
        <nav aria-label="Principal" className="flex flex-wrap gap-2 sm:gap-3">
          <NavLink to="/votar" className={voteClass}>
            <Vote aria-hidden className="hidden size-4 sm:block" />
            Votar
          </NavLink>
          <NavLink to="/categorias" className={navClass}>
            <LayoutGrid aria-hidden className="hidden size-4 sm:block" />
            Categorias
          </NavLink>
          <NavLink to="/grande-dia" className={navClass}>
            <Clock aria-hidden className="hidden size-4 sm:block" />
            Cerimônia
          </NavLink>
          <NavLink to="/hall-da-fama" className={navClass}>
            <Crown aria-hidden className="hidden size-4 sm:block" />
            Hall da Fama
          </NavLink>
          <NavLink to="/admin" className={navClass}>
            <Settings aria-hidden className="hidden size-4 sm:block" />
            Admin
          </NavLink>
        </nav>
      </header>
      <div className="px-6">
        {!supabase && <Message>Supabase ainda não configurado. Veja o README.</Message>}
        {error && <Message tone="error">Sem conexão com o servidor. Mostrando o padrão.</Message>}
      </div>
      {section !== 'admin' && <GoldDust />}
      <main className="relative flex-1">
        <motion.div key={section} initial={ENTER} animate={SHOWN}>
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </motion.div>
      </main>
    </div>
  );
}
