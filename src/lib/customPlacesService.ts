import type {CachedPlace, CustomPlaceInput} from '../types';

export function sanitizeCustomPlaceId(rawId: string): string {
  const cleaned = rawId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `adm-${Date.now()}`;
}

export async function fetchCustomPlaces(category?: 'wisata' | 'olahraga'): Promise<CachedPlace[]> {
  const qs = category ? `?category=${encodeURIComponent(category)}` : '';
  const res = await fetch(`/api/places${qs}`, {cache: 'no-store'});
  if (!res.ok) {
    throw new Error('Gagal memuat daftar lokasi dari server.');
  }
  const data = (await res.json()) as {places?: CachedPlace[]};
  return data.places ?? [];
}

export async function createCustomPlace(input: CustomPlaceInput): Promise<CachedPlace> {
  const res = await fetch('/api/places', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => ({}))) as {place?: CachedPlace; error?: string};
  if (!res.ok || !data.place) {
    throw new Error(data.error ?? 'Gagal menambahkan lokasi baru.');
  }
  return data.place;
}

export async function upsertCustomPlace(
  rawPlaceId: string,
  input: CustomPlaceInput
): Promise<CachedPlace> {
  const safeId = sanitizeCustomPlaceId(rawPlaceId);
  const res = await fetch(`/api/places/${encodeURIComponent(safeId)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => ({}))) as {place?: CachedPlace; error?: string};
  if (!res.ok || !data.place) {
    throw new Error(data.error ?? 'Gagal memperbarui data lokasi.');
  }
  return data.place;
}

export async function deleteCustomPlace(placeId: string): Promise<void> {
  const safeId = sanitizeCustomPlaceId(placeId);
  const res = await fetch(`/api/places/${encodeURIComponent(safeId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as {error?: string};
    throw new Error(data.error ?? 'Gagal menghapus data lokasi.');
  }
}
