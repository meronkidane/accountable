import '@fontsource-variable/instrument-sans';
import '@fontsource/instrument-serif';
import '@fontsource-variable/jetbrains-mono';
import './app/styles.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { Toaster } from 'sonner';
import { ServerDown } from './lib/api/client';
import { makeRouter } from './app/routes';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      refetchOnWindowFocus: false,
      retry: (failures, error) => !(error instanceof ServerDown) && failures < 1,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={makeRouter()} />
      <Toaster
        position="bottom-right"
        duration={6000}
        closeButton
        toastOptions={{
          className: 'font-sans',
          style: {
            borderRadius: '14px',
            fontFamily: 'var(--font-sans)',
            fontSize: '0.875rem',
            color: 'var(--color-ink)',
            boxShadow: 'var(--shadow-lifted)',
            border: 'none',
          },
        }}
      />
    </QueryClientProvider>
  </StrictMode>,
);
