import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { RouterProvider } from 'react-router/dom';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useApplyBranding } from '../features/settings/useApplyBranding';
import { ErrorBoundary } from './ErrorBoundary';
import { router } from './router';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
});

function BrandedRoutes() {
  useApplyBranding();
  return <RouterProvider router={router} />;
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="user">
          <BrandedRoutes />
          <ConfirmDialog />
        </MotionConfig>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
