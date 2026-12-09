import React, {useCallback, useEffect, useState} from 'react';
import {APIProvider} from '@vis.gl/react-google-maps';
import {onAuthStateChanged, type User} from 'firebase/auth';
import {Compass, Dumbbell, Lock, Newspaper, ShieldCheck} from 'lucide-react';
import type {AppTab, CachedPlace, PeriodicEvent} from './types';
import {
  auth,
  checkIsAdminUser,
  consumeGoogleRedirectResult,
  formatFirebaseAuthError,
  signInWithGoogleAdmin,
  signInWithGoogleRedirectAdmin,
  signOutAdmin,
} from './lib/firebase';
import {fetchCustomPlaces} from './lib/customPlacesService';
import {NewsDashboard} from './components/NewsDashboard';
import {ExploreMapWorkspace} from './components/ExploreMapWorkspace';
import {AdminPlacesModal} from './components/AdminPlacesModal';
import {ErrorBoundary} from './components/ErrorBoundary';

const MAPS_LIBRARIES = ['places', 'routes', 'marker', 'geometry'];

function readRuntimeMapsApiKey(): string {
  const buildKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
  if (buildKey) return buildKey;
  const win = window as unknown as {__APP_RUNTIME_CONFIG__?: {mapsApiKey?: string}};
  return (win.__APP_RUNTIME_CONFIG__?.mapsApiKey ?? '').trim();
}

export default function App() {
  const [mapsApiKey, setMapsApiKey] = useState<string>(readRuntimeMapsApiKey);
  const [mapsConfigReady, setMapsConfigReady] = useState<boolean>(() => Boolean(readRuntimeMapsApiKey()));
  const [mapErrorCode, setMapErrorCode] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(false);

  const [events, setEvents] = useState<PeriodicEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState<boolean>(true);

  // Firebase Auth & Admin directory state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuggestRedirect, setAuthSuggestRedirect] = useState<boolean>(false);
  const [adminModalOpen, setAdminModalOpen] = useState<boolean>(false);
  const [customPlaces, setCustomPlaces] = useState<CachedPlace[]>([]);
  const [focusedAdminPlace, setFocusedAdminPlace] = useState<CachedPlace | null>(null);
  const [placeToEdit, setPlaceToEdit] = useState<CachedPlace | null>(null);
  const [eventToEdit, setEventToEdit] = useState<PeriodicEvent | null>(null);

  // Resolve Google Maps API key at runtime if absent from build-time env
  useEffect(() => {
    if (mapsConfigReady) return;
    let active = true;
    const loadRuntimeConfig = async () => {
      try {
        const res = await fetch('/api/client-config', {cache: 'no-store'});
        if (res.ok) {
          const data = (await res.json()) as {mapsApiKey?: string};
          const key = typeof data.mapsApiKey === 'string' ? data.mapsApiKey.trim() : '';
          if (active) {
            setMapsApiKey(key);
          }
        }
      } catch {
        // Offline or server unavailable; fallback handled gracefully in map view
      } finally {
        if (active) {
          setMapsConfigReady(true);
        }
      }
    };
    void loadRuntimeConfig();
    return () => {
      active = false;
    };
  }, [mapsConfigReady]);

  // Listen for Google Maps Platform quota and diagnostic error events
  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    const handleMapError = (ev: Event) => {
      const code = (ev as CustomEvent<{code?: string}>).detail?.code ?? null;
      if (code) setMapErrorCode(code);
    };
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    window.addEventListener('gmp-map-error', handleMapError);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuota);
      window.removeEventListener('gmp-map-error', handleMapError);
    };
  }, []);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      if (!user) {
        setIsAdmin(false);
        setAuthLoading(false);
        return;
      }
      setAuthLoading(true);
      void checkIsAdminUser(user)
        .then((ok) => {
          setIsAdmin(ok);
        })
        .catch(() => {
          setIsAdmin(false);
        })
        .finally(() => {
          setAuthLoading(false);
        });
    });
    return () => unsub();
  }, []);

  const loadCustomPlaces = useCallback(async () => {
    try {
      const items = await fetchCustomPlaces();
      setCustomPlaces(items);
    } catch {
      // Non-fatal fallback if rules initializing or unavailable
    }
  }, []);

  useEffect(() => {
    void loadCustomPlaces();
  }, [loadCustomPlaces]);

  // Resolve redirect sign-in if the user returned from signInWithRedirect
  useEffect(() => {
    void consumeGoogleRedirectResult()
      .then((redirectUser) => {
        if (redirectUser || window.sessionStorage.getItem('jelajahnusa_admin_redirect') === '1') {
          window.sessionStorage.removeItem('jelajahnusa_admin_redirect');
          setAdminModalOpen(true);
        }
      })
      .catch((err) => {
        window.sessionStorage.removeItem('jelajahnusa_admin_redirect');
        const formatted = formatFirebaseAuthError(err);
        if (formatted.message) {
          setAuthError(formatted.message);
          setAuthSuggestRedirect(formatted.suggestRedirect);
          setAdminModalOpen(true);
        }
      });
  }, []);

  const handleAdminSignIn = useCallback(async () => {
    if (signingIn) return;
    setAuthError(null);
    setAuthSuggestRedirect(false);
    setSigningIn(true);
    try {
      await signInWithGoogleAdmin();
    } catch (err) {
      const formatted = formatFirebaseAuthError(err);
      if (formatted.code === 'auth/popup-blocked' && window.self === window.top) {
        try {
          window.sessionStorage.setItem('jelajahnusa_admin_redirect', '1');
          await signInWithGoogleRedirectAdmin();
          return;
        } catch (redirErr) {
          window.sessionStorage.removeItem('jelajahnusa_admin_redirect');
          const redirFormatted = formatFirebaseAuthError(redirErr);
          if (redirFormatted.message) {
            setAuthError(redirFormatted.message);
          }
          return;
        }
      }
      if (formatted.message) {
        setAuthError(formatted.message);
        setAuthSuggestRedirect(formatted.suggestRedirect);
      }
    } finally {
      setSigningIn(false);
    }
  }, [signingIn]);

  const handleAdminSignInRedirect = useCallback(async () => {
    if (signingIn) return;
    setAuthError(null);
    setSigningIn(true);
    try {
      window.sessionStorage.setItem('jelajahnusa_admin_redirect', '1');
      await signInWithGoogleRedirectAdmin();
    } catch (err) {
      window.sessionStorage.removeItem('jelajahnusa_admin_redirect');
      const formatted = formatFirebaseAuthError(err);
      if (formatted.message) {
        setAuthError(formatted.message);
      }
      setSigningIn(false);
    }
  }, [signingIn]);

  const handleAdminSignOut = useCallback(async () => {
    setAuthError(null);
    setAuthSuggestRedirect(false);
    await signOutAdmin();
  }, []);

  const handleOpenEditPlace = useCallback((place: CachedPlace) => {
    setEventToEdit(null);
    setPlaceToEdit(place);
    setAdminModalOpen(true);
  }, []);

  const handleOpenEditEvent = useCallback((ev: PeriodicEvent) => {
    setPlaceToEdit(null);
    setEventToEdit(ev);
    setAdminModalOpen(true);
  }, []);

  const handleEventCreated = useCallback((newEvent: PeriodicEvent) => {
    setEvents((prev) => [newEvent, ...prev]);
  }, []);

  const handleEventUpdated = useCallback((updatedEvent: PeriodicEvent) => {
    setEvents((prev) => prev.map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev)));
  }, []);

  const handleEventDeleted = useCallback((deletedId: string) => {
    setEvents((prev) => prev.filter((ev) => ev.id !== deletedId));
  }, []);

  // Load periodic events from API
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoadingEvents(true);
      try {
        const res = await fetch('/api/events');
        if (res.ok) {
          const data = (await res.json()) as {events?: PeriodicEvent[]};
          if (mounted) setEvents(data.events ?? []);
        }
      } catch {
        // Non-fatal fallback
      } finally {
        if (mounted) setLoadingEvents(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const navItems: Array<{id: AppTab; label: string; icon: React.ReactNode}> = [
    {id: 'dashboard', label: 'Berita Event', icon: <Newspaper className="h-4 w-4" aria-hidden="true" />},
    {id: 'wisata', label: 'Peta Wisata', icon: <Compass className="h-4 w-4" aria-hidden="true" />},
    {id: 'olahraga', label: 'Sarana Olahraga', icon: <Dumbbell className="h-4 w-4" aria-hidden="true" />},
  ];

  const appShell = (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900">
      {/* Required Google Maps Platform Demo Quota Banner */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs md:text-sm text-center sticky top-0 z-50">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Navigation Bar (Minimalist Translucent Hairline Header) */}
      <header className="sticky top-0 z-40 border-b border-neutral-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 h-14 md:h-16">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="font-display text-lg font-extrabold tracking-tight text-neutral-950 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded-md"
          >
            JelajahNusa
          </button>

          {/* Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Navigasi Utama">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1.5 text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                    active
                      ? 'border-emerald-800 text-neutral-950 font-semibold'
                      : 'border-transparent text-neutral-500 font-medium hover:text-neutral-900 hover:border-neutral-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Admin Access Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline md:hidden text-xs font-medium text-neutral-500 truncate">
              Kab. Hulu Sungai Utara
            </span>
            <button
              type="button"
              onClick={() => setAdminModalOpen(true)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isAdmin
                  ? 'border-emerald-700 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                  : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100'
              }`}
            >
              {isAdmin ? (
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
              )}
              <span>{isAdmin ? 'Panel Admin' : 'Admin'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8 py-5 sm:py-8 pb-24 md:pb-12">
        {activeTab === 'dashboard' && (
          <NewsDashboard
            events={events}
            loadingEvents={loadingEvents}
            onNavigate={setActiveTab}
            isAdmin={isAdmin}
            onEditEvent={handleOpenEditEvent}
          />
        )}

        {(activeTab === 'wisata' || activeTab === 'olahraga') && (
          <ExploreMapWorkspace
            mode={activeTab}
            mapsApiAvailable={mapsConfigReady && mapsApiKey.length > 0}
            mapErrorCode={mapErrorCode}
            customPlaces={customPlaces}
            isAdmin={isAdmin}
            onOpenAdmin={() => setAdminModalOpen(true)}
            onEditPlace={handleOpenEditPlace}
            focusedPlace={focusedAdminPlace}
            onFocusedPlaceHandled={() => setFocusedAdminPlace(null)}
          />
        )}
      </main>

      {/* Admin Places, News & Reviews Management Modal */}
      <AdminPlacesModal
        isOpen={adminModalOpen}
        initialCategory={activeTab === 'olahraga' ? 'olahraga' : 'wisata'}
        initialSection={activeTab === 'dashboard' ? 'news' : 'places'}
        initialPlaceToEdit={placeToEdit}
        onClearInitialPlaceToEdit={() => setPlaceToEdit(null)}
        initialEventToEdit={eventToEdit}
        onClearInitialEventToEdit={() => setEventToEdit(null)}
        onClose={() => setAdminModalOpen(false)}
        user={authUser}
        isAdmin={isAdmin}
        authLoading={authLoading}
        signingIn={signingIn}
        authError={authError}
        authSuggestRedirect={authSuggestRedirect}
        onSignIn={handleAdminSignIn}
        onSignInRedirect={handleAdminSignInRedirect}
        onSignOut={handleAdminSignOut}
        customPlaces={customPlaces}
        onPlacesChanged={loadCustomPlaces}
        onSelectOnMap={(place) => {
          setActiveTab(place.category);
          setFocusedAdminPlace(place);
        }}
        events={events}
        onEventCreated={handleEventCreated}
        onEventUpdated={handleEventUpdated}
        onEventDeleted={handleEventDeleted}
        mapsApiAvailable={mapsConfigReady && mapsApiKey.length > 0}
      />

      {/* Clean Minimalist Footer */}
      <footer className="hidden md:block border-t border-neutral-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 lg:px-8 py-5 text-xs text-neutral-500">
          <p>
            JelajahNusa · Kabupaten Hulu Sungai Utara — Peta Wisata, Olahraga Publik &amp; Warta Kegiatan
          </p>
          <p>
            Layanan peta didukung oleh Google Maps Platform ·{' '}
            <a
              href="https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-neutral-800"
            >
              Ketentuan Layanan Google Maps
            </a>
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (Thumb-Friendly, <= 15% Viewport Height) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-neutral-200/90 bg-white/92 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
        aria-label="Navigasi Seluler"
      >
        <div className="grid grid-cols-3 h-14 items-center">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 py-1 text-[11px] transition-colors cursor-pointer ${
                  active ? 'text-emerald-800 font-semibold' : 'text-neutral-500 font-medium'
                }`}
              >
                {item.icon}
                <span className="truncate max-w-[96px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );

  if (!mapsConfigReady) {
    return (
      <ErrorBoundary>
        <div className="min-h-screen flex items-center justify-center bg-neutral-50 text-neutral-600 text-sm">
          Memuat konfigurasi layanan peta…
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      {mapsApiKey ? (
        <APIProvider
          apiKey={mapsApiKey}
          language="id"
          region="ID"
          libraries={MAPS_LIBRARIES}
          onError={() => setMapErrorCode((prev) => prev ?? 'LOAD_FAILED')}
        >
          {appShell}
        </APIProvider>
      ) : (
        appShell
      )}
    </ErrorBoundary>
  );
}
