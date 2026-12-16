import { lazy, Suspense, useEffect, useState } from 'react';
import { supabase, supabaseConfigured, SUPABASE_CONFIG_MESSAGE } from '@/lib/supabase';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { useAppStore, viewFromPath, infoViewPaths } from '@/lib/store';
import { publicRoutes } from '@/lib/publicRoutes';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import LandingPage from '@/components/LandingPage';
import AuditPage from '@/components/AuditPage';
import ChatWidget from '@/components/ChatWidget';
import NotFoundPage from '@/components/NotFoundPage';
import InfoPages from '@/components/InfoPages';
import ContentPages from '@/components/ContentPages';
import {
  LeadsErrorBoundary,
  AppointmentsErrorBoundary,
  ConversationsErrorBoundary,
  GridErrorBoundary,
  KnowledgeErrorBoundary,
} from '@/components/SectionErrorBoundaries';
import { SectionErrorBoundary } from '@/components/SectionErrorBoundary';

const AuthPage = lazy(() => import('@/components/AuthPage'));
const DashboardLayout = lazy(() => import('@/components/DashboardLayout'));
const DashboardHome = lazy(() => import('@/components/DashboardHome'));
const LeadsPage = lazy(() => import('@/components/LeadsPage'));
const AppointmentsPage = lazy(() => import('@/components/AppointmentsPage'));
const ReceptionistPage = lazy(() => import('@/components/ReceptionistPage'));
const ConversationsPage = lazy(() => import('@/components/ConversationsPage'));
const KnowledgePage = lazy(() => import('@/components/KnowledgePage'));
const BillingPage = lazy(() => import('@/components/BillingPage'));
const AIEmployeePage = lazy(() => import('@/components/AIEmployeePage'));
const SettingsPage = lazy(() => import('@/components/SettingsPage'));
const AuditLeadsPage = lazy(() => import('@/components/AuditLeadsPage'));

function RouteFallback() {
  return <div role="status" className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading…</div>;
}

const dashboardViews = [
  'dashboard',
  'leads',
  'appointments',
  'receptionist',
  'conversations',
  'knowledge',
  'pricing',
  'sales',
  'appointments-assistant',
  'marketing',
  'reviews',
  'settings',
  'audit-leads',
];

const publicPaths = new Set(['/', '/index.html', '/about', '/privacy', '/terms', '/refund', '/contact', '/vs/rosie', '/vs/answering-service', '/changelog']);

function App({ initialPath = '/' }: { initialPath?: string }) {
  const appState = useAppStore();
  const view = typeof window === 'undefined' ? viewFromPath(initialPath) : appState.view;
  const { setView, user, setUser, isAdmin, setIsAdmin } = appState;
  const [authReady, setAuthReady] = useState(() => (
    typeof window === 'undefined'
      ? true
      : publicPaths.has(window.location.pathname.replace(/\/+$/, '') || '/')
  ));
  const [authError, setAuthError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  useEffect(() => {
    const path = view === 'home' ? '/' : infoViewPaths[view];
    const route = publicRoutes.find((item) => item.path === path);
    if (!route) return;
    const canonical = `https://planetlion.com${route.path}`;
    document.title = route.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', route.description);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', canonical);
    for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) {
      document.querySelector(selector)?.setAttribute('content', route.title);
    }
    for (const selector of ['meta[property="og:description"]', 'meta[name="twitter:description"]']) {
      document.querySelector(selector)?.setAttribute('content', route.description);
    }
    document.querySelector('meta[property="og:url"]')?.setAttribute('content', canonical);
  }, [view]);

  useEffect(() => {
    const syncViewWithPath = () => {
      const pathView = viewFromPath(window.location.pathname);
      const current = useAppStore.getState().view;
      if (pathView !== 'home') {
        useAppStore.setState({ view: pathView });
      } else if (infoViewPaths[current]) {
        useAppStore.setState({ view: 'home' });
      }
    };
    window.addEventListener('popstate', syncViewWithPath);
    return () => window.removeEventListener('popstate', syncViewWithPath);
  }, []);

  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      if (!supabaseConfigured) {
        if (mounted) {
          setAuthError(null);
          setAuthReady(true);
        }
        return;
      }

      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (sessionError) {
          throw new Error(`Failed to get session: ${sessionError.message}`);
        }

        if (!mounted) return;

        if (session?.user) {
          setUser(session.user);
          if (
            window.location.pathname.replace(/\/+$/, '') === '/dashboard'
            && useAppStore.getState().view === 'home'
          ) {
            setView('dashboard');
          }
          try {
            const { data: profile, error: profileError } = await supabase
              .from('profiles')
              .select('is_admin')
              .eq('id', session.user.id)
              .maybeSingle();
            
            if (profileError) {
              console.error('Profile fetch error:', profileError);
              // Don't throw — let user continue without admin flag
            }
            
            if (profile && mounted) {
              setIsAdmin(profile.is_admin);
            }
          } catch (err) {
            console.error('Profile fetch failed:', err);
          }
        }
        
        if (mounted) {
          setAuthReady(true);
          setAuthError(null);
        }
      } catch (err) {
        if (mounted) {
          const errorMessage = err instanceof Error ? err.message : 'Failed to initialize authentication';
          setAuthError(errorMessage);
          setAuthReady(true);
          console.error('Auth initialization error:', err);
        }
      }
    };

    initializeAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event: AuthChangeEvent, session: Session | null) => {
        (async () => {
          try {
            if (event === 'SIGNED_OUT') {
              if (mounted) {
                setUser(null);
                setIsAdmin(false);
                setPasswordRecovery(false);
                setView('home');
                setAuthError(null);
              }
            } else if (event === 'PASSWORD_RECOVERY' && session?.user) {
              if (mounted) {
                setUser(session.user);
                setPasswordRecovery(true);
                setView('auth');
              }
            } else if (event === 'SIGNED_IN' && session?.user) {
              if (mounted) {
                setUser(session.user);
                try {
                  const { data: profile, error: profileError } = await supabase
                    .from('profiles')
                    .select('is_admin')
                    .eq('id', session.user.id)
                    .maybeSingle();
                  
                  if (!profileError && profile && mounted) {
                    setIsAdmin(profile.is_admin);
                  }
                } catch (err) {
                  console.error('Profile fetch failed:', err);
                }
              }
            }
          } catch (err) {
            console.error('Auth state change error:', err);
          }
        })();
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [setUser, setIsAdmin, setView]);

  const handleRetry = () => {
    setRetryCount(prev => prev + 1);
    setAuthError(null);
    setAuthReady(false);
    window.location.reload();
  };

  // Loading state
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="text-center">
          <div className="mb-4 flex justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-teal-600" />
          </div>
          <p className="text-sm text-slate-600">Initializing app...</p>
        </div>
      </div>
    );
  }

  // Auth error state
  if (authError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-red-50 to-orange-50">
        <div className="max-w-md rounded-lg bg-white p-8 shadow-lg">
          <div className="mb-4 flex justify-center">
            <div className="rounded-full bg-red-100 p-3">
              <svg
                className="h-6 w-6 text-red-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4v.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
          </div>
          <h1 className="text-center text-2xl font-bold text-gray-900">
            Connection Error
          </h1>
          <p className="mt-4 text-center text-gray-600">
            We're having trouble connecting to our service. Please check your internet connection and try again.
          </p>
          <p className="mt-2 text-xs text-gray-500">
            Error: {authError}
          </p>
          <div className="mt-6 space-y-3">
            <button
              onClick={handleRetry}
              className="w-full rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white transition-colors hover:bg-teal-700"
            >
              Try Again
            </button>
            <button
              onClick={() => window.location.reload()}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 font-semibold text-gray-700 transition-colors hover:bg-gray-50"
            >
              Refresh Page
            </button>
          </div>
          {retryCount > 2 && (
            <p className="mt-4 text-xs text-orange-600">
              If this persists, please contact support or try again later.
            </p>
          )}
        </div>
      </div>
    );
  }

  const pathname = typeof window === 'undefined' ? initialPath : window.location.pathname;
  const knownPaths = new Set(['', '/', '/index.html', '/dashboard', '/about', '/privacy', '/terms', '/refund', '/contact', '/vs/rosie', '/vs/answering-service', '/changelog']);
  const hasKnownPath = knownPaths.has(pathname.replace(/(.)\/+$/, '$1'));

  if (!hasKnownPath) {
    return <NotFoundPage />;
  }

  const authRequiredView = view === 'auth' || dashboardViews.includes(view);

  if (!supabaseConfigured && authRequiredView) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-teal-50 px-4">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Setup required</h1>
          <p className="mt-3 text-slate-600">
            {SUPABASE_CONFIG_MESSAGE}
          </p>
          <p className="mt-3 text-sm text-slate-500">
            Once your environment variables are configured, sign-in and dashboard features will work normally.
          </p>
          <button
            type="button"
            onClick={() => setView('home')}
            className="mt-6 inline-flex items-center justify-center rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white transition-colors hover:bg-teal-700"
          >
            Back to home
          </button>
        </div>
      </div>
    );
  }

  // Auth page — standalone, no nav/footer
  if (view === 'auth') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <AuthPage
          initialMode={appState.authMode}
          passwordRecovery={passwordRecovery}
          onPasswordRecoveryComplete={() => setPasswordRecovery(false)}
        />
      </Suspense>
    );
  }

  // Dashboard views require authentication
  if (dashboardViews.includes(view)) {
    if (!user) {
      return (
        <Suspense fallback={<RouteFallback />}>
          <AuthPage
            passwordRecovery={passwordRecovery}
            onPasswordRecoveryComplete={() => setPasswordRecovery(false)}
          />
        </Suspense>
      );
    }
    if (view === 'audit-leads' && !isAdmin) {
      return <AccessDeniedPage onBack={() => setView('dashboard')} />;
    }
    return (
      <Suspense fallback={<RouteFallback />}>
      <DashboardLayout>
        <GridErrorBoundary>
          {view === 'dashboard' && <DashboardHome />}
        </GridErrorBoundary>
        <LeadsErrorBoundary>
          {view === 'leads' && <LeadsPage />}
        </LeadsErrorBoundary>
        <AppointmentsErrorBoundary>
          {view === 'appointments' && <AppointmentsPage />}
        </AppointmentsErrorBoundary>
        <SectionErrorBoundary>
          {view === 'receptionist' && <ReceptionistPage />}
        </SectionErrorBoundary>
        <ConversationsErrorBoundary>
          {view === 'conversations' && <ConversationsPage />}
        </ConversationsErrorBoundary>
        <KnowledgeErrorBoundary>
          {view === 'knowledge' && <KnowledgePage />}
        </KnowledgeErrorBoundary>
        <SectionErrorBoundary>
          {view === 'pricing' && <BillingPage />}
        </SectionErrorBoundary>
        <SectionErrorBoundary>
          {view === 'sales' && <AIEmployeePage employeeId="sales" />}
        </SectionErrorBoundary>
        <SectionErrorBoundary>
          {view === 'appointments-assistant' && <AIEmployeePage employeeId="appointments-assistant" />}
        </SectionErrorBoundary>
        <SectionErrorBoundary>
          {view === 'marketing' && <AIEmployeePage employeeId="marketing" />}
        </SectionErrorBoundary>
        <SectionErrorBoundary>
          {view === 'reviews' && <AIEmployeePage employeeId="reviews" />}
        </SectionErrorBoundary>

        <SectionErrorBoundary>
          {view === 'settings' && <SettingsPage />}
        </SectionErrorBoundary>
        <SectionErrorBoundary>
          {view === 'audit-leads' && isAdmin && <AuditLeadsPage />}
        </SectionErrorBoundary>
      </DashboardLayout>
      </Suspense>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'WorkforceAI',
          url: 'https://planetlion.com/',
          logo: 'https://planetlion.com/og-image.png',
          sameAs: ['https://www.facebook.com/profile.php?id=61596729778561'],
        }).replace(/</g, '\\u003c') }}
      />
      <PublicNav />
      <main className="flex-1">
        {view === 'audit' ? (
          <AuditPage />
        ) : view === 'about' || view === 'privacy' || view === 'terms' || view === 'refund' || view === 'contact' ? (
          <InfoPages view={view} />
        ) : view === 'vs-rosie' || view === 'vs-answering-service' || view === 'changelog' ? (
          <ContentPages view={view} />
        ) : (
          <LandingPage />
        )}
      </main>
      <PublicFooter />
      <ChatWidget />
    </div>
  );
}

function AccessDeniedPage({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Access denied</h1>
        <p className="mt-3 text-slate-600">You do not have permission to view this page.</p>
        <button type="button" onClick={onBack} className="btn-primary mx-auto mt-6">Back to dashboard</button>
      </div>
    </div>
  );
}

export default App;
