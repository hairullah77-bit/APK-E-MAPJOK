import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  User,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  firestoreDb,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import { UserAccount } from '../types/pjok';

export interface RegisterProfileInput {
  namaLengkap: string;
  nip: string;
  namaSekolah: string;
  kota: string;
}

interface AuthContextValue {
  authUser: User | null;
  userAccount: UserAccount | null;
  unregisteredUser: User | null;
  authLoading: boolean;
  authBusy: boolean;
  authError: string | null;
  clearAuthError: () => void;
  loginWithGoogle: () => Promise<'logged-in' | 'redirecting' | 'cancelled'>;
  registerAccount: (input: RegisterProfileInput) => Promise<boolean>;
  updateAccountProfile: (input: RegisterProfileInput) => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatFirestoreTimestamp(val: unknown): string | undefined {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return undefined;
}

function mapDocToUserAccount(data: Record<string, unknown>, uid: string): UserAccount {
  return {
    uid,
    email: String(data.email ?? ''),
    namaLengkap: String(data.namaLengkap ?? ''),
    nip: String(data.nip ?? ''),
    namaSekolah: String(data.namaSekolah ?? ''),
    kota: String(data.kota ?? ''),
    role: 'guru',
    registered: Boolean(data.registered),
    createdAt: formatFirestoreTimestamp(data.createdAt),
    updatedAt: formatFirestoreTimestamp(data.updatedAt),
  };
}

function buildSafeProfileFromGoogle(
  user: User,
  override?: Partial<RegisterProfileInput>
): RegisterProfileInput {
  const emailPrefix = (user.email ?? '').split('@')[0]?.replace(/[._-]+/g, ' ').trim() ?? '';
  const rawName = (override?.namaLengkap ?? user.displayName ?? emailPrefix ?? 'Guru PJOK').trim();
  const namaLengkap = (rawName.length >= 2 ? rawName : 'Guru PJOK').slice(0, 120);

  const rawSchool = (override?.namaSekolah ?? 'SD Negeri').trim();
  const namaSekolah = (rawSchool.length >= 2 ? rawSchool : 'SD Negeri').slice(0, 160);

  const nip = (override?.nip ?? '').trim().slice(0, 40);
  const kota = (override?.kota ?? '').trim().slice(0, 100);

  return { namaLengkap, nip, namaSekolah, kota };
}

function translateAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Jendela masuk Google ditutup sebelum proses selesai. Silakan coba lagi.';
    case 'auth/popup-blocked':
      return 'Popup login diblokir browser. Mengalihkan ke halaman masuk Google...';
    case 'auth/cancelled-popup-request':
      return 'Permintaan login dibatalkan.';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah. Periksa jaringan Anda lalu coba lagi.';
    case 'auth/unauthorized-domain':
      return `Domain (${host || 'ini'}) belum terdaftar di Firebase Authentication Authorized Domains. Buka melalui tautan resmi aplikasi atau Chrome Android.`;
    case 'auth/account-exists-with-different-credential':
      return 'Email ini sudah terhubung dengan metode masuk lain. Gunakan akun Google Anda.';
    default:
      return error instanceof Error ? error.message : 'Gagal memproses autentikasi akun.';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [unregisteredUser, setUnregisteredUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const inFlightEnsureRef = useRef<Map<string, Promise<UserAccount | null>>>(new Map());

  if (fatalError) {
    throw fatalError;
  }

  const fetchUserAccount = useCallback(async (user: User): Promise<UserAccount | null> => {
    const path = `users/${user.uid}`;
    try {
      const snap = await getDoc(doc(firestoreDb, 'users', user.uid));
      if (!snap.exists()) {
        return null;
      }
      const data = snap.data() as Record<string, unknown>;
      if (data.registered !== true) {
        return null;
      }
      return mapDocToUserAccount(data, user.uid);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
      return null;
    }
  }, []);

  /**
   * Ensures any verified Google/Gmail user has a valid `/users/{uid}` document in Firestore.
   * Deduplicated per UID to avoid concurrent `setDoc` races between `onAuthStateChanged` and `loginWithGoogle`.
   */
  const ensureUserAccount = useCallback(
    async (user: User, override?: Partial<RegisterProfileInput>): Promise<UserAccount | null> => {
      const existingPromise = inFlightEnsureRef.current.get(user.uid);
      if (existingPromise) {
        return existingPromise;
      }

      const task = (async (): Promise<UserAccount | null> => {
        const existing = await fetchUserAccount(user);
        if (existing) {
          return existing;
        }

        const verifiedEmail =
          user.email ?? user.providerData?.find((p) => p.email)?.email ?? '';
        if (!verifiedEmail || !user.emailVerified) {
          return null;
        }

        const profile = buildSafeProfileFromGoogle(user, override);
        const path = `users/${user.uid}`;

        try {
          await setDoc(doc(firestoreDb, 'users', user.uid), {
            uid: user.uid,
            email: verifiedEmail,
            namaLengkap: profile.namaLengkap,
            nip: profile.nip,
            namaSekolah: profile.namaSekolah,
            kota: profile.kota,
            role: 'guru',
            registered: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (writeErr) {
          // If a concurrent login already created it, check once more before failing
          const retrySnap = await getDoc(doc(firestoreDb, 'users', user.uid)).catch(() => null);
          if (retrySnap?.exists()) {
            return mapDocToUserAccount(retrySnap.data() as Record<string, unknown>, user.uid);
          }
          try {
            handleFirestoreError(writeErr, OperationType.CREATE, path);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
          return null;
        }

        const created = await fetchUserAccount(user);
        if (created) {
          return created;
        }

        return {
          uid: user.uid,
          email: verifiedEmail,
          namaLengkap: profile.namaLengkap,
          nip: profile.nip,
          namaSekolah: profile.namaSekolah,
          kota: profile.kota,
          role: 'guru',
          registered: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      })();

      inFlightEnsureRef.current.set(user.uid, task);
      try {
        return await task;
      } finally {
        inFlightEnsureRef.current.delete(user.uid);
      }
    },
    [fetchUserAccount]
  );

  useEffect(() => {
    let mounted = true;

    // Catch redirect login result (for mobile HP browsers where popup fallback to redirect occurred)
    void getRedirectResult(auth).catch((error) => {
      if (!mounted) return;
      const code = (error as { code?: string })?.code;
      if (code && code !== 'auth/no-auth-event') {
        setAuthError(translateAuthError(error));
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!mounted) return;
      setAuthUser(firebaseUser);

      if (!firebaseUser) {
        setUserAccount(null);
        setUnregisteredUser(null);
        setAuthLoading(false);
        return;
      }

      if (!firebaseUser.emailVerified || !firebaseUser.email) {
        setUserAccount(null);
        setUnregisteredUser(null);
        setAuthError('Email akun Google belum terverifikasi. Gunakan akun Gmail yang terverifikasi.');
        setAuthLoading(false);
        return;
      }

      try {
        const account = await ensureUserAccount(firebaseUser);
        if (!mounted) return;
        if (account) {
          setUserAccount(account);
          setUnregisteredUser(null);
          setAuthError(null);
        } else {
          setUserAccount(null);
          setUnregisteredUser(firebaseUser);
        }
      } finally {
        if (mounted) {
          setAuthLoading(false);
        }
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [ensureUserAccount]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const loginWithGoogle = useCallback(async (): Promise<
    'logged-in' | 'redirecting' | 'cancelled'
  > => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      if (!user.emailVerified || !user.email) {
        setAuthError('Akun Google harus memiliki email terverifikasi.');
        await signOut(auth);
        return 'cancelled';
      }

      const account = await ensureUserAccount(user);
      if (account) {
        setUserAccount(account);
        setUnregisteredUser(null);
        setAuthError(null);
        return 'logged-in';
      }

      setAuthError('Gagal menyiapkan profil akun Google Anda. Silakan coba lagi.');
      return 'cancelled';
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      // Fallback to redirect on mobile browsers / WebViews that block popups
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return 'redirecting';
        } catch (redirectError) {
          setAuthError(translateAuthError(redirectError));
          return 'cancelled';
        }
      }
      setAuthError(translateAuthError(error));
      return 'cancelled';
    } finally {
      setAuthBusy(false);
    }
  }, [ensureUserAccount]);

  const registerAccount = useCallback(
    async (input: RegisterProfileInput): Promise<boolean> => {
      const namaLengkap = input.namaLengkap.trim().slice(0, 120);
      const nip = input.nip.trim().slice(0, 40);
      const namaSekolah = input.namaSekolah.trim().slice(0, 160);
      const kota = input.kota.trim().slice(0, 100);

      if (namaLengkap.length < 2) {
        setAuthError('Nama lengkap guru minimal 2 karakter.');
        return false;
      }
      if (namaSekolah.length < 2) {
        setAuthError('Nama sekolah minimal 2 karakter.');
        return false;
      }

      setAuthBusy(true);
      setAuthError(null);

      try {
        let activeUser = auth.currentUser;
        if (!activeUser) {
          const cred = await signInWithPopup(auth, googleProvider);
          activeUser = cred.user;
        }

        if (!activeUser || !activeUser.email || !activeUser.emailVerified) {
          setAuthError('Silakan verifikasi menggunakan akun Google yang aktif terlebih dahulu.');
          return false;
        }

        const existing = await fetchUserAccount(activeUser);
        if (existing) {
          const path = `users/${activeUser.uid}`;
          try {
            await updateDoc(doc(firestoreDb, 'users', activeUser.uid), {
              namaLengkap,
              nip,
              namaSekolah,
              kota,
              updatedAt: serverTimestamp(),
            });
            setUserAccount({
              ...existing,
              namaLengkap,
              nip,
              namaSekolah,
              kota,
              updatedAt: new Date().toISOString(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
          }
          setUnregisteredUser(null);
          return true;
        }

        const created = await ensureUserAccount(activeUser, {
          namaLengkap,
          nip,
          namaSekolah,
          kota,
        });
        if (created) {
          setUserAccount(created);
          setUnregisteredUser(null);
          return true;
        }

        setAuthError('Gagal menyimpan profil akun. Silakan coba lagi.');
        return false;
      } catch (error) {
        const code = (error as { code?: string })?.code ?? '';
        if (
          code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment'
        ) {
          try {
            await signInWithRedirect(auth, googleProvider);
            return false;
          } catch (redirectErr) {
            setAuthError(translateAuthError(redirectErr));
            return false;
          }
        }
        setAuthError(translateAuthError(error));
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    [ensureUserAccount, fetchUserAccount]
  );

  const updateAccountProfile = useCallback(
    async (input: RegisterProfileInput): Promise<boolean> => {
      if (!auth.currentUser || !userAccount) {
        setAuthError('Anda belum masuk ke akun terdaftar.');
        return false;
      }

      const namaLengkap = input.namaLengkap.trim().slice(0, 120);
      const nip = input.nip.trim().slice(0, 40);
      const namaSekolah = input.namaSekolah.trim().slice(0, 160);
      const kota = input.kota.trim().slice(0, 100);

      if (namaLengkap.length < 2 || namaSekolah.length < 2) {
        setAuthError('Nama lengkap dan nama sekolah wajib diisi (minimal 2 karakter).');
        return false;
      }

      setAuthBusy(true);
      setAuthError(null);
      const path = `users/${auth.currentUser.uid}`;
      try {
        await updateDoc(doc(firestoreDb, 'users', auth.currentUser.uid), {
          namaLengkap,
          nip,
          namaSekolah,
          kota,
          updatedAt: serverTimestamp(),
        });

        setUserAccount((prev) =>
          prev
            ? {
                ...prev,
                namaLengkap,
                nip,
                namaSekolah,
                kota,
                updatedAt: new Date().toISOString(),
              }
            : null
        );
        return true;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, path);
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    [userAccount]
  );

  const logout = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
      setUserAccount(null);
      setUnregisteredUser(null);
      setAuthUser(null);
    } catch (error) {
      setAuthError(translateAuthError(error));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        authUser,
        userAccount,
        unregisteredUser,
        authLoading,
        authBusy,
        authError,
        clearAuthError,
        loginWithGoogle,
        registerAccount,
        updateAccountProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
