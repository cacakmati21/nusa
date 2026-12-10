import React, {useMemo} from 'react';
import type {CachedPlace, LatLngPoint, TravelModeKey} from '../types';

export interface GoogleMapViewProps {
  center: LatLngPoint;
  zoom?: number;
  selectedPlace?: CachedPlace | null;
  routeOrigin?: LatLngPoint | null;
  routeDestination?: LatLngPoint | null;
  travelMode?: TravelModeKey;
  showDirectionsInEmbed?: boolean;
  compact?: boolean;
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
  googleMapsUri?: string
): string {
  if (
    googleMapsUri &&
    /^https:\/\/(?:www\.)?(?:google\.com|maps\.google\.com|maps\.app\.goo\.gl)\//i.test(
      googleMapsUri
    )
  ) {
    return googleMapsUri;
  }
  const lat = Number(point.lat).toFixed(6);
  const lng = Number(point.lng).toFixed(6);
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
    params.set(
      'origin',
      `${Number(origin.lat).toFixed(6)},${Number(origin.lng).toFixed(6)}`
    );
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
