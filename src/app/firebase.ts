import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, onAuthStateChanged, type User } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import { getAnalytics } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: "AIzaSyD5SjYCsuAaRMYA9MWdON1SgSuLsO6PnlI",
  authDomain: "tradingspot-eee9a.firebaseapp.com",
  projectId: "tradingspot-eee9a",
  storageBucket: "tradingspot-eee9a.firebasestorage.app",
  messagingSenderId: "537408032009",
  appId: "1:537408032009:web:ae190af32c42ae7b06d7d8",
  measurementId: "G-XMTXH93V6K",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const analytics = typeof window !== "undefined" ? getAnalytics(app) : null;
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const PENDING_RESTORE_KEY = 'ts:pending_restore';
const LAST_UID_KEY = 'ts:last_uid';
const AUTH_USER_KEY = 'ts:auth:user';
const AUTH_GUEST_KEY = 'ts:auth:guest';

export function applyPendingCloudRestore(): void {
  try {
    const raw = localStorage.getItem(PENDING_RESTORE_KEY);
    if (!raw) return;
    localStorage.removeItem(PENDING_RESTORE_KEY);
    const data = JSON.parse(raw) as Record<string, string>;
    for (const [k, v] of Object.entries(data)) {
      if (typeof v === 'string') localStorage.setItem(k, v);
    }
  } catch {
    // ignore corrupt pending restore
  }
}

export function collectUserStorage(): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    if (k === 'tradingspot' || k.startsWith('oc.') || k === 'tradingspot:lang') {
      const val = localStorage.getItem(k);
      if (val !== null) out[k] = val;
    }
  }
  return out;
}

export function clearLocalWorkspace(): void {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && (k === 'tradingspot' || k.startsWith('oc.'))) keys.push(k);
  }
  for (const k of keys) localStorage.removeItem(k);
}

let lastSavedHash = '';
let hydratedUid: string | null = null;

export async function pushWorkspaceToCloud(force = false): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || hydratedUid !== user.uid) return false;
  const storage = collectUserStorage();
  const hash = JSON.stringify(storage);
  if (!force && hash === lastSavedHash) return false;
  try {
    await setDoc(doc(db, 'users', user.uid), {
      uid: user.uid,
      name: user.displayName || user.email?.split('@')[0] || 'Trader',
      email: user.email || '',
      photoURL: user.photoURL || '',
      updatedAt: Date.now(),
      storage,
    }, { merge: true });
    lastSavedHash = hash;
    return true;
  } catch {
    return false;
  }
}

function saveUserCache(user: User): void {
  const name = user.displayName || user.email?.split('@')[0] || 'Trader';
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify({
    id: user.uid,
    name,
    email: user.email || '',
    avatar: user.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}&backgroundColor=51dfc5&textColor=0b0e14`,
  }));
  localStorage.removeItem(AUTH_GUEST_KEY);
}

export async function loginWithGoogle(): Promise<void> {
  try {
    const res = await signInWithPopup(auth, googleProvider);
    if (res.user) {
      saveUserCache(res.user);
      await handleUserHydration(res.user, true);
    }
  } catch (err: any) {
    const code = err?.code || '';
    if (code === 'auth/popup-blocked' || code === 'auth/cancelled-popup-request' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, googleProvider);
      return;
    }
    if (code === 'auth/popup-closed-by-user') return;
    alert('Google Sign-In error: ' + (err?.message || code));
  }
}

async function handleUserHydration(user: User, fromExplicitLogin: boolean): Promise<void> {
  saveUserCache(user);
  const prevUid = localStorage.getItem(LAST_UID_KEY);
  const isDifferentUser = prevUid !== user.uid;

  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (snap.exists()) {
      const cloudStorage = snap.data()?.storage as Record<string, string> | undefined;
      if (cloudStorage && Object.keys(cloudStorage).length > 0 && (isDifferentUser || fromExplicitLogin)) {
        localStorage.setItem(PENDING_RESTORE_KEY, JSON.stringify(cloudStorage));
        localStorage.setItem(LAST_UID_KEY, user.uid);
        window.location.reload();
        return;
      }
    }
  } catch {
    // if Firestore offline/rules pending, still let user in
  }

  localStorage.setItem(LAST_UID_KEY, user.uid);
  hydratedUid = user.uid;
  await pushWorkspaceToCloud(true);
  if (fromExplicitLogin) window.location.reload();
}

export async function firebaseLogout(): Promise<void> {
  await pushWorkspaceToCloud(true);
  try { await signOut(auth); } catch {}
  localStorage.removeItem(AUTH_USER_KEY);
  localStorage.removeItem(AUTH_GUEST_KEY);
  localStorage.removeItem(LAST_UID_KEY);
  clearLocalWorkspace();
  window.location.reload();
}

let syncStarted = false;
export function startCloudSync(): void {
  if (syncStarted) return;
  syncStarted = true;

  getRedirectResult(auth).then((res) => {
    if (res?.user) void handleUserHydration(res.user, true);
  }).catch(() => undefined);

  onAuthStateChanged(auth, (user) => {
    if (user) {
      void handleUserHydration(user, false);
    }
  });

  window.setInterval(() => { void pushWorkspaceToCloud(false); }, 15000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void pushWorkspaceToCloud(false);
  });
  window.addEventListener('pagehide', () => { void pushWorkspaceToCloud(false); });
}
