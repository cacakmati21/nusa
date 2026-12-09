import {FirebaseError, getApp, getApps, initializeApp} from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {doc, getDoc, getDocFromServer, getFirestore} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({prompt: 'select_account'});

export const PRIMARY_ADMIN_EMAIL = 'cacakmati21@gmail.com';
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

export async function signInWithGoogleAdmin(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signInWithGoogleRedirectAdmin(): Promise<void> {
  await signInWithRedirect(auth, googleProvider);
}

export async function consumeGoogleRedirectResult(): Promise<User | null> {
  const result = await getRedirectResult(auth);
  return result?.user ?? null;
}

export interface FormattedAuthError {
  code: string;
  message: string | null;
  suggestRedirect: boolean;
  unauthorizedDomain: boolean;
}

export function formatFirebaseAuthError(err: unknown): FormattedAuthError {
  const code =
    err instanceof FirebaseError
      ? err.code
      : typeof (err as {code?: unknown})?.code === 'string'
        ? String((err as {code: string}).code)
        : '';
  const rawMsg = err instanceof Error ? err.message : String(err ?? '');

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    rawMsg.includes('popup-closed-by-user') ||
    rawMsg.includes('cancelled-popup-request')
  ) {
    return {
      code: code || 'auth/popup-closed-by-user',
      message: null,
      suggestRedirect: false,
      unauthorizedDomain: false,
    };
  }

  if (code === 'auth/popup-blocked' || rawMsg.includes('popup-blocked')) {
    return {
      code: 'auth/popup-blocked',
      message:
        'Pop-up login diblokir oleh browser. Silakan izinkan pop-up untuk situs ini atau gunakan tombol "Masuk Tanpa Pop-up" di bawah.',
      suggestRedirect: true,
      unauthorizedDomain: false,
    };
  }

  if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    return {
      code: 'auth/unauthorized-domain',
      message: `Domain "${host}" belum terdaftar di Authorized Domains Firebase Authentication (proyek ${firebaseConfig.projectId}). Tambahkan domain tersebut di Firebase Console > Authentication > Settings > Authorized domains.`,
      suggestRedirect: false,
      unauthorizedDomain: true,
    };
  }

  if (code === 'auth/operation-not-allowed' || rawMsg.includes('operation-not-allowed')) {
    return {
      code: 'auth/operation-not-allowed',
      message:
        'Login Google belum diaktifkan di Firebase Console > Authentication > Sign-in method.',
      suggestRedirect: false,
      unauthorizedDomain: false,
    };
  }

  if (code === 'auth/network-request-failed' || rawMsg.includes('network-request-failed')) {
    return {
      code: 'auth/network-request-failed',
      message: 'Gagal menghubungi server autentikasi Google. Periksa koneksi internet Anda.',
      suggestRedirect: false,
      unauthorizedDomain: false,
    };
  }

  return {
    code: code || 'auth/unknown',
    message: `Gagal masuk dengan akun Google (${code || 'kesalahan tak dikenal'}). Pastikan pop-up browser diizinkan atau gunakan masuk tanpa pop-up.`,
    suggestRedirect: true,
    unauthorizedDomain: false,
  };
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Sesi admin tidak ditemukan. Silakan masuk kembali.');
  }
  const token = await currentUser.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}
