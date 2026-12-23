import { ChartColumn, Clapperboard, Clock, Crown, LayoutGrid, Menu, Quote, Settings, Vote, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type KeyboardEvent } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { OscarIcon } from '../components/ui/OscarIcon';
import { GoldDust } from '../components/ui/effects';
import { Message } from '../components/ui/feedback';
import { MembersOnly } from '../features/auth/MembersOnly';
import { useAuth } from '../features/auth/useAuth';
import { usePublicImage } from '../features/settings/usePublicImage';
import { useSettings } from '../features/settings/useSettings';
import { supabase } from '../lib/supabase';
import { ErrorBoundary } from './ErrorBoundary';

const ENTER = { opacity: 0, y: 16 };
const SHOWN = { opacity: 1, y: 0 };

const NAV_ITEM =
  'flex items-center justify-center gap-2 rounded-full border px-4 py-2 font-semibold transition';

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
  const { pathname } = useLocation();
  const section = pathname.split('/')[1] ?? '';
  // guarda em qual tela o menu do celular foi aberto: mudar de tela fecha sozinho
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  // a tela de login fica livre, e o /admin já tem a própria trava
  const unlocked = !supabase || section === 'entrar' || section === 'admin';
  const { voter, isAdmin } = useAuth();
  // antes de entrar não há menu: só a tela que pergunta quem é a pessoa
  const locked = !unlocked && !voter && !isAdmin;

  function toggleMenu() {
    setOpenAt(open ? null : pathname);
  }
  function closeMenu() {
    setOpenAt(null);
  }
  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') closeMenu();
  }

  return (
    <div className="flex min-h-screen flex-col">
      {!locked && (
        <header onKeyDown={handleKeyDown} className="flex flex-wrap items-center justify-between gap-3 border-b border-gold/25 bg-panel px-4 py-3 sm:px-6">
          <Link to="/" className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg text-gold md:flex-none md:text-xl">
            {logo ? (
              <img src={logo} alt="" className="h-8 w-auto" />
            ) : (
              <OscarIcon className="h-10 w-auto" />
            )}
            {settings.site_name}
          </Link>
          <button
            type="button"
            onClick={toggleMenu}
            aria-expanded={open}
            aria-controls="menu-principal"
            aria-label={open ? 'Fechar menu' : 'Abrir menu'}
            className="shrink-0 rounded-xl border border-gold/50 p-2 text-gold md:hidden"
          >
            {open ? <X aria-hidden className="size-6" /> : <Menu aria-hidden className="size-6" />}
          </button>
          {/* no celular o menu fica fechado; em telas largas está sempre à vista */}
          <nav
            id="menu-principal"
            aria-label="Principal"
            onClick={closeMenu}
            className={`${open ? 'flex' : 'hidden'} w-full flex-col gap-2 md:flex md:w-auto md:flex-row md:flex-wrap md:gap-3`}
          >
            <NavLink to="/votar" className={voteClass}>
              <Vote aria-hidden className="size-4" />
              Votar
            </NavLink>
            <NavLink to="/categorias" className={navClass}>
              <LayoutGrid aria-hidden className="size-4" />
              Categorias
            </NavLink>
            <NavLink to="/grande-dia" className={navClass}>
              <Clock aria-hidden className="size-4" />
              Cerimônia
            </NavLink>
            <NavLink to="/hall-da-fama" className={navClass}>
              <Crown aria-hidden className="size-4" />
              Hall da Fama
            </NavLink>
            <NavLink to="/frases" className={navClass}>
              <Quote aria-hidden className="size-4" />
              Frases
            </NavLink>
            <NavLink to="/cortes" className={navClass}>
              <Clapperboard aria-hidden className="size-4" />
              Cortes
            </NavLink>
            <NavLink to="/estatisticas" className={navClass}>
              <ChartColumn aria-hidden className="size-4" />
              Estatísticas
            </NavLink>
            <NavLink to="/admin" className={navClass}>
              <Settings aria-hidden className="size-4" />
              Admin
            </NavLink>
          </nav>
        </header>
      )}
      <div className="px-6">
        {!supabase && <Message>Supabase ainda não configurado. Veja o README.</Message>}
        {error && <Message tone="error">Sem conexão com o servidor. Mostrando o padrão.</Message>}
      </div>
      {section !== 'admin' && <GoldDust />}
      <main className="relative flex-1">
        <motion.div key={section} initial={ENTER} animate={SHOWN}>
          <ErrorBoundary>
            {unlocked ? (
              <Outlet />
            ) : (
              <MembersOnly showSignOut={section !== 'votar'}>
                <Outlet />
              </MembersOnly>
            )}
          </ErrorBoundary>
        </motion.div>
      </main>
    </div>
  );
}
