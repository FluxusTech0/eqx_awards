import { lazy, Suspense, type ComponentType } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { Loading } from '../components/ui/feedback';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ADMIN_SECTIONS } from './adminSections';
import { ErrorBoundary } from './ErrorBoundary';
import { PublicLayout } from './PublicLayout';
import { RequireAdmin } from './RequireAdmin';

const AdminLayout = lazy(() => import('./AdminLayout'));
const VotePage = lazy(() => import('../pages/VotePage'));
const HallPage = lazy(() => import('../pages/HallPage'));
const StatsPage = lazy(() => import('../pages/StatsPage'));
const PhraseWallPage = lazy(() => import('../pages/PhraseWallPage'));
const ClipsPage = lazy(() => import('../pages/ClipsPage'));
const CountdownPage = lazy(() => import('../pages/CountdownPage'));
const CategoryShowcasePage = lazy(() => import('../pages/CategoryShowcasePage'));
const CeremonyPage = lazy(() => import('../pages/CeremonyPage'));

// Telas do admin, carregadas sob demanda.
const PAGES: Record<(typeof ADMIN_SECTIONS)[number]['path'], ComponentType> = {
  '': lazy(() => import('../pages/DashboardPage')),
  frases: lazy(() => import('../pages/PhrasesPage')),
  imagens: lazy(() => import('../pages/MediaPage')),
  categorias: lazy(() => import('../pages/CategoriesPage')),
  indicados: lazy(() => import('../pages/NomineesPage')),
  participantes: lazy(() => import('../pages/ParticipantsPage')),
  votacao: lazy(() => import('../pages/VotingAdminPage')),
  cerimonia: lazy(() => import('../pages/CeremonyControlPage')),
  'hall-da-fama': lazy(() => import('../pages/HallAdminPage')),
  configuracoes: lazy(() => import('../pages/SettingsPage')),
  backup: lazy(() => import('../pages/BackupPage')),
};

// Cada tela sob demanda tem o mesmo aviso de carregamento.
function onDemand(Page: ComponentType) {
  return (
    <Suspense fallback={<Loading />}>
      <Page />
    </Suspense>
  );
}

const adminRoutes: RouteObject[] = ADMIN_SECTIONS.map(({ path }) => {
  const element = onDemand(PAGES[path]);
  return path === '' ? { index: true, element } : { path, element };
});

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/entrar', element: <LoginPage /> },
      { path: '/votar', element: onDemand(VotePage) },
      { path: '/categorias', element: onDemand(CategoryShowcasePage) },
      { path: '/grande-dia', element: onDemand(CountdownPage) },
      { path: '/hall-da-fama', element: onDemand(HallPage) },
      { path: '/estatisticas', element: onDemand(StatsPage) },
      { path: '/frases', element: onDemand(PhraseWallPage) },
      { path: '/cortes', element: onDemand(ClipsPage) },
      {
        element: <RequireAdmin />,
        children: [{ path: '/admin', element: onDemand(AdminLayout), children: adminRoutes }],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  // Projeção sem cabeçalho, para compartilhar em tela cheia.
  {
    element: <RequireAdmin />,
    children: [{ path: '/cerimonia', element: <ErrorBoundary>{onDemand(CeremonyPage)}</ErrorBoundary> }],
  },
], { basename: import.meta.env.BASE_URL });
