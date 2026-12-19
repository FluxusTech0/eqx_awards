import { NavLink, Outlet, useLocation } from 'react-router';
import { Button } from '../components/ui/Button';
import { signOut } from '../features/auth/useAuth';
import { ADMIN_SECTIONS } from './adminSections';
import { ErrorBoundary } from './ErrorBoundary';

function linkClass({ isActive }: { isActive: boolean }) {
  const state = isActive ? 'bg-gold/15 text-gold' : 'text-muted hover:bg-white/5 hover:text-white';
  return `flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 ${state}`;
}

export default function AdminLayout() {
  const { pathname } = useLocation();

  return (
    <div className="flex flex-col gap-6 px-4 py-6 sm:px-6 md:flex-row">
      <aside className="md:w-60">
        <nav aria-label="Administração" className="flex gap-1 overflow-x-auto md:flex-col">
          {ADMIN_SECTIONS.map((section, index) => (
            <div key={section.path} className="contents">
              {section.group && section.group !== ADMIN_SECTIONS[index - 1]?.group && (
                <p className="hidden px-3 pt-4 pb-1 text-xs font-semibold tracking-widest text-gold/70 uppercase md:block">
                  {section.group}
                </p>
              )}
              <NavLink to={`/admin/${section.path}`} end className={linkClass}>
                {index > 0 && (
                  <span aria-hidden className="grid size-6 place-items-center rounded-full border border-current text-xs">
                    {index}
                  </span>
                )}
                {section.label}
              </NavLink>
            </div>
          ))}
        </nav>
        <Button className="mt-4 !py-2 text-sm" onClick={signOut}>
          Sair
        </Button>
      </aside>
      <section className="min-w-0 flex-1 rounded-2xl bg-panel p-4 sm:p-6">
        {/* a key limpa o erro ao trocar de tela */}
        <ErrorBoundary key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </section>
    </div>
  );
}
