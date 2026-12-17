import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { AnimatePresence } from 'motion/react';
import { RouterProvider } from 'react-router';
import { Toaster } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { AuthProvider } from '@/auth/AuthProvider';
import { BootLoader } from '@/components/BootLoader';
import { QuestionDialog } from '@/components/QuestionDialog';
import { persistOptions, queryClient } from '@/lib/query-client';
import { ThemeProvider } from '@/lib/theme';
import { useTheme } from '@/lib/use-theme';
import { useEffect } from 'react';
import { portalRouter } from '@/features/portal/PortalApp';
import { router } from './router';

/** The router mounts once the session is known, so no page flashes before a redirect. */
function Boot() {
  const { status, user } = useAuth();
  const { theme } = useTheme();
  // a client's account: the client portal instead of the system
  const portal = user?.accountType === 'CLIENT';
  useEffect(() => {
    // the system is Arabic, right to left (the portal sets its own language)
    if (!portal) {
      document.documentElement.lang = 'ar';
      document.documentElement.dir = 'rtl';
    }
  }, [portal]);
  return (
    <>
      {status !== 'booting' && <RouterProvider router={portal ? portalRouter : router} />}
      <AnimatePresence>{status === 'booting' && <BootLoader key="boot" />}</AnimatePresence>
      <QuestionDialog />
      <Toaster
        dir="rtl"
        position="top-center"
        theme={theme}
        richColors
        closeButton
        toastOptions={{ style: { fontFamily: 'var(--font-sans)' } }}
      />
    </>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        <AuthProvider>
          <Boot />
        </AuthProvider>
      </PersistQueryClientProvider>
    </ThemeProvider>
  );
}
