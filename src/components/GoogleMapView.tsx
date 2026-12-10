import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type {CachedPlace, LatLngPoint, TravelModeKey} from '../types';

export interface GoogleMapViewProps {
  center: LatLngPoint;
  zoom?: number;
  places?: CachedPlace[];
  selectedPlace?: CachedPlace | null;
  mode?: 'wisata' | 'olahraga';
  userPosition?: LatLngPoint | null;
  routeOrigin?: LatLngPoint | null;
  routeDestination?: LatLngPoint | null;
  routePath?: LatLngPoint[] | null;
  travelMode?: TravelModeKey;
  showDirectionsInEmbed?: boolean;
  pickerMarker?: LatLngPoint | null;
  pickerColor?: string;
  compact?: boolean;
  onSelectPlace?: (place: CachedPlace) => void;
  onRoutePlace?: (place: CachedPlace) => void;
  onMapClick?: (point: LatLngPoint) => void;
}

function toGoogleDirFlag(mode?: TravelModeKey): string {
  switch (mode) {
    case 'WALKING':
      return 'w';
    case 'BICYCLING':
      return 'b';
    case 'TRANSIT':
      return 'r';
    default:
      return 'd';
  }
}

function toGoogleTravelModeParam(mode?: TravelModeKey): string {
  switch (mode) {
    case 'WALKING':
      return 'walking';
    case 'BICYCLING':
      return 'bicycling';
    case 'TRANSIT':
      return 'transit';
    case 'TWO_WHEELER':
      return 'two-wheeler';
    default:
      return 'driving';
  }
}

export function buildGoogleMapsSearchUrl(
  point: LatLngPoint,
  _label?: string,
  googleMapsUri?: string,
  googlePlaceId?: string
): string {
  if (googleMapsUri && /^https:\/\/(?:www\.)?(?:google\.com|maps\.google\.com|maps\.app\.goo\.gl)\//i.test(googleMapsUri)) {
    return googleMapsUri;
  }
  const lat = Number(point.lat).toFixed(6);
  const lng = Number(point.lng).toFixed(6);
  if (googlePlaceId && /^[A-Za-z0-9_-]{10,140}$/.test(googlePlaceId)) {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}&query_place_id=${encodeURIComponent(googlePlaceId)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function buildGoogleMapsDirectionsUrl(
  destination: LatLngPoint,
  origin?: LatLngPoint | null,
  travelMode?: TravelModeKey
): string {
  const dLat = Number(destination.lat).toFixed(6);
  const dLng = Number(destination.lng).toFixed(6);
  const params = new URLSearchParams({
    api: '1',
    destination: `${dLat},${dLng}`,
    travelmode: toGoogleTravelModeParam(travelMode),
  });
  if (origin) {
    params.set('origin', `${Number(origin.lat).toFixed(6)},${Number(origin.lng).toFixed(6)}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function buildGoogleMapsEmbedUrl(options: {
  center: LatLngPoint;
  zoom?: number;
  selectedPlace?: CachedPlace | null;
  routeOrigin?: LatLngPoint | null;
  routeDestination?: LatLngPoint | null;
  travelMode?: TravelModeKey;
  showDirections?: boolean;
}): string {
  if (options.showDirections && options.routeOrigin && options.routeDestination) {
    const saddr = `${Number(options.routeOrigin.lat).toFixed(6)},${Number(options.routeOrigin.lng).toFixed(6)}`;
    const daddr = `${Number(options.routeDestination.lat).toFixed(6)},${Number(options.routeDestination.lng).toFixed(6)}`;
    const dirflg = toGoogleDirFlag(options.travelMode);
    return `https://www.google.com/maps?saddr=${encodeURIComponent(saddr)}&daddr=${encodeURIComponent(daddr)}&dirflg=${dirflg}&output=embed&hl=id`;
  }

  const targetPoint = options.selectedPlace?.location ?? options.center;
  const targetZoom = options.selectedPlace ? 16 : (options.zoom ?? 14);
  const coordQuery = `${Number(targetPoint.lat).toFixed(6)},${Number(targetPoint.lng).toFixed(6)}`;
  return `https://www.google.com/maps?q=${encodeURIComponent(coordQuery)}&z=${Math.max(5, Math.min(20, Math.round(targetZoom)))}&output=embed&hl=id`;
}

export const GoogleMapEmbedView: React.FC<GoogleMapViewProps> = ({
  center,
  zoom = 14,
  selectedPlace = null,
  routeOrigin = null,
  routeDestination = null,
  travelMode = 'DRIVING',
  showDirectionsInEmbed = false,
  compact = false,
}) => {
  const embedSrc = useMemo(
    () =>
      buildGoogleMapsEmbedUrl({
        center,
        zoom,
        selectedPlace,
        routeOrigin,
        routeDestination,
        travelMode,
        showDirections: showDirectionsInEmbed,
      }),
    [center, zoom, selectedPlace, routeOrigin, routeDestination, travelMode, showDirectionsInEmbed]
  );

  const frameTitle = selectedPlace
    ? `Google Maps - ${selectedPlace.name}`
    : 'Peta Google Maps Kabupaten Hulu Sungai Utara';

  return (
    <div
      className={
        compact
          ? 'relative h-full min-h-[176px] w-full bg-stone-100'
          : 'relative h-full min-h-[360px] md:min-h-[440px] w-full bg-stone-100'
      }
    >
      <iframe
        key={embedSrc}
        title={frameTitle}
        src={embedSrc}
        loading="lazy"
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
        className="h-full w-full border-0"
      />
    </div>
  );
};

interface PlaceMarkerItemProps {
  place: CachedPlace;
  isSelected: boolean;
  mode: 'wisata' | 'olahraga';
  onSelectPlace?: (place: CachedPlace) => void;
  onRoutePlace?: (place: CachedPlace) => void;
}

const PlaceMarkerItem: React.FC<PlaceMarkerItemProps> = ({
  place,
  isSelected,
  mode,
  onSelectPlace,
  onRoutePlace,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState<boolean>(isSelected);
  const [imgError, setImgError] = useState<boolean>(false);

  useEffect(() => {
    setInfoOpen(isSelected);
  }, [isSelected]);

  useEffect(() => {
    setImgError(false);
  }, [place.photoUrl]);

  const background = isSelected ? '#0F766E' : mode === 'olahraga' ? '#2563EB' : '#059669';
  const borderColor = isSelected ? '#134E4A' : mode === 'olahraga' ? '#1E40AF' : '#065F46';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.name}
        zIndex={isSelected ? 600 : 100}
        onClick={() => {
          setInfoOpen(true);
          onSelectPlace?.(place);
        }}
      >
        <Pin
          background={background}
          borderColor={borderColor}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1}
        />
      </AdvancedMarker>

      {isSelected && infoOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={290}
          onCloseClick={() => setInfoOpen(false)}
        >
          <div className="min-w-[210px] max-w-[260px] p-0.5 text-slate-900 font-sans">
            {place.photoUrl && !imgError && (
              <div className="mb-2 aspect-[16/9] w-full overflow-hidden rounded-lg bg-slate-100">
                <img
                  src={place.photoUrl}
                  alt={place.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <p className="text-sm font-bold leading-snug text-slate-900">{place.name}</p>
            {typeof place.rating === 'number' && (
              <p className="mt-0.5 text-[11px] font-semibold text-amber-700">
                ★ {place.rating.toFixed(1)}
                {typeof place.userRatingCount === 'number'
                  ? ` (${place.userRatingCount.toLocaleString('id-ID')} ulasan Google)`
                  : ''}
              </p>
            )}
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">{place.address}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {onRoutePlace && (
                <button
                  type="button"
                  onClick={() => onRoutePlace(place)}
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-900 cursor-pointer"
                >
                  Arahkan ke Sini
                </button>
              )}
              <a
                href={buildGoogleMapsSearchUrl(
                  place.location,
                  place.name,
                  place.googleMapsUri,
                  place.googlePlaceId
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Google Maps
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const GoogleMapCameraAndPolylineSync: React.FC<{
  center: LatLngPoint;
  zoom: number;
  routePath?: LatLngPoint[] | null;
}> = ({center, zoom, routePath}) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const coreLib = useMapsLibrary('core');
  const polylineRef = useRef<{setMap: (target: null) => void} | null>(null);

  useEffect(() => {
    if (!map) return;
    map.panTo({lat: center.lat, lng: center.lng});
    map.setZoom(zoom);
  }, [map, center.lat, center.lng, zoom]);

  useEffect(() => {
    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }
    if (!map || !mapsLib || !routePath || routePath.length < 2) return;

    const line = new mapsLib.Polyline({
      path: routePath.map((pt) => ({lat: pt.lat, lng: pt.lng})),
      geodesic: true,
      strokeColor: '#0F766E',
      strokeOpacity: 0.92,
      strokeWeight: 5,
      map,
    });
    polylineRef.current = line;

    if (coreLib) {
      const bounds = new coreLib.LatLngBounds();
      for (const pt of routePath) {
        bounds.extend({lat: pt.lat, lng: pt.lng});
      }
      map.fitBounds(bounds, 48);
    }

    return () => {
      line.setMap(null);
      if (polylineRef.current === line) {
        polylineRef.current = null;
      }
    };
  }, [map, mapsLib, coreLib, routePath]);

  return null;
};

export const GoogleMapSdkView: React.FC<GoogleMapViewProps> = (props) => {
  const {
    center,
    zoom = 13,
    places = [],
    selectedPlace = null,
    mode = 'wisata',
    userPosition = null,
    routePath = null,
    pickerMarker = null,
    pickerColor = '#059669',
    compact = false,
    onSelectPlace,
    onRoutePlace,
    onMapClick,
  } = props;

  const loadingStatus = useApiLoadingStatus();
  const [authFailed, setAuthFailed] = useState<boolean>(false);

  useEffect(() => {
    const prevAuthFailure = (window as unknown as {gm_authFailure?: () => void}).gm_authFailure;
    (window as unknown as {gm_authFailure?: () => void}).gm_authFailure = () => {
      setAuthFailed(true);
      prevAuthFailure?.();
    };
    return () => {
      (window as unknown as {gm_authFailure?: () => void}).gm_authFailure = prevAuthFailure;
    };
  }, []);

  if (
    authFailed ||
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return <GoogleMapEmbedView {...props} />;
  }

  return (
    <div
      className={
        compact
          ? 'relative h-full min-h-[176px] w-full'
          : 'relative h-full min-h-[360px] md:min-h-[440px] w-full'
      }
    >
      <GoogleMap
        defaultCenter={center}
        defaultZoom={zoom}
        mapId="DEMO_MAP_ID"
        gestureHandling="greedy"
        streetViewControl={!compact}
        mapTypeControl={!compact}
        fullscreenControl={!compact}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        className="h-full w-full"
        onClick={(ev) => {
          if (ev.detail.latLng && onMapClick) {
            onMapClick({lat: ev.detail.latLng.lat, lng: ev.detail.latLng.lng});
          }
        }}
      >
        <GoogleMapCameraAndPolylineSync
          center={center}
          zoom={zoom}
          routePath={routePath}
        />

        {places.map((place) => (
          <PlaceMarkerItem
            key={place.id}
            place={place}
            isSelected={selectedPlace?.id === place.id}
            mode={mode}
            onSelectPlace={onSelectPlace}
            onRoutePlace={onRoutePlace}
          />
        ))}

        {userPosition && (
          <AdvancedMarker position={userPosition} title="Posisi Anda Saat Ini" zIndex={800}>
            <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-amber-500 shadow-md">
              <div className="h-2 w-2 rounded-full bg-white" />
            </div>
          </AdvancedMarker>
        )}

        {pickerMarker && (
          <AdvancedMarker position={pickerMarker} title="Titik Lokasi Terpilih" zIndex={700}>
            <Pin background={pickerColor} borderColor="#111827" glyphColor="#FFFFFF" />
          </AdvancedMarker>
        )}
      </GoogleMap>
    </div>
  );
};
