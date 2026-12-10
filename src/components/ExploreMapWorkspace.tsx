import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Clock,
  Compass,
  ExternalLink,
  Globe,
  ImageOff,
  Info,
  LocateFixed,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  Play,
  Plus,
  RefreshCw,
  Search,
  Square,
  Star,
  UserCheck,
} from 'lucide-react';
import type {
  CachedPlace,
  CachedRoute,
  CommunityReview,
  LatLngPoint,
  TravelModeKey,
} from '../types';
import {HSU_HUBS} from '../types';
import {
  formatDistance,
  formatDuration,
  formatIndonesianDate,
  haversineDistanceMeters,
} from '../lib/geo';
import {sanitizeCustomPlaceId} from '../lib/customPlacesService';
import {LeafletMapView} from './LeafletMapView';
import {
  GoogleMapEmbedView,
  GoogleMapSdkView,
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsSearchUrl,
} from './GoogleMapView';

interface ExploreMapWorkspaceProps {
  mode: 'wisata' | 'olahraga';
  customPlaces?: CachedPlace[];
  mapsApiAvailable?: boolean;
  onOpenAdmin?: () => void;
  onEditPlace?: (place: CachedPlace) => void;
  focusedPlace?: CachedPlace | null;
  onFocusedPlaceHandled?: () => void;
}

interface FilterOption {
  id: string;
  label: string;
}

const WISATA_FILTERS: FilterOption[] = [
  {id: 'all-wisata', label: 'Semua Wisata'},
  {id: 'sejarah-budaya', label: 'Sejarah & Budaya'},
  {id: 'alam-rawa', label: 'Wisata Alam & Rawa'},
  {id: 'budaya-kerajinan', label: 'Budaya & Kerajinan'},
  {id: 'taman-rekreasi', label: 'Taman & Rekreasi Kota'},
];

const OLAHRAGA_FILTERS: FilterOption[] = [
  {id: 'all-olahraga', label: 'Semua Sarana'},
  {id: 'lapangan', label: 'Stadion & GOR'},
  {id: 'arena', label: 'Lapangan & Arena Khusus'},
  {id: 'outdoor', label: 'Renang, Lintasan & Publik'},
];

const TRAVEL_MODES: Array<{key: TravelModeKey; label: string}> = [
  {key: 'DRIVING', label: 'Mobil'},
  {key: 'TWO_WHEELER', label: 'Motor'},
  {key: 'WALKING', label: 'Jalan Kaki'},
  {key: 'BICYCLING', label: 'Sepeda'},
  {key: 'TRANSIT', label: 'Transit'},
];

function safeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function formatBusinessStatusLabel(status?: string | null): string | null {
  if (!status) return null;
  switch (status) {
    case 'OPERATIONAL':
      return 'Beroperasi Normal';
    case 'CLOSED_TEMPORARILY':
      return 'Tutup Sementara';
    case 'CLOSED_PERMANENTLY':
      return 'Tutup Permanen';
    default:
      return null;
  }
}

interface GoogleEnrichmentRecord {
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  weekdayDescriptions?: string[];
  isOpenNow?: boolean | null;
  photos: Array<{
    url: string;
    attribution?: {displayName: string; uri?: string};
  }>;
}

const ALL_HSU_CENTER: LatLngPoint = {lat: -2.435, lng: 115.175};

function matchesWisataFilter(subCategory: string, filterId: string, filterLabel: string): boolean {
  if (filterId === 'all-wisata' || subCategory === 'Semua Wisata') return true;
  if (subCategory === filterLabel) return true;
  const legacyMap: Record<string, string> = {
    'Budaya & Sejarah': 'sejarah-budaya',
    'Alam & Taman': 'alam-rawa',
    'Rekreasi Keluarga': 'taman-rekreasi',
  };
  return legacyMap[subCategory] === filterId;
}

function matchesOlahragaFilter(subCategory: string, filterId: string, filterLabel: string): boolean {
  if (filterId === 'all-olahraga' || subCategory === 'Semua Sarana') return true;
  if (subCategory === filterLabel) return true;
  const legacyMap: Record<string, string> = {
    'Lapangan & GOR': 'lapangan',
    'Pusat Kebugaran': 'arena',
    'Lintasan & Taman': 'outdoor',
  };
  return legacyMap[subCategory] === filterId;
}

export const ExploreMapWorkspace: React.FC<ExploreMapWorkspaceProps> = ({
  mode,
  customPlaces = [],
  mapsApiAvailable = false,
  onOpenAdmin,
  onEditPlace,
  focusedPlace = null,
  onFocusedPlaceHandled,
}) => {
  const filterOptions = mode === 'wisata' ? WISATA_FILTERS : OLAHRAGA_FILTERS;
  const [selectedHubId, setSelectedHubId] = useState<string>('all');
  const [selectedVillageKey, setSelectedVillageKey] = useState<string>('');
  const [resolvedAreaCenter, setResolvedAreaCenter] = useState<LatLngPoint | null>(null);
  const [showVillageDirectory, setShowVillageDirectory] = useState<boolean>(false);
  const [activeFilterId, setActiveFilterId] = useState<string>(filterOptions[0].id);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [mapViewMode, setMapViewMode] = useState<'google' | 'multi-pin'>('google');

  const [osmPlaces, setOsmPlaces] = useState<CachedPlace[]>([]);
  const [googleEnrichMap, setGoogleEnrichMap] = useState<Record<string, GoogleEnrichmentRecord>>({});
  const [brokenCardPhotos, setBrokenCardPhotos] = useState<Record<string, boolean>>({});
  const [selectedPlace, setSelectedPlace] = useState<CachedPlace | null>(null);
  const [loadingPlaces, setLoadingPlaces] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const fetchRequestIdRef = useRef<number>(0);

  // Map camera state
  const [mapCenter, setMapCenter] = useState<LatLngPoint>(ALL_HSU_CENTER);
  const [mapZoom, setMapZoom] = useState<number>(11);

  // Real-time GPS & navigation state
  const [userPosition, setUserPosition] = useState<LatLngPoint | null>(null);
  const [gpsActive, setGpsActive] = useState<boolean>(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const [travelMode, setTravelMode] = useState<TravelModeKey>('DRIVING');
  const [activeRoute, setActiveRoute] = useState<CachedRoute | null>(null);
  const [computingRoute, setComputingRoute] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Live navigation simulation along computed route
  const [navSimRunning, setNavSimRunning] = useState<boolean>(false);
  const [navSimIndex, setNavSimIndex] = useState<number>(0);

  // Community reviews & gallery state
  const [communityReviews, setCommunityReviews] = useState<CommunityReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState<boolean>(false);
  const [reviewAuthor, setReviewAuthor] = useState<string>('');
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState<boolean>(false);
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);

  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);
  const [brokenProfilePhotos, setBrokenProfilePhotos] = useState<Record<string, boolean>>({});
  const profileSectionRef = useRef<HTMLDivElement | null>(null);

  // Enrich places with live Google Maps Place Details & Photos
  useEffect(() => {
    const prioritized = [
      ...customPlaces.filter((p) => p.category === mode),
      ...customPlaces.filter((p) => p.category !== mode),
    ];
    const missingIds = Array.from(
      new Set(
        prioritized
          .map((p) => p.googlePlaceId)
          .filter((id): id is string => Boolean(id && !googleEnrichMap[id]))
      )
    ).slice(0, 36);
    if (missingIds.length === 0) return;

    let cancelled = false;
    fetch(`/api/places/google-enrich?placeIds=${encodeURIComponent(missingIds.join(','))}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {items?: Record<string, GoogleEnrichmentRecord>} | null) => {
        if (!cancelled && data?.items && Object.keys(data.items).length > 0) {
          setGoogleEnrichMap((prev) => ({...prev, ...data.items}));
        }
      })
      .catch(() => {
        // Optional live enrichment; seeded photo proxy URLs remain active
      });
    return () => {
      cancelled = true;
    };
  }, [customPlaces, googleEnrichMap]);

  // Reset filter when mode switches between wisata <-> olahraga
  useEffect(() => {
    setActiveFilterId(mode === 'wisata' ? WISATA_FILTERS[0].id : OLAHRAGA_FILTERS[0].id);
    setSearchQuery('');
    setSelectedPlace(null);
    setActiveRoute(null);
    setNavSimRunning(false);
    setNavSimIndex(0);
    setActivePhotoIndex(0);
  }, [mode]);

  const isAllHubs = selectedHubId === 'all';
  const activeHub = useMemo(
    () => HSU_HUBS.find((h) => h.id === selectedHubId) ?? HSU_HUBS[1],
    [selectedHubId]
  );

  const selectedVillage = useMemo(() => {
    if (isAllHubs || !selectedVillageKey) return null;
    const [vType, ...rest] = selectedVillageKey.split('::');
    const vName = rest.join('::');
    return activeHub.villages.find((v) => v.type === vType && v.name === vName) ?? null;
  }, [activeHub, isAllHubs, selectedVillageKey]);

  const currentCenter = useMemo<LatLngPoint>(() => {
    if (userPosition) return userPosition;
    if (resolvedAreaCenter) return resolvedAreaCenter;
    return isAllHubs ? ALL_HSU_CENTER : activeHub.center;
  }, [activeHub, isAllHubs, resolvedAreaCenter, userPosition]);

  const enrichedCustomPlaces = useMemo(() => {
    return customPlaces.map((cp) => {
      const enrich = cp.googlePlaceId ? googleEnrichMap[cp.googlePlaceId] : undefined;
      if (!enrich) return cp;
      const livePhotos = enrich.photos.map((p) => p.url);
      const liveAttrs = enrich.photos
        .map((p) => p.attribution)
        .filter((a): a is {displayName: string; uri?: string} => Boolean(a));
      return {
        ...cp,
        rating: enrich.rating ?? cp.rating,
        userRatingCount: enrich.userRatingCount ?? cp.userRatingCount,
        googleMapsUri: enrich.googleMapsUri ?? cp.googleMapsUri,
        weekdayDescriptions: enrich.weekdayDescriptions ?? cp.weekdayDescriptions,
        isOpenNow: enrich.isOpenNow ?? cp.isOpenNow,
        photoUrl: livePhotos[0] ?? cp.photoUrl,
        photoUrls: livePhotos.length > 0 ? livePhotos : cp.photoUrls,
        photoAttribution: liveAttrs[0] ?? cp.photoAttribution,
        photoAttributions: liveAttrs.length > 0 ? liveAttrs : cp.photoAttributions,
      };
    });
  }, [customPlaces, googleEnrichMap]);

  const matchingCustomPlaces = useMemo(() => {
    const activeFilter =
      filterOptions.find((f) => f.id === activeFilterId) ?? filterOptions[0];
    const isAllFilter = activeFilterId === 'all-wisata' || activeFilterId === 'all-olahraga';
    const q = searchQuery.trim().toLowerCase();

    return enrichedCustomPlaces.filter((cp) => {
      if (cp.category !== mode) return false;
      if (!isAllHubs && cp.kecamatanId && cp.kecamatanId !== selectedHubId && !q) {
        return false;
      }
      if (
        selectedVillage &&
        cp.villageLabel &&
        !cp.villageLabel.toLowerCase().includes(selectedVillage.name.toLowerCase())
      ) {
        return false;
      }
      if (!isAllFilter) {
        if (mode === 'wisata') {
          if (!matchesWisataFilter(cp.subCategory, activeFilterId, activeFilter.label)) {
            return false;
          }
        } else if (!matchesOlahragaFilter(cp.subCategory, activeFilterId, activeFilter.label)) {
          return false;
        }
      }
      if (q) {
        const hay = `${cp.name} ${cp.address} ${cp.subCategory} ${cp.kecamatanName ?? ''} ${cp.villageLabel ?? ''} ${cp.editorialSummary ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedCustomPlaces, mode, isAllHubs, selectedHubId, selectedVillage, activeFilterId, filterOptions, searchQuery]);

  const matchingOsmPlaces = useMemo(() => {
    const activeFilter =
      filterOptions.find((f) => f.id === activeFilterId) ?? filterOptions[0];
    const isAllFilter = activeFilterId === 'all-wisata' || activeFilterId === 'all-olahraga';
    const q = searchQuery.trim().toLowerCase();

    return osmPlaces.filter((op) => {
      if (
        !isAllFilter &&
        op.subCategory !== activeFilter.label &&
        op.subCategory !== 'Semua Wisata' &&
        op.subCategory !== 'Semua Sarana' &&
        !(mode === 'wisata' && matchesWisataFilter(op.subCategory, activeFilterId, activeFilter.label)) &&
        !(mode === 'olahraga' && matchesOlahragaFilter(op.subCategory, activeFilterId, activeFilter.label))
      ) {
        return false;
      }
      if (q) {
        const hay = `${op.name} ${op.address} ${op.subCategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [osmPlaces, activeFilterId, filterOptions, searchQuery, mode]);

  const displayedPlaces = useMemo(() => {
    const seen: Record<string, boolean> = {};
    const merged: CachedPlace[] = [];
    for (const cp of matchingCustomPlaces) {
      seen[cp.id] = true;
      merged.push(cp);
    }
    for (const op of matchingOsmPlaces) {
      const sanitizedId = sanitizeCustomPlaceId(op.id);
      if (!seen[op.id] && !seen[sanitizedId]) {
        seen[op.id] = true;
        merged.push(op);
      }
    }
    if (mode === 'olahraga') {
      merged.sort(
        (a, b) =>
          haversineDistanceMeters(currentCenter, a.location) -
          haversineDistanceMeters(currentCenter, b.location)
      );
    }
    return merged;
  }, [matchingCustomPlaces, matchingOsmPlaces, mode, currentCenter]);

  useEffect(() => {
    if (!selectedVillage && !userPosition) {
      setMapCenter(isAllHubs ? ALL_HSU_CENTER : activeHub.center);
      setMapZoom(isAllHubs ? 11 : 13);
    }
  }, [activeHub, isAllHubs, selectedVillage, userPosition]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const toggleLiveGps = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsError('Perangkat tidak mendukung geolokasi GPS.');
      return;
    }
    if (gpsActive && watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setGpsActive(false);
      return;
    }
    setGpsError(null);
    setGpsActive(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const pt = {lat: pos.coords.latitude, lng: pos.coords.longitude};
        setUserPosition(pt);
        setMapCenter(pt);
      },
      (err) => {
        setGpsError(
          err.code === 1
            ? 'Izin lokasi ditolak. Menggunakan titik kota terpilih.'
            : 'Sinyal GPS lemah, menggunakan koordinat wilayah.'
        );
        setGpsActive(false);
      },
      {enableHighAccuracy: true, maximumAge: 5000, timeout: 10000}
    );
  }, [gpsActive]);

  // Discover supplementary places via free OpenStreetMap Nominatim + Overpass server endpoint
  const fetchPlaces = useCallback(
    async (customQuery?: string) => {
      const reqId = ++fetchRequestIdRef.current;
      setLoadingPlaces(true);
      setSearchError(null);

      const hub = HSU_HUBS.find((h) => h.id === selectedHubId) ?? HSU_HUBS[1];
      const baseCenter = userPosition ?? hub.center;
      const queryText = (customQuery ?? searchQuery).trim();

      try {
        const params = new URLSearchParams({
          mode,
          lat: String(baseCenter.lat),
          lng: String(baseCenter.lng),
          hubId: hub.id,
          hubName: hub.shortName,
        });
        if (selectedVillage) {
          params.set('villageName', `${selectedVillage.type} ${selectedVillage.name}`);
        }
        if (queryText) {
          params.set('q', queryText);
        }

        const res = await fetch(`/api/places/discover?${params.toString()}`);
        if (!res.ok) {
          throw new Error('Gagal memuat data OpenStreetMap.');
        }

        const data = (await res.json()) as {
          places?: CachedPlace[];
          resolvedCenter?: LatLngPoint | null;
        };

        if (reqId !== fetchRequestIdRef.current) return;

        if (data.resolvedCenter) {
          setResolvedAreaCenter(data.resolvedCenter);
          if (!userPosition) {
            setMapCenter(data.resolvedCenter);
            setMapZoom(selectedVillage ? 14 : 13);
          }
        } else if (!selectedVillage && !queryText) {
          setResolvedAreaCenter(null);
        }

        const discovered = Array.isArray(data.places) ? data.places : [];
        if (mode === 'olahraga') {
          const refCenter = userPosition ?? data.resolvedCenter ?? hub.center;
          discovered.sort(
            (a, b) =>
              haversineDistanceMeters(refCenter, a.location) -
              haversineDistanceMeters(refCenter, b.location)
          );
        }
        setOsmPlaces(discovered);
      } catch {
        if (reqId !== fetchRequestIdRef.current) return;
        // Curated directory remains fully functional even if Overpass is temporarily slow
        setOsmPlaces([]);
        setSearchError(null);
      } finally {
        if (reqId === fetchRequestIdRef.current) {
          setLoadingPlaces(false);
        }
      }
    },
    [mode, selectedHubId, selectedVillage, userPosition, searchQuery]
  );

  useEffect(() => {
    void fetchPlaces();
  }, [mode, selectedHubId, selectedVillageKey]);

  const handleSelectPlace = useCallback(async (place: CachedPlace) => {
    setSelectedPlace(place);
    setActivePhotoIndex(0);
    setReviewFeedback(null);
    setMapCenter(place.location);
    setMapZoom(15);

    setLoadingReviews(true);
    try {
      const res = await fetch(`/api/reviews?placeId=${encodeURIComponent(place.id)}`);
      if (res.ok) {
        const data = (await res.json()) as {reviews?: CommunityReview[]};
        setCommunityReviews(data.reviews ?? []);
      } else {
        setCommunityReviews([]);
      }
    } catch {
      setCommunityReviews([]);
    } finally {
      setLoadingReviews(false);
    }
  }, []);

  // Select place requested from Admin modal ("Lihat di Peta")
  useEffect(() => {
    if (!focusedPlace) return;
    if (focusedPlace.kecamatanId && HSU_HUBS.some((h) => h.id === focusedPlace.kecamatanId)) {
      setSelectedHubId(focusedPlace.kecamatanId);
      setSelectedVillageKey('');
      setResolvedAreaCenter(null);
    }
    void handleSelectPlace(focusedPlace);
    onFocusedPlaceHandled?.();
  }, [focusedPlace, handleSelectPlace, onFocusedPlaceHandled]);

  // Keep selectedPlace synchronized if added, edited, removed, or enriched
  useEffect(() => {
    if (!selectedPlace) return;
    const sanitizedId = sanitizeCustomPlaceId(selectedPlace.id);
    const latest = enrichedCustomPlaces.find(
      (cp) => cp.id === selectedPlace.id || cp.id === sanitizedId
    );
    if (selectedPlace.isAdminManaged && !latest) {
      setSelectedPlace(null);
    } else if (
      latest &&
      (latest.cachedAt !== selectedPlace.cachedAt ||
        latest.name !== selectedPlace.name ||
        latest.rating !== selectedPlace.rating ||
        latest.photoUrls?.length !== selectedPlace.photoUrls?.length ||
        !selectedPlace.isAdminManaged)
    ) {
      setSelectedPlace(latest);
    }
  }, [enrichedCustomPlaces, selectedPlace]);

  // Compute route via free server OSRM proxy (with Haversine fallback)
  const handleComputeRoute = useCallback(
    async (destinationPlace: CachedPlace, modeOverride?: TravelModeKey) => {
      const targetMode = modeOverride ?? travelMode;
      const origin = currentCenter;

      setComputingRoute(true);
      setRouteError(null);
      setNavSimRunning(false);
      setNavSimIndex(0);

      try {
        const res = await fetch('/api/route', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            origin,
            destination: destinationPlace.location,
            travelMode: targetMode,
          }),
        });
        if (!res.ok) {
          throw new Error('Gagal menghitung rute.');
        }

        const data = (await res.json()) as {
          distanceMeters: number;
          durationSeconds: number;
          path: LatLngPoint[];
          steps: CachedRoute['steps'];
          fallback?: boolean;
        };

        const routeRecord: CachedRoute = {
          id: `route-${destinationPlace.id}-${targetMode}`,
          placeId: destinationPlace.id,
          destinationName: destinationPlace.name,
          origin,
          destination: destinationPlace.location,
          travelMode: targetMode,
          distanceMeters: data.distanceMeters,
          durationSeconds: data.durationSeconds,
          path:
            Array.isArray(data.path) && data.path.length >= 2
              ? data.path
              : [origin, destinationPlace.location],
          steps: Array.isArray(data.steps) ? data.steps : [],
          cachedAt: new Date().toISOString(),
        };

        setActiveRoute(routeRecord);
      } catch {
        setRouteError('Gagal menghitung rute. Silakan coba lagi atau ganti moda perjalanan.');
      } finally {
        setComputingRoute(false);
      }
    },
    [travelMode, currentCenter]
  );

  // Live simulation ticker along active route polyline
  useEffect(() => {
    if (!navSimRunning || !activeRoute || activeRoute.path.length < 2) return;
    const timer = window.setInterval(() => {
      setNavSimIndex((prev) => {
        if (prev >= activeRoute.path.length - 1) {
          setNavSimRunning(false);
          return prev;
        }
        return prev + 1;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [navSimRunning, activeRoute]);

  const simulatedPosition = useMemo<LatLngPoint | null>(() => {
    if (!activeRoute || activeRoute.path.length === 0) return null;
    if (!navSimRunning && navSimIndex === 0) return null;
    return activeRoute.path[Math.min(navSimIndex, activeRoute.path.length - 1)] ?? null;
  }, [activeRoute, navSimRunning, navSimIndex]);

  const liveNavProgress = useMemo(() => {
    if (!activeRoute) return null;
    const pos = simulatedPosition ?? userPosition ?? activeRoute.origin;
    const remainingMeters = haversineDistanceMeters(pos, activeRoute.destination);
    const ratio = activeRoute.path.length > 1 ? navSimIndex / (activeRoute.path.length - 1) : 0;
    const remainingSeconds = Math.max(30, Math.round(activeRoute.durationSeconds * (1 - ratio)));
    const stepIndex =
      activeRoute.steps.length > 0
        ? Math.min(activeRoute.steps.length - 1, Math.floor(ratio * activeRoute.steps.length))
        : 0;
    return {
      remainingMeters,
      remainingSeconds,
      currentStep: activeRoute.steps[stepIndex] ?? null,
      percent: Math.round(ratio * 100),
    };
  }, [activeRoute, simulatedPosition, userPosition, navSimIndex]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlace) return;
    if (!reviewAuthor.trim() || !reviewComment.trim()) {
      setReviewFeedback('Nama dan ulasan wajib diisi.');
      return;
    }

    setSubmittingReview(true);
    setReviewFeedback(null);

    const payload: CommunityReview = {
      id: `local-${Date.now()}`,
      placeId: selectedPlace.id,
      placeName: selectedPlace.name,
      authorName: reviewAuthor.trim(),
      rating: reviewRating,
      comment: reviewComment.trim(),
      visitMode: mode,
      createdAt: new Date().toISOString(),
    };

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as {review: CommunityReview};
        setCommunityReviews((prev) => [data.review, ...prev]);
        setReviewFeedback('Terima kasih! Ulasan Anda berhasil diterbitkan.');
        setReviewAuthor('');
        setReviewComment('');
        setReviewRating(5);
      } else {
        setReviewFeedback('Gagal mengirim ulasan. Silakan coba lagi beberapa saat.');
      }
    } catch {
      setReviewFeedback('Gagal mengirim ulasan. Periksa koneksi internet Anda lalu coba lagi.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Workspace Header & Search Toolbar */}
      <div className="rounded-xl border border-stone-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold text-emerald-800">
              {mode === 'wisata'
                ? 'Kabupaten Hulu Sungai Utara · Terhubung ke Google Maps'
                : 'Kabupaten Hulu Sungai Utara · Sarana Olahraga Publik · Google Maps'}
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {mode === 'wisata'
                ? 'Peta Destinasi Wisata Hulu Sungai Utara'
                : 'Lapangan & Pusat Kebugaran di Hulu Sungai Utara'}
            </h2>
            <p className="mt-1 text-sm text-slate-600 max-w-2xl">
              {mode === 'wisata'
                ? 'Jelajahi wisata di Amuntai hingga kawasan rawa Danau Panggang dan Paminggir langsung di Google Maps, lihat ulasan, serta hitung rute perjalanan.'
                : 'Temukan lapangan olahraga, GOR, stadion, dan pusat kebugaran terdekat di Hulu Sungai Utara dengan tampilan peta terhubung ke Google Maps.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedHubId}
              onChange={(e) => {
                setSelectedHubId(e.target.value);
                setSelectedVillageKey('');
                setResolvedAreaCenter(null);
                setShowVillageDirectory(false);
              }}
              aria-label="Pilih kecamatan di Hulu Sungai Utara"
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              <option value="all">Semua Kecamatan (10 Kec. HSU)</option>
              {HSU_HUBS.map((hub) => (
                <option key={hub.id} value={hub.id}>
                  Kec. {hub.label}
                </option>
              ))}
            </select>

            <select
              value={selectedVillageKey}
              onChange={(e) => setSelectedVillageKey(e.target.value)}
              disabled={isAllHubs}
              aria-label="Pilih desa atau kelurahan"
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              {isAllHubs ? (
                <option value="">Semua Desa / Kelurahan HSU</option>
              ) : (
                <>
                  <option value="">Semua Desa / Kelurahan ({activeHub.villages.length})</option>
                  {activeHub.villages.map((v) => {
                    const key = `${v.type}::${v.name}`;
                    return (
                      <option key={key} value={key}>
                        {v.type === 'Kelurahan' ? 'Kel.' : 'Desa'} {v.name}
                      </option>
                    );
                  })}
                </>
              )}
            </select>

            <button
              type="button"
              onClick={toggleLiveGps}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gpsActive
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-stone-300 bg-white text-slate-800 hover:bg-stone-100'
              }`}
            >
              <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
              {gpsActive ? 'GPS Live Aktif' : 'Aktifkan GPS Live'}
            </button>

            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-950 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {mode === 'wisata' ? 'Tambah Wisata' : 'Tambah Sarana Olahraga'}
              </button>
            )}
          </div>
        </div>

        {/* Search + Segmented Category Filter */}
        <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-t border-stone-200 pt-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchPlaces(searchQuery);
            }}
            className="flex flex-1 max-w-md items-center gap-2"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  mode === 'wisata'
                    ? 'Cari wisata di Amuntai, Alabio, Paminggir...'
                    : 'Cari GOR, stadion, lapangan, gym di HSU...'
                }
                className="w-full rounded-lg border border-stone-300 bg-stone-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loadingPlaces}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cari
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-stone-100 p-1">
            {filterOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActiveFilterId(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFilterId === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Administrative Coverage Strip: 10 Kecamatan & Desa/Kelurahan Directory */}
        <div className="mt-3 border-t border-stone-100 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="text-slate-600">
              Cakupan aktif:{' '}
              <span className="font-semibold text-slate-900">
                {isAllHubs
                  ? 'Seluruh Kabupaten Hulu Sungai Utara (10 Kecamatan)'
                  : `Kecamatan ${activeHub.shortName}`}
              </span>{' '}
              {!isAllHubs && `(${activeHub.summaryLabel})`}
              {selectedVillage && (
                <>
                  {' · '}
                  <span className="font-semibold text-emerald-800">
                    {selectedVillage.type} {selectedVillage.name}
                  </span>
                </>
              )}
            </p>
            {!isAllHubs && (
              <button
                type="button"
                onClick={() => setShowVillageDirectory((prev) => !prev)}
                className="font-semibold text-emerald-800 hover:text-emerald-950 underline cursor-pointer"
              >
                {showVillageDirectory
                  ? 'Tutup Daftar Desa & Kelurahan'
                  : `Lihat Daftar ${activeHub.villages.length} Desa/Kelurahan`}
              </button>
            )}
          </div>

          {!isAllHubs && showVillageDirectory && (
            <div className="mt-3 rounded-lg border border-stone-200 bg-stone-50 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-slate-700">
                  Pilih Desa / Kelurahan di Kec. {activeHub.shortName} untuk memfilter{' '}
                  {mode === 'wisata' ? 'destinasi wisata' : 'sarana olahraga'}:
                </p>
                {selectedVillageKey && (
                  <button
                    type="button"
                    onClick={() => setSelectedVillageKey('')}
                    className="text-[11px] font-semibold text-emerald-800 hover:underline cursor-pointer"
                  >
                    Tampilkan Satu Kecamatan
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-1.5">
                {activeHub.villages.map((v) => {
                  const key = `${v.type}::${v.name}`;
                  const isActive = selectedVillageKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedVillageKey(isActive ? '' : key)}
                      className={`rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors truncate cursor-pointer ${
                        isActive
                          ? 'border-emerald-700 bg-emerald-700 text-white font-semibold'
                          : 'border-stone-200 bg-white text-slate-700 hover:border-emerald-400 hover:text-emerald-900'
                      }`}
                    >
                      {v.type === 'Kelurahan' ? `Kel. ${v.name}` : v.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {gpsError && <p className="mt-2 text-xs text-amber-700">{gpsError}</p>}
        {searchError && <p className="mt-2 text-xs text-red-700">{searchError}</p>}
      </div>

      {/* Main Split Grid: Directory List + OpenStreetMap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left/Top: Places List */}
        <div className="lg:col-span-4 rounded-xl border border-stone-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
            <h3 className="text-sm font-bold text-slate-900">
              {mode === 'wisata' ? 'Daftar Destinasi' : 'Sarana Olahraga Terdekat'}
              <span className="ml-2 text-xs font-normal text-slate-500 tabular-nums">
                ({displayedPlaces.length})
              </span>
            </h3>
            <button
              type="button"
              onClick={() => void fetchPlaces()}
              disabled={loadingPlaces}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:text-emerald-950 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingPlaces ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Muat Ulang
            </button>
          </div>

          <div className="max-h-[540px] divide-y divide-stone-100 overflow-y-auto">
            {loadingPlaces && displayedPlaces.length === 0 ? (
              <div className="space-y-3 p-4">
                {[1, 2, 3, 4].map((skeleton) => (
                  <div key={skeleton} className="h-20 animate-pulse rounded-lg bg-stone-100" />
                ))}
              </div>
            ) : displayedPlaces.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-sm font-medium text-slate-800">
                  Belum ada lokasi ditemukan untuk kata kunci tersebut.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveFilterId(filterOptions[0].id);
                    void fetchPlaces('');
                  }}
                  className="mt-3 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-stone-100 cursor-pointer"
                >
                  Reset Pencarian
                </button>
              </div>
            ) : (
              displayedPlaces.map((place) => {
                const distMeters = haversineDistanceMeters(currentCenter, place.location);
                const isSelected = selectedPlace?.id === place.id;
                const thumbUrl = place.photoUrl || place.photoUrls?.[0];
                const isThumbBroken = thumbUrl ? brokenCardPhotos[`${place.id}:${thumbUrl}`] : true;
                return (
                  <div
                    key={place.id}
                    onClick={() => void handleSelectPlace(place)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void handleSelectPlace(place);
                      }
                    }}
                    className={`p-3.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-emerald-50/70' : 'hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-stone-200 bg-stone-100 flex items-center justify-center">
                        {thumbUrl && !isThumbBroken ? (
                          <img
                            src={thumbUrl}
                            alt={place.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenCardPhotos((prev) => ({
                                ...prev,
                                [`${place.id}:${thumbUrl}`]: true,
                              }))
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <MapPin className="h-5 w-5 text-emerald-700/60" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-bold text-slate-900 line-clamp-1">
                            {place.name}
                          </h4>
                          <span className="shrink-0 font-mono text-xs font-semibold text-emerald-800 tabular-nums">
                            {formatDistance(distMeters)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600 line-clamp-2">{place.address}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span className="font-medium text-emerald-900">{place.subCategory}</span>
                          {typeof place.rating === 'number' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-medium text-slate-800 tabular-nums">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-500" aria-hidden="true" />
                                {place.rating.toFixed(1)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Connected Google Maps + Destination Profile + Navigation HUD */}
        <div className="lg:col-span-8 space-y-5">
          <div className="rounded-xl border border-stone-200 bg-white overflow-hidden">
            {/* Map Connection Strip & Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50/80 px-4 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold text-slate-900 truncate">
                  {selectedPlace
                    ? `Google Maps · ${selectedPlace.name}`
                    : isAllHubs
                      ? 'Google Maps · Kabupaten Hulu Sungai Utara'
                      : `Google Maps · Kec. ${activeHub.shortName}`}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!mapsApiAvailable && (
                  <div className="flex items-center gap-1 rounded-lg bg-stone-200/70 p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setMapViewMode('google')}
                      className={`rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
                        mapViewMode === 'google'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Google Maps
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapViewMode('multi-pin')}
                      className={`rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
                        mapViewMode === 'multi-pin'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Peta Semua Pin
                    </button>
                  </div>
                )}

                <a
                  href={
                    activeRoute
                      ? buildGoogleMapsDirectionsUrl(
                          activeRoute.destination,
                          activeRoute.origin,
                          activeRoute.travelMode
                        )
                      : selectedPlace
                        ? buildGoogleMapsSearchUrl(
                            selectedPlace.location,
                            selectedPlace.name,
                            selectedPlace.googleMapsUri,
                            selectedPlace.googlePlaceId
                          )
                        : buildGoogleMapsSearchUrl(mapCenter)
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-stone-100 whitespace-nowrap shrink-0"
                >
                  <span>Buka Google Maps</span>
                  <ExternalLink className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="h-[440px] lg:h-[520px] w-full relative">
              {mapsApiAvailable ? (
                <GoogleMapSdkView
                  center={mapCenter}
                  zoom={mapZoom}
                  places={displayedPlaces}
                  selectedPlace={selectedPlace}
                  mode={mode}
                  userPosition={simulatedPosition ?? userPosition}
                  routeOrigin={activeRoute?.origin ?? currentCenter}
                  routeDestination={activeRoute?.destination ?? selectedPlace?.location ?? null}
                  routePath={activeRoute?.path ?? null}
                  travelMode={travelMode}
                  onSelectPlace={(pl) => void handleSelectPlace(pl)}
                  onRoutePlace={(pl) => void handleComputeRoute(pl)}
                />
              ) : mapViewMode === 'google' ? (
                <GoogleMapEmbedView
                  center={mapCenter}
                  zoom={mapZoom}
                  selectedPlace={selectedPlace}
                  routeOrigin={activeRoute?.origin ?? currentCenter}
                  routeDestination={activeRoute?.destination ?? selectedPlace?.location ?? null}
                  travelMode={travelMode}
                  showDirectionsInEmbed={Boolean(activeRoute)}
                />
              ) : (
                <LeafletMapView
                  center={mapCenter}
                  zoom={mapZoom}
                  places={displayedPlaces}
                  selectedPlace={selectedPlace}
                  mode={mode}
                  userPosition={simulatedPosition ?? userPosition}
                  routePath={activeRoute?.path ?? null}
                  onSelectPlace={(pl) => void handleSelectPlace(pl)}
                  onRoutePlace={(pl) => void handleComputeRoute(pl)}
                />
              )}
            </div>
          </div>

          {/* Destination Profile Info Directly Below Map */}
          <div ref={profileSectionRef}>
            {!selectedPlace ? (
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
                      <Info className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-display text-base sm:text-lg font-bold text-neutral-950">
                        Profil Info {mode === 'wisata' ? 'Destinasi Wisata' : 'Sarana Olahraga'}
                      </h3>
                      <p className="mt-1 text-sm text-neutral-600 leading-relaxed">
                        Pilih salah satu pin pada peta atau lokasi di daftar untuk menampilkan profil lengkap destinasi, galeri foto, jam operasional, kontak, fasilitas, dan ulasan pengunjung.
                      </p>
                    </div>
                  </div>
                </div>

                {displayedPlaces.length > 0 && (
                  <div className="mt-4 border-t border-neutral-100 pt-4">
                    <p className="text-xs font-medium text-neutral-500">
                      Pilihan cepat {mode === 'wisata' ? 'wisata' : 'lokasi'}{' '}
                      {isAllHubs ? 'di Kabupaten HSU' : `di Kec. ${activeHub.shortName}`}:
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {displayedPlaces.slice(0, 4).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => void handleSelectPlace(p)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-800 transition-colors hover:border-emerald-700 hover:bg-emerald-50 hover:text-emerald-950 cursor-pointer"
                        >
                          <MapPin className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                          <span className="truncate max-w-[200px]">{p.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              (() => {
                const gallery =
                  selectedPlace.photoUrls && selectedPlace.photoUrls.length > 0
                    ? selectedPlace.photoUrls
                    : selectedPlace.photoUrl
                      ? [selectedPlace.photoUrl]
                      : [];
                const clampedIndex = Math.min(activePhotoIndex, Math.max(0, gallery.length - 1));
                const activePhoto = gallery[clampedIndex];
                const activePhotoAttr =
                  selectedPlace.photoAttributions?.[clampedIndex] ??
                  selectedPlace.photoAttribution ??
                  null;
                const statusText = formatBusinessStatusLabel(selectedPlace.businessStatus);
                const websiteSafe = safeExternalUrl(selectedPlace.websiteUri);
                const googleMapsPlaceLink = buildGoogleMapsSearchUrl(
                  selectedPlace.location,
                  selectedPlace.name,
                  selectedPlace.googleMapsUri,
                  selectedPlace.googlePlaceId
                );
                const googleMapsRouteLink = buildGoogleMapsDirectionsUrl(
                  selectedPlace.location,
                  currentCenter,
                  travelMode
                );
                const distToPlace = haversineDistanceMeters(currentCenter, selectedPlace.location);

                return (
                  <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
                    {/* Top Profile Header Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50/80 px-5 py-3.5 sm:px-6">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600">
                        <span className="font-semibold text-emerald-800">
                          Profil Info {mode === 'wisata' ? 'Wisata' : 'Sarana Olahraga'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{selectedPlace.primaryTypeDisplayName ?? selectedPlace.subCategory}</span>
                        {typeof selectedPlace.rating === 'number' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                              ★ {selectedPlace.rating.toFixed(1)}
                              {typeof selectedPlace.userRatingCount === 'number'
                                ? ` (${selectedPlace.userRatingCount.toLocaleString('id-ID')})`
                                : ''}
                            </span>
                          </>
                        )}
                        {statusText && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-neutral-700">{statusText}</span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-neutral-500">
                        <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                          {formatDistance(distToPlace)}
                        </span>
                      </div>
                    </div>

                    <div className="p-5 sm:p-6 space-y-6">
                      {/* Identity & Photo Showcase */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-start">
                        {gallery.length > 0 && (
                          <div className="md:col-span-5 space-y-2">
                            <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100">
                              {activePhoto && !brokenProfilePhotos[activePhoto] ? (
                                <img
                                  src={activePhoto}
                                  alt={selectedPlace.name}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setBrokenProfilePhotos((prev) => ({...prev, [activePhoto]: true}))
                                  }
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex flex-col items-center justify-center gap-1.5 text-neutral-400">
                                  <ImageOff className="h-6 w-6" aria-hidden="true" />
                                  <span className="text-xs">Foto tidak tersedia</span>
                                </div>
                              )}
                            </div>

                            {activePhoto && activePhoto.includes('/api/places/google-photo') && (
                              <p className="text-[11px] text-neutral-500 leading-tight">
                                Foto Google Maps
                                {activePhotoAttr?.displayName && (
                                  <>
                                    {' · © '}
                                    {activePhotoAttr.uri ? (
                                      <a
                                        href={activePhotoAttr.uri}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="underline hover:text-neutral-800"
                                      >
                                        {activePhotoAttr.displayName}
                                      </a>
                                    ) : (
                                      <span>{activePhotoAttr.displayName}</span>
                                    )}
                                  </>
                                )}
                              </p>
                            )}

                            {gallery.length > 1 && (
                              <div className="grid grid-cols-4 gap-1.5">
                                {gallery.map((photoSrc, idx) => (
                                  <button
                                    key={`${selectedPlace.id}-ph-${idx}`}
                                    type="button"
                                    onClick={() => setActivePhotoIndex(idx)}
                                    aria-label={`Lihat foto ${idx + 1} ${selectedPlace.name}`}
                                    className={`aspect-[4/3] overflow-hidden rounded-lg border transition-all cursor-pointer bg-neutral-100 flex items-center justify-center ${
                                      activePhotoIndex === idx
                                        ? 'border-emerald-700 ring-2 ring-emerald-700/30'
                                        : 'border-neutral-200 opacity-80 hover:opacity-100'
                                    }`}
                                  >
                                    {!brokenProfilePhotos[photoSrc] ? (
                                      <img
                                        src={photoSrc}
                                        alt={`${selectedPlace.name} ${idx + 1}`}
                                        referrerPolicy="no-referrer"
                                        onError={() =>
                                          setBrokenProfilePhotos((prev) => ({...prev, [photoSrc]: true}))
                                        }
                                        className="h-full w-full object-cover"
                                      />
                                    ) : (
                                      <ImageOff className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
                                    )}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        <div
                          className={`min-w-0 space-y-3.5 ${
                            gallery.length > 0 ? 'md:col-span-7' : 'md:col-span-12'
                          }`}
                        >
                          <div>
                            <h3 className="font-display text-xl sm:text-2xl font-bold text-neutral-950 leading-snug">
                              {selectedPlace.name}
                            </h3>
                            <p className="mt-1.5 flex items-start gap-1.5 text-sm text-neutral-600 leading-relaxed">
                              <MapPin className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{selectedPlace.address}</span>
                            </p>
                          </div>

                          {selectedPlace.editorialSummary && (
                            <p className="rounded-xl bg-neutral-50 p-3.5 text-sm text-neutral-700 leading-relaxed">
                              {selectedPlace.editorialSummary}
                            </p>
                          )}

                          {/* Quick Action Controls */}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => void handleComputeRoute(selectedPlace)}
                              disabled={computingRoute}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-950 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                              {computingRoute ? 'Menghitung Rute...' : 'Arahkan Rute'}
                            </button>

                            <a
                              href={googleMapsPlaceLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 whitespace-nowrap shrink-0"
                            >
                              Buka Google Maps
                              <ExternalLink className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                            </a>

                            <a
                              href={googleMapsRouteLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 whitespace-nowrap shrink-0"
                            >
                              Rute Google Maps
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>

                            {onEditPlace && (
                              <button
                                type="button"
                                onClick={() => onEditPlace(selectedPlace)}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-700 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-950 transition-colors hover:bg-emerald-100 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5 text-emerald-800" aria-hidden="true" />
                                Edit Data
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Structured Facts & Contact Profile Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 border-t border-neutral-200 pt-5">
                        <div className="rounded-xl bg-neutral-50 p-3.5">
                          <p className="text-[11px] font-medium text-neutral-500">Kategori Lokasi</p>
                          <p className="mt-1 text-xs sm:text-sm font-semibold text-neutral-900">
                            {selectedPlace.primaryTypeDisplayName ?? selectedPlace.subCategory}
                          </p>
                        </div>

                        <div className="rounded-xl bg-neutral-50 p-3.5">
                          <p className="text-[11px] font-medium text-neutral-500">Koordinat Peta</p>
                          <p className="mt-1 font-mono text-xs sm:text-sm font-semibold text-neutral-900 tabular-nums">
                            {selectedPlace.location.lat.toFixed(5)}, {selectedPlace.location.lng.toFixed(5)}
                          </p>
                        </div>

                        <div className="rounded-xl bg-neutral-50 p-3.5">
                          <p className="text-[11px] font-medium text-neutral-500">Status &amp; Operasional</p>
                          <p className="mt-1 text-xs sm:text-sm font-semibold text-neutral-900">
                            {selectedPlace.openingHoursSummary || statusText || 'Terbuka untuk Umum'}
                          </p>
                        </div>

                        {selectedPlace.nationalPhoneNumber && (
                          <div className="rounded-xl bg-neutral-50 p-3.5">
                            <p className="text-[11px] font-medium text-neutral-500">Telepon</p>
                            <a
                              href={`tel:${selectedPlace.nationalPhoneNumber.replace(/[^+\d]/g, '')}`}
                              className="mt-1 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-800 hover:underline"
                            >
                              <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              {selectedPlace.nationalPhoneNumber}
                            </a>
                          </div>
                        )}

                        {websiteSafe && (
                          <div className="rounded-xl bg-neutral-50 p-3.5">
                            <p className="text-[11px] font-medium text-neutral-500">Situs Resmi</p>
                            <a
                              href={websiteSafe}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-800 hover:underline truncate max-w-full"
                            >
                              <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                {websiteSafe.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}
                              </span>
                            </a>
                          </div>
                        )}

                        {selectedPlace.facilityHighlights && selectedPlace.facilityHighlights.length > 0 && (
                          <div className="rounded-xl bg-neutral-50 p-3.5 sm:col-span-2 lg:col-span-1">
                            <p className="text-[11px] font-medium text-neutral-500">Fasilitas &amp; Akses</p>
                            <p className="mt-1 text-xs sm:text-sm font-medium text-neutral-800 leading-snug">
                              {selectedPlace.facilityHighlights.join(' · ')}
                            </p>
                          </div>
                        )}
                      </div>

                      {selectedPlace.weekdayDescriptions && selectedPlace.weekdayDescriptions.length > 0 && (
                        <details className="rounded-xl border border-neutral-200 px-4 py-3">
                          <summary className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-neutral-800">
                            <Clock className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                            Jam Operasional Lokasi
                          </summary>
                          <ul className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 border-t border-neutral-100 pt-2.5 text-xs text-neutral-600">
                            {selectedPlace.weekdayDescriptions.map((line) => (
                              <li key={line}>{line}</li>
                            ))}
                          </ul>
                        </details>
                      )}

                      {/* Community Reviews Section */}
                      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 border-t border-neutral-200 pt-5">
                        <div>
                          <h4 className="font-display text-sm font-bold text-neutral-950">
                            Ulasan Pengunjung
                            {loadingReviews && (
                              <span className="ml-2 text-xs font-normal text-neutral-500">Memuat…</span>
                            )}
                          </h4>

                          <div className="mt-3 space-y-3 max-h-[340px] overflow-y-auto pr-1">
                            {communityReviews.map((rev) => (
                              <div
                                key={rev.id}
                                className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5"
                              >
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-semibold text-neutral-900 flex items-center gap-1.5">
                                    <UserCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                                    {rev.authorName}
                                  </span>
                                  <span className="font-mono font-semibold text-amber-600 tabular-nums">
                                    ★ {rev.rating}/5
                                  </span>
                                </div>
                                <p className="mt-1.5 text-xs text-neutral-700 leading-relaxed">{rev.comment}</p>
                                <p className="mt-1.5 text-[11px] text-neutral-500">
                                  {formatIndonesianDate(rev.createdAt)} · Ulasan Warga
                                </p>
                              </div>
                            ))}

                            {!loadingReviews && communityReviews.length === 0 && (
                              <p className="text-xs text-neutral-500 py-3">
                                Belum ada ulasan tertulis. Jadilah yang pertama membagikan pengalaman di lokasi ini.
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Add Community Review Form */}
                        <form
                          onSubmit={(e) => void handleSubmitReview(e)}
                          className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-3"
                        >
                          <h4 className="font-display text-sm font-bold text-neutral-950">
                            Tulis Ulasan Pengalaman
                          </h4>
                          <div>
                            <label className="block text-xs font-medium text-neutral-700" htmlFor="rev-author">
                              Nama Pengunjung
                            </label>
                            <input
                              id="rev-author"
                              type="text"
                              value={reviewAuthor}
                              onChange={(e) => setReviewAuthor(e.target.value)}
                              placeholder="Contoh: Raka Pratama"
                              className="mt-1 min-h-[40px] w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-emerald-700 focus:outline-none"
                            />
                          </div>
                          <div>
                            <span className="block text-xs font-medium text-neutral-700">Penilaian</span>
                            <div className="mt-1 flex items-center gap-1.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => setReviewRating(star)}
                                  className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums cursor-pointer ${
                                    reviewRating >= star
                                      ? 'border-amber-400 bg-amber-50 text-amber-800'
                                      : 'border-neutral-300 bg-white text-neutral-500'
                                  }`}
                                >
                                  ★ {star}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-neutral-700" htmlFor="rev-comment">
                              Ulasan Kondisi Lokasi &amp; Akses
                            </label>
                            <textarea
                              id="rev-comment"
                              rows={3}
                              value={reviewComment}
                              onChange={(e) => setReviewComment(e.target.value)}
                              placeholder="Bagikan kondisi jalan, kebersihan, atau fasilitas yang tersedia..."
                              className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-emerald-700 focus:outline-none"
                            />
                          </div>
                          {reviewFeedback && (
                            <p className="text-xs font-medium text-emerald-800">{reviewFeedback}</p>
                          )}
                          <button
                            type="submit"
                            disabled={submittingReview}
                            className="min-h-[42px] w-full rounded-xl bg-neutral-950 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                          >
                            {submittingReview ? 'Mengirim...' : 'Kirim Ulasan'}
                          </button>
                        </form>
                      </div>
                    </div>
                  </div>
                );
              })()
            )}
          </div>

          {/* Real-Time Navigation Control Panel (OSRM Open Routing) */}
          {(activeRoute || selectedPlace) && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-neutral-200 pb-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-800">
                    Navigasi Rute · Terhubung ke Google Maps
                  </p>
                  <h3 className="mt-0.5 font-display text-base font-bold text-neutral-950">
                    {selectedPlace?.name ?? activeRoute?.destinationName}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-1 rounded-xl bg-neutral-100 p-1">
                  {TRAVEL_MODES.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => {
                        setTravelMode(m.key);
                        if (selectedPlace) {
                          void handleComputeRoute(selectedPlace, m.key);
                        }
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        travelMode === m.key
                          ? 'bg-white text-neutral-900 shadow-xs'
                          : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                {selectedPlace && (
                  <button
                    type="button"
                    onClick={() => void handleComputeRoute(selectedPlace)}
                    disabled={computingRoute}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-emerald-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-950 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                    {computingRoute ? 'Menghitung Rute...' : 'Mulai Navigasi Rute'}
                  </button>
                )}

                {(selectedPlace || activeRoute) && (
                  <a
                    href={buildGoogleMapsDirectionsUrl(
                      activeRoute?.destination ?? selectedPlace!.location,
                      activeRoute?.origin ?? currentCenter,
                      activeRoute?.travelMode ?? travelMode
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 whitespace-nowrap shrink-0"
                  >
                    Navigasi di Google Maps
                    <ExternalLink className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  </a>
                )}

                {activeRoute && activeRoute.path.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (navSimRunning) {
                        setNavSimRunning(false);
                      } else {
                        if (!mapsApiAvailable) setMapViewMode('multi-pin');
                        if (navSimIndex >= activeRoute.path.length - 1) setNavSimIndex(0);
                        setNavSimRunning(true);
                      }
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {navSimRunning ? (
                      <>
                        <Square className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                        Hentikan Simulasi
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        Simulasi Navigasi Rute
                      </>
                    )}
                  </button>
                )}
              </div>

              {routeError && <p className="mt-3 text-xs text-red-700">{routeError}</p>}

              {activeRoute && liveNavProgress && (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                    <div>
                      <p className="text-xs text-neutral-500">Total Jarak</p>
                      <p className="mt-0.5 text-lg font-bold text-neutral-900 tabular-nums">
                        {formatDistance(activeRoute.distanceMeters)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-neutral-500">Sisa Jarak</p>
                      <p className="mt-0.5 text-lg font-bold text-emerald-800 tabular-nums">
                        {formatDistance(liveNavProgress.remainingMeters)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-neutral-500">Estimasi Waktu</p>
                      <p className="mt-0.5 text-lg font-bold text-neutral-900 tabular-nums">
                        {formatDuration(liveNavProgress.remainingSeconds)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-neutral-500">Progres Perjalanan</p>
                      <p className="mt-0.5 text-lg font-bold text-neutral-900 tabular-nums">
                        {liveNavProgress.percent}%
                      </p>
                    </div>
                  </div>

                  {liveNavProgress.currentStep && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex items-center gap-3">
                      <Compass className="h-5 w-5 text-emerald-800 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-[11px] font-semibold text-emerald-900">
                          Instruksi Berikutnya (Langkah {liveNavProgress.currentStep.index})
                        </p>
                        <p className="text-sm font-bold text-neutral-900">
                          {liveNavProgress.currentStep.instruction}
                        </p>
                      </div>
                    </div>
                  )}

                  {activeRoute.steps.length > 0 && (
                    <details className="rounded-xl border border-neutral-200 px-4 py-2.5">
                      <summary className="cursor-pointer text-xs font-semibold text-neutral-800">
                        Lihat Semua Langkah Rute ({activeRoute.steps.length} langkah)
                      </summary>
                      <ol className="mt-3 space-y-2 border-t border-neutral-200 pt-3">
                        {activeRoute.steps.map((st) => (
                          <li key={st.index} className="flex items-start justify-between gap-4 text-xs">
                            <span className="text-neutral-700">
                              <strong className="tabular-nums mr-1.5">{st.index}.</strong>
                              {st.instruction}
                            </span>
                            <span className="shrink-0 font-mono text-neutral-500 tabular-nums">
                              {formatDistance(st.distanceMeters)}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
