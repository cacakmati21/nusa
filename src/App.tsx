import React, {useCallback, useEffect, useState} from 'react';
import {Compass, Dumbbell, Lock, Newspaper, ShieldCheck} from 'lucide-react';
import type {AppTab, CachedPlace, PeriodicEvent} from './types';
import {
  type AdminStatus,
  claimAdminPasscode,
  fetchAdminStatus,
  loginAdminPasscode,
  logoutAdmin,
  subscribeAdminSession,
} from './lib/adminAuth';
import {fetchCustomPlaces} from './lib/customPlacesService';
import {NewsDashboard} from './components/NewsDashboard';
import {ExploreMapWorkspace} from './components/ExploreMapWorkspace';
import {AdminPlacesModal} from './components/AdminPlacesModal';
import {ErrorBoundary} from './components/ErrorBoundary';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');

  const [events, setEvents] = useState<PeriodicEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState<boolean>(true);

  // Free Server Passcode Admin Auth & Directory state
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [adminLabel, setAdminLabel] = useState<string>('');
  const [adminStatus, setAdminStatus] = useState<AdminStatus | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState<boolean>(false);
  const [customPlaces, setCustomPlaces] = useState<CachedPlace[]>([]);
  const [focusedAdminPlace, setFocusedAdminPlace] = useState<CachedPlace | null>(null);
  const [placeToEdit, setPlaceToEdit] = useState<CachedPlace | null>(null);
  const [eventToEdit, setEventToEdit] = useState<PeriodicEvent | null>(null);

  useEffect(() => {
    const unsub = subscribeAdminSession((session) => {
      setIsAdmin(session.authenticated);
      setAdminLabel(session.adminLabel);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      setAuthLoading(true);
      try {
        const status = await fetchAdminStatus();
        if (active) setAdminStatus(status);
      } catch {
        if (active) setAdminStatus({configured: false, envManaged: false});
      } finally {
        if (active) setAuthLoading(false);
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  const loadCustomPlaces = useCallback(async () => {
    try {
      const items = await fetchCustomPlaces();
      setCustomPlaces(items);
    } catch {
      // Non-fatal fallback
    }
  }, []);

  useEffect(() => {
    void loadCustomPlaces();
  }, [loadCustomPlaces]);

  const handleClaimAdmin = useCallback(async (passcode: string, label?: string) => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await claimAdminPasscode(passcode, label);
      setAdminStatus({configured: true, envManaged: false});
    } catch (err) {
      setAuthError(
        err instanceof Error && err.message
          ? err.message
          : 'Gagal membuat kata sandi admin.'
      );
    } finally {
      setSigningIn(false);
    }
  }, []);

  const handleLoginAdmin = useCallback(async (passcode: string) => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await loginAdminPasscode(passcode);
    } catch (err) {
      setAuthError(
        err instanceof Error && err.message
          ? err.message
          : 'Kata sandi admin tidak sesuai.'
      );
    } finally {
      setSigningIn(false);
    }
  }, []);

  const handleAdminSignOut = useCallback(() => {
    setAuthError(null);
    logoutAdmin();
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

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900">
        {/* Top Navigation Bar */}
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
          isAdmin={isAdmin}
          adminLabel={adminLabel}
          adminStatus={adminStatus}
          authLoading={authLoading}
          signingIn={signingIn}
          authError={authError}
          onClaimAdmin={handleClaimAdmin}
          onLoginAdmin={handleLoginAdmin}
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
        />

        {/* Clean Minimalist Footer */}
        <footer className="hidden md:block border-t border-neutral-200/80 bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 lg:px-8 py-5 text-xs text-neutral-500">
            <p>
              JelajahNusa · Kabupaten Hulu Sungai Utara — Peta Wisata, Olahraga Publik &amp; Warta Kegiatan
            </p>
            <p>
              Peta &amp; navigasi terbuka gratis oleh{' '}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-neutral-800"
              >
                OpenStreetMap
              </a>{' '}
              &amp; OSRM
            </p>
          </div>
        </footer>

        {/* Mobile Bottom Tab Bar */}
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
    </ErrorBoundary>
  );
}
