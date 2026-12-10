export interface AdminSession {
  authenticated: boolean;
  adminLabel: string;
}

export interface AdminStatus {
  configured: boolean;
  envManaged: boolean;
}

// Keep admin session token strictly in JS/React memory (never localStorage or sessionStorage)
let memoryToken: string | null = null;
let currentSession: AdminSession = {authenticated: false, adminLabel: ''};
const listeners = new Set<(session: AdminSession) => void>();

function notifyListeners(): void {
  for (const cb of listeners) {
    cb(currentSession);
  }
}

export function subscribeAdminSession(cb: (session: AdminSession) => void): () => void {
  listeners.add(cb);
  cb(currentSession);
  return () => {
    listeners.delete(cb);
  };
}

export function getAdminSessionSnapshot(): AdminSession {
  return currentSession;
}

export async function fetchAdminStatus(): Promise<AdminStatus> {
  const res = await fetch('/api/admin/status', {cache: 'no-store'});
  if (!res.ok) {
    throw new Error('Gagal memeriksa status autentikasi admin.');
  }
  return (await res.json()) as AdminStatus;
}

export async function claimAdminPasscode(
  passcode: string,
  adminLabel = 'Admin JelajahNusa'
): Promise<AdminSession> {
  const res = await fetch('/api/admin/claim', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({passcode, adminLabel}),
  });
  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    adminLabel?: string;
    error?: string;
  };
  if (!res.ok || !data.token) {
    throw new Error(data.error ?? 'Gagal membuat kata sandi admin.');
  }
  memoryToken = data.token;
  currentSession = {
    authenticated: true,
    adminLabel: data.adminLabel ?? adminLabel,
  };
  notifyListeners();
  return currentSession;
}

export async function loginAdminPasscode(passcode: string): Promise<AdminSession> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({passcode}),
  });
  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    adminLabel?: string;
    error?: string;
  };
  if (!res.ok || !data.token) {
    throw new Error(data.error ?? 'Kata sandi admin tidak sesuai.');
  }
  memoryToken = data.token;
  currentSession = {
    authenticated: true,
    adminLabel: data.adminLabel ?? 'Admin JelajahNusa',
  };
  notifyListeners();
  return currentSession;
}

export function logoutAdmin(): void {
  memoryToken = null;
  currentSession = {authenticated: false, adminLabel: ''};
  notifyListeners();
}

export async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  if (!memoryToken) {
    throw new Error('Sesi admin tidak ditemukan. Silakan masuk kembali.');
  }
  return {
    Authorization: `Bearer ${memoryToken}`,
  };
}
