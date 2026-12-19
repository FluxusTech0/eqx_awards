import { Navigate, Outlet, useLocation } from 'react-router';
import { Loading, Message } from '../components/ui/feedback';
import { useAuth } from '../features/auth/useAuth';

/** Só controla a navegação. Quem protege os dados é o RLS. */
export function RequireAdmin() {
  const { isLoading, isSignedIn, isAdmin, error } = useAuth();
  const location = useLocation();

  if (isLoading) return <Loading />;
  if (!isAdmin && !isSignedIn) {
    return <Navigate to="/entrar" replace state={{ from: location.pathname + location.search }} />;
  }
  if (error) return <Message tone="error">Não foi possível verificar seu acesso.</Message>;
  if (!isAdmin) return <Message tone="error">Área restrita a administradores.</Message>;

  return <Outlet />;
}
