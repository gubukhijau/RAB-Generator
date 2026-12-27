import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { BOOTSTRAP_ADMIN_EMAIL, DEFAULT_SYSTEM_SETTINGS } from '../config/constants';
import { auth, db, googleProvider, testConnection } from '../config/firebase';
import type { UserProfile } from '../types';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  online: boolean;
  signInWithGoogle: () => Promise<UserProfile | null>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue>({
  authReady: false,
  firebaseUser: null,
  profile: null,
  isAdmin: false,
  online: true,
  signInWithGoogle: async () => null,
  logout: async () => undefined,
  refreshProfile: async () => null,
});

function buildDefaultProfile(user: User, role: 'admin' | 'customer'): UserProfile {
  const now = new Date();
  const expires = new Date(now.getTime() + DEFAULT_SYSTEM_SETTINGS.defaultTrialDays * 24 * 60 * 60 * 1000);
  return {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || (user.email ? user.email.split('@')[0] : 'Pengguna'),
    phone: '',
    company: '',
    address: '',
    role,
    accountStatus: 'active',
    subscriptionPlanId: role === 'admin' ? 'business' : 'free-trial',
    subscriptionPlanName: role === 'admin' ? 'Admin' : 'Free Trial',
    subscriptionStatus: role === 'admin' ? 'active' : 'trial',
    subscriptionExpiresAt: role === 'admin' ? new Date(now.getTime() + 3650 * 24 * 60 * 60 * 1000).toISOString() : expires.toISOString(),
    usageRabCount: 0,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
}

async function resolveUserProfile(user: User): Promise<UserProfile | null> {
  const verified = Boolean(user.emailVerified);
  const isBootstrap =
    verified && Boolean(user.email) && user.email!.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);

    let hasAdminDoc = false;
    if (!isBootstrap) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        hasAdminDoc = adminSnap.exists();
      } catch {
        hasAdminDoc = false;
      }
    }

    const effectiveAdmin = isBootstrap || hasAdminDoc;

    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      return {
        ...existing,
        role: effectiveAdmin ? 'admin' : existing.role === 'admin' ? 'customer' : existing.role,
      };
    }

    const newProfile = buildDefaultProfile(user, effectiveAdmin ? 'admin' : 'customer');
    await setDoc(userRef, newProfile);
    return newProfile;
  } catch (err) {
    console.warn('Gagal memuat profil Firestore (mode offline atau akses ditolak):', err);
    return buildDefaultProfile(user, isBootstrap ? 'admin' : 'customer');
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [online, setOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    testConnection().then((ok) => {
      if (!ok) setOnline(false);
    });
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        const resolved = await resolveUserProfile(user);
        setProfile(resolved);
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return null;
    const resolved = await resolveUserProfile(auth.currentUser);
    setProfile(resolved);
    return resolved;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    setFirebaseUser(cred.user);
    const resolved = await resolveUserProfile(cred.user);
    setProfile(resolved);
    return resolved;
  }, []);

  // Logout never clears IndexedDB so offline customer RAB data remains intact.
  const logout = useCallback(async () => {
    await signOut(auth);
    setFirebaseUser(null);
    setProfile(null);
  }, []);

  const isAdmin = Boolean(profile?.role === 'admin' && firebaseUser?.emailVerified);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        isAdmin,
        online,
        signInWithGoogle,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
