import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { DifficultyId, HeroClassId, HeroSkinId, MetaProgression } from './game/types';
import { defaultMeta } from './game/upgrades';

const firebaseConfig = {
  apiKey: 'AIzaSyBrw7x8MHnEi8ikNBUvkd_Mc8w-f8bLYuA',
  authDomain: 'emberfallpixelgame.firebaseapp.com',
  projectId: 'emberfallpixelgame',
  storageBucket: 'emberfallpixelgame.firebasestorage.app',
  messagingSenderId: '355623485924',
  appId: '1:355623485924:web:46436e02c0b0e4ba7887f1',
  measurementId: 'G-2CX4DWB8Y1',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

if (typeof window !== 'undefined') {
  isSupported()
    .then((ok) => {
      if (ok) getAnalytics(app);
    })
    .catch(() => {});
}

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

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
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

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export interface EndlessLeaderboardEntry {
  userId: string;
  displayName: string;
  heroClass: HeroClassId;
  heroSkin: HeroSkinId;
  difficulty: DifficultyId;
  floor: number;
  score: number;
  kills: number;
  timeSeconds: number;
}

function sanitizeDisplayName(raw: string | null | undefined): string {
  const clean = (raw ?? 'Citadel Hero').trim().replace(/\s+/g, ' ');
  return clean.slice(0, 40) || 'Citadel Hero';
}

function sanitizeMetaPayload(meta: MetaProgression): MetaProgression {
  return {
    ...defaultMeta(),
    ...meta,
    gold: Math.max(0, Math.min(50000000, Math.floor(meta.gold || 0))),
    bestScore: Math.max(0, Math.min(50000000, Math.floor(meta.bestScore || 0))),
    bestFloor: Math.max(1, Math.min(9999, Math.floor(meta.bestFloor || 1))),
    bestKills: Math.max(0, Math.min(1000000, Math.floor(meta.bestKills || 0))),
    bestCombo: Math.max(0, Math.min(100000, Math.floor(meta.bestCombo || 0))),
    bestTime: Math.max(0, Math.min(86400, Math.floor(meta.bestTime || 0))),
    totalRuns: Math.max(0, Math.min(1000000, Math.floor(meta.totalRuns || 0))),
    totalKills: Math.max(0, Math.min(10000000, Math.floor(meta.totalKills || 0))),
    veteranBestFloor: Math.max(0, Math.min(9999, Math.floor(meta.veteranBestFloor || 0))),
    unlockedStage: Math.max(1, Math.min(18, Math.floor(meta.unlockedStage || 1))),
    selectedStage: Math.max(1, Math.min(18, Math.floor(meta.selectedStage || 1))),
  };
}

export function mergeMetaProgress(localMeta: MetaProgression, cloudMeta: Partial<MetaProgression>): MetaProgression {
  const base = defaultMeta();
  const mergedStars: Record<number, number> = { ...localMeta.stageStars };
  for (const [k, v] of Object.entries(cloudMeta.stageStars ?? {})) {
    const id = Number(k);
    mergedStars[id] = Math.max(mergedStars[id] ?? 0, Number(v) || 0);
  }
  const mergedCamp = { ...base.campRanks, ...localMeta.campRanks };
  for (const key of Object.keys(base.campRanks) as Array<keyof MetaProgression['campRanks']>) {
    mergedCamp[key] = Math.max(mergedCamp[key] ?? 0, Number(cloudMeta.campRanks?.[key]) || 0);
  }
  const mergedClassBest = { ...base.classBestFloor, ...localMeta.classBestFloor };
  for (const key of Object.keys(base.classBestFloor) as Array<keyof MetaProgression['classBestFloor']>) {
    mergedClassBest[key] = Math.max(mergedClassBest[key] ?? 1, Number(cloudMeta.classBestFloor?.[key]) || 1);
  }
  const skins = new Set<HeroSkinId>([
    ...localMeta.unlockedSkins,
    ...((cloudMeta.unlockedSkins ?? []) as HeroSkinId[]),
    'classic',
  ]);
  const achievements = Array.from(
    new Set([...localMeta.claimedAchievements, ...(cloudMeta.claimedAchievements ?? [])])
  );

  return sanitizeMetaPayload({
    ...base,
    ...cloudMeta,
    ...localMeta,
    gold: Math.max(localMeta.gold, Number(cloudMeta.gold) || 0),
    bestScore: Math.max(localMeta.bestScore, Number(cloudMeta.bestScore) || 0),
    bestFloor: Math.max(localMeta.bestFloor, Number(cloudMeta.bestFloor) || 1),
    bestKills: Math.max(localMeta.bestKills, Number(cloudMeta.bestKills) || 0),
    bestCombo: Math.max(localMeta.bestCombo, Number(cloudMeta.bestCombo) || 0),
    bestTime: Math.max(localMeta.bestTime, Number(cloudMeta.bestTime) || 0),
    totalRuns: Math.max(localMeta.totalRuns, Number(cloudMeta.totalRuns) || 0),
    totalKills: Math.max(localMeta.totalKills, Number(cloudMeta.totalKills) || 0),
    veteranBestFloor: Math.max(localMeta.veteranBestFloor, Number(cloudMeta.veteranBestFloor) || 0),
    unlockedStage: Math.max(localMeta.unlockedStage, Number(cloudMeta.unlockedStage) || 1),
    selectedClass: cloudMeta.selectedClass ?? localMeta.selectedClass,
    selectedSkin: cloudMeta.selectedSkin ?? localMeta.selectedSkin,
    unlockedSkins: Array.from(skins),
    campRanks: mergedCamp,
    classBestFloor: mergedClassBest,
    stageStars: mergedStars,
    claimedAchievements: achievements,
  });
}

export async function loadCloudSave(uid: string): Promise<Partial<MetaProgression> | null> {
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as { meta?: Partial<MetaProgression> };
    return data.meta ?? null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudMeta(uid: string, displayName: string | null | undefined, meta: MetaProgression): Promise<void> {
  const path = `players/${uid}`;
  try {
    await setDoc(doc(db, 'players', uid), {
      userId: uid,
      displayName: sanitizeDisplayName(displayName),
      meta: sanitizeMetaPayload(meta),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchEndlessLeaderboard(maxRows = 25): Promise<EndlessLeaderboardEntry[]> {
  const path = 'leaderboard_endless';
  try {
    const q = query(collection(db, path), orderBy('score', 'desc'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as EndlessLeaderboardEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitEndlessScore(
  uid: string,
  displayName: string | null | undefined,
  entry: Omit<EndlessLeaderboardEntry, 'userId' | 'displayName'>
): Promise<boolean> {
  const path = `leaderboard_endless/${uid}`;
  try {
    const docRef = doc(db, 'leaderboard_endless', uid);
    const existingSnap = await getDoc(docRef);
    const cleanScore = Math.max(0, Math.min(50000000, Math.floor(entry.score)));
    const cleanFloor = Math.max(1, Math.min(9999, Math.floor(entry.floor)));

    if (existingSnap.exists()) {
      const prev = existingSnap.data() as EndlessLeaderboardEntry;
      if (cleanScore < prev.score && cleanFloor <= prev.floor) {
        return false;
      }
    }

    await setDoc(docRef, {
      userId: uid,
      displayName: sanitizeDisplayName(displayName),
      heroClass: entry.heroClass,
      heroSkin: entry.heroSkin,
      difficulty: entry.difficulty,
      floor: cleanFloor,
      score: cleanScore,
      kills: Math.max(0, Math.min(1000000, Math.floor(entry.kills))),
      timeSeconds: Math.max(0, Math.min(86400, Math.floor(entry.timeSeconds))),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
