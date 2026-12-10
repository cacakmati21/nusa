import React, {useEffect, useRef} from 'react';
import L from 'leaflet';
import type {CachedPlace, LatLngPoint} from '../types';

export interface LeafletMapViewProps {
  center: LatLngPoint;
  zoom?: number;
  places?: CachedPlace[];
  selectedPlace?: CachedPlace | null;
  mode?: 'wisata' | 'olahraga';
  userPosition?: LatLngPoint | null;
  routePath?: LatLngPoint[] | null;
  pickerMarker?: LatLngPoint | null;
  pickerColor?: string;
  compact?: boolean;
  onSelectPlace?: (place: CachedPlace) => void;
  onRoutePlace?: (place: CachedPlace) => void;
  onMapClick?: (point: LatLngPoint) => void;
}

function createPinIcon(color: string, isSelected: boolean): L.DivIcon {
  const size = isSelected ? 36 : 28;
  const height = isSelected ? 44 : 36;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', '0 0 28 36');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute(
    'd',
    'M14 0C6.268 0 0 6.268 0 14c0 9.6 14 22 14 22s14-12.4 14-22C28 6.268 21.732 0 14 0z'
  );
  path.setAttribute('fill', color);
  path.setAttribute('stroke', '#ffffff');
  path.setAttribute('stroke-width', '2.5');
  svg.appendChild(path);

  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circle.setAttribute('cx', '14');
  circle.setAttribute('cy', '13.5');
  circle.setAttribute('r', '5');
  circle.setAttribute('fill', '#ffffff');
  svg.appendChild(circle);

  const wrapper = document.createElement('div');
  wrapper.className = 'flex items-center justify-center drop-shadow-md';
  wrapper.appendChild(svg);

  return L.divIcon({
    html: wrapper,
    className: '',
    iconSize: [size, height],
    iconAnchor: [size / 2, height],
    popupAnchor: [0, -height + 4],
  });
}

function createUserDotIcon(): L.DivIcon {
  const outer = document.createElement('div');
  outer.className =
    'flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-amber-500 shadow-md';
  const inner = document.createElement('div');
  inner.className = 'h-2 w-2 rounded-full bg-white';
  outer.appendChild(inner);

  return L.divIcon({
    html: outer,
    className: '',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

function buildPopupElement(place: CachedPlace, onRoute?: (place: CachedPlace) => void): HTMLElement {
  const container = document.createElement('div');
  container.className = 'min-w-[180px] max-w-[240px] p-0.5 text-slate-900 font-sans';

  const titleEl = document.createElement('p');
  titleEl.className = 'text-sm font-bold leading-snug text-slate-900';
  titleEl.textContent = place.name;
  container.appendChild(titleEl);

  const addrEl = document.createElement('p');
  addrEl.className = 'mt-1 text-xs text-slate-600 leading-relaxed';
  addrEl.textContent = place.address;
  container.appendChild(addrEl);

  if (onRoute) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      'mt-2 inline-flex items-center gap-1 rounded-md bg-emerald-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-900 cursor-pointer';
    btn.textContent = 'Arahkan ke Sini';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onRoute(place);
    });
    container.appendChild(btn);
  }

  return container;
}

export const LeafletMapView: React.FC<LeafletMapViewProps> = ({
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
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const pickerLayerRef = useRef<L.LayerGroup | null>(null);

  const onSelectPlaceRef = useRef(onSelectPlace);
  const onRoutePlaceRef = useRef(onRoutePlace);
  const onMapClickRef = useRef(onMapClick);
  onSelectPlaceRef.current = onSelectPlace;
  onRoutePlaceRef.current = onRoutePlace;
  onMapClickRef.current = onMapClick;

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    pickerLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      onMapClickRef.current?.({lat: ev.latlng.lat, lng: ev.latlng.lng});
    });

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({animate: false});
    });
    resizeObserver.observe(el);

    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize({animate: false});
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
      userLayerRef.current = null;
      pickerLayerRef.current = null;
    };
  }, []);

  // Sync map view center & zoom when props change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView([center.lat, center.lng], zoom, {animate: true});
  }, [center.lat, center.lng, zoom]);

  // Render place markers
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const place of places) {
      const isSelected = selectedPlace?.id === place.id;
      const color = isSelected ? '#0F766E' : mode === 'olahraga' ? '#2563EB' : '#059669';
      const marker = L.marker([place.location.lat, place.location.lng], {
        icon: createPinIcon(color, isSelected),
        title: place.name,
        zIndexOffset: isSelected ? 600 : 100,
      });

      const popupContent = buildPopupElement(place, onRoutePlaceRef.current);
      marker.bindPopup(popupContent, {maxWidth: 260});
      marker.on('click', () => {
        onSelectPlaceRef.current?.(place);
      });
      marker.addTo(layer);

      if (isSelected) {
        marker.openPopup();
      }
    }
  }, [places, selectedPlace, mode]);

  // Render user GPS / simulation marker
  useEffect(() => {
    const layer = userLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!userPosition) return;

    L.marker([userPosition.lat, userPosition.lng], {
      icon: createUserDotIcon(),
      title: 'Posisi Anda Saat Ini',
      zIndexOffset: 800,
    }).addTo(layer);
  }, [userPosition]);

  // Render picker marker (for Admin modal)
  useEffect(() => {
    const layer = pickerLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!pickerMarker) return;

    L.marker([pickerMarker.lat, pickerMarker.lng], {
      icon: createPinIcon(pickerColor, true),
      title: 'Titik Lokasi Terpilih',
    }).addTo(layer);
  }, [pickerMarker, pickerColor]);

  // Render route polyline and fit bounds
  useEffect(() => {
    const layer = routeLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();
    if (!routePath || routePath.length < 2) return;

    const latLngs: L.LatLngExpression[] = routePath.map((pt) => [pt.lat, pt.lng]);
    const polyline = L.polyline(latLngs, {
      color: '#0F766E',
      weight: 6,
      opacity: 0.9,
      lineJoin: 'round',
    }).addTo(layer);

    const bounds = polyline.getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, {padding: [48, 48]});
    }
  }, [routePath]);

  return (
    <div
      ref={containerRef}
      className={compact ? 'leaflet-map-picker' : 'leaflet-map-shell'}
      aria-label="Peta interaktif OpenStreetMap"
    />
  );
};
