import type {LatLngPoint} from '../types';

const EARTH_RADIUS_M = 6371000;

export function haversineDistanceMeters(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function calculateBearingDegrees(from: LatLngPoint, to: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function bearingToIndonesianDirection(deg: number): string {
  const directions = [
    'Utara',
    'Timur Laut',
    'Timur',
    'Tenggara',
    'Selatan',
    'Barat Daya',
    'Barat',
    'Barat Laut',
  ];
  const idx = Math.round(deg / 45) % 8;
  return directions[idx] ?? 'Utara';
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '1 mnt';
  const totalMins = Math.max(1, Math.round(seconds / 60));
  if (totalMins < 60) {
    return `${totalMins} mnt`;
  }
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hours} jam ${mins} mnt` : `${hours} jam`;
}

export function formatIndonesianDate(isoDate: string): string {
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return isoDate;
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
  } catch {
    return isoDate;
  }
}

export function isQuotaError(err: unknown): boolean {
  if (!err) return false;
  const text = err instanceof Error ? err.message : String(err);
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('OverQuotaMapError') ||
    text.includes('QuotaExceededError') ||
    text.includes('429')
  );
}

export function describeMapsErrorCode(code?: string | null): string | null {
  if (!code) return null;
  switch (code) {
    case 'NoApiKeys':
    case 'MISSING_KEY':
      return 'Kunci API Google Maps belum terkonfigurasi di lingkungan aplikasi.';
    case 'RefererNotAllowedMapError':
      return 'Domain aplikasi ini belum diizinkan pada pengaturan pembatasan HTTP referrer kunci API Google Maps.';
    case 'ApiNotActivatedMapError':
      return 'Maps JavaScript API atau Places API (New) belum diaktifkan pada proyek Google Cloud.';
    case 'InvalidKeyMapError':
    case 'ExpiredKeyMapError':
    case 'ProjectDeniedMapError':
      return 'Kunci API Google Maps tidak valid atau telah kedaluwarsa.';
    case 'BillingNotEnabledMapError':
      return 'Penagihan Google Cloud untuk Google Maps Platform belum aktif.';
    case 'OverQuotaMapError':
    case 'QuotaExceededError':
      return 'Kuota harian Google Maps Platform tercapai.';
    case 'AUTH_FAILURE':
      return 'Autentikasi Google Maps ditolak (periksa kunci API, pembatasan domain, atau kuota).';
    case 'LOAD_FAILED':
      return 'Skrip Google Maps gagal dimuat dari jaringan. Periksa koneksi internet atau pemblokir iklan.';
    default:
      return null;
  }
}

export function describePlacesError(err: unknown, mapErrorCode?: string | null): string {
  const fromCode = describeMapsErrorCode(mapErrorCode);
  if (fromCode) {
    return `${fromCode} Anda tetap dapat melihat lokasi yang dikelola oleh admin.`;
  }
  const text = err instanceof Error ? err.message : String(err ?? '');
  if (isQuotaError(err)) {
    return 'Kuota permintaan Google Maps/Places tercapai untuk sementara.';
  }
  if (/PERMISSION_DENIED|REQUEST_DENIED|RefererNotAllowed|API_KEY|not authorized|403/i.test(text)) {
    return 'Akses Google Places API ditolak (periksa aktivasi Places API (New) atau izin domain kunci API).';
  }
  if (/ApiNotActivated|LEGACY/i.test(text)) {
    return 'Layanan Places API (New) belum aktif pada kunci Google Maps proyek ini.';
  }
  if (/network|Failed to fetch|ERR_NAME_NOT_RESOLVED|load/i.test(text)) {
    return 'Koneksi ke layanan Google Maps terganggu. Periksa koneksi internet Anda lalu coba lagi.';
  }
  return 'Tidak dapat memuat daftar lokasi dari Google Maps saat ini. Silakan muat ulang atau periksa koneksi Anda.';
}
