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
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  DifficultyId,
  HeroClassId,
  HeroSkinId,
  MetaProgression,
  MultiplayerMode,
  RelicItem,
  RoomLobbyState,
  RoomPlayerInfo,
  RoomSummary,
  ShopBoosterId,
} from './game/types';
import { defaultMeta, emptyBoosterCharges, emptyBountyProgress, normalizeBountyRollovers } from './game/upgrades';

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

export interface DailyLeaderboardEntry {
  entryId: string;
  dateKey: string;
  userId: string;
  displayName: string;
  heroClass: HeroClassId;
  heroSkin: HeroSkinId;
  floor: number;
  score: number;
  kills: number;
  timeSeconds: number;
}

export interface DuelLeaderboardEntry {
  userId: string;
  displayName: string;
  elo: number;
  wins: number;
  losses: number;
  streak: number;
  bestStreak: number;
  heroClass: HeroClassId;
  heroSkin: HeroSkinId;
  masteryLevel: number;
}

function sanitizeDisplayName(raw: string | null | undefined): string {
  const clean = (raw ?? 'Citadel Hero').trim().replace(/\s+/g, ' ');
  return clean.slice(0, 40) || 'Citadel Hero';
}

function sanitizeMetaPayload(meta: MetaProgression): MetaProgression {
  const base = defaultMeta();
  const normalized = normalizeBountyRollovers({ ...base, ...meta });
  return {
    ...normalized,
    gold: Math.max(0, Math.min(50000000, Math.floor(normalized.gold || 0))),
    bestScore: Math.max(0, Math.min(50000000, Math.floor(normalized.bestScore || 0))),
    bestFloor: Math.max(1, Math.min(9999, Math.floor(normalized.bestFloor || 1))),
    bestKills: Math.max(0, Math.min(1000000, Math.floor(normalized.bestKills || 0))),
    bestCombo: Math.max(0, Math.min(100000, Math.floor(normalized.bestCombo || 0))),
    bestTime: Math.max(0, Math.min(86400, Math.floor(normalized.bestTime || 0))),
    totalRuns: Math.max(0, Math.min(1000000, Math.floor(normalized.totalRuns || 0))),
    totalKills: Math.max(0, Math.min(10000000, Math.floor(normalized.totalKills || 0))),
    veteranBestFloor: Math.max(0, Math.min(9999, Math.floor(normalized.veteranBestFloor || 0))),
    unlockedStage: Math.max(1, Math.min(18, Math.floor(normalized.unlockedStage || 1))),
    realm2UnlockedStage: Math.max(19, Math.min(36, Math.floor(normalized.realm2UnlockedStage || 19))),
    realm3UnlockedStage: Math.max(37, Math.min(54, Math.floor(normalized.realm3UnlockedStage || 37))),
    unlockedHeroes: Array.isArray(normalized.unlockedHeroes)
      ? Array.from(new Set([...base.unlockedHeroes, ...normalized.unlockedHeroes]))
      : [...base.unlockedHeroes],
    selectedStage: Math.max(1, Math.min(54, Math.floor(normalized.selectedStage || 1))),
    relicInventory: Array.isArray(normalized.relicInventory) ? normalized.relicInventory.slice(0, 36) : [],
    equippedRelics: { ...base.equippedRelics, ...(normalized.equippedRelics ?? {}) },
    dailyStreak: Math.max(0, Math.min(7, Math.floor(normalized.dailyStreak || 0))),
    dailyChallengeBestScore: Math.max(0, Math.min(50000000, Math.floor(normalized.dailyChallengeBestScore || 0))),
    prestigeLevel: Math.max(0, Math.min(999, Math.floor(normalized.prestigeLevel || 0))),
    duelElo: Math.max(800, Math.min(5000, Math.floor(normalized.duelElo || 1000))),
    duelWins: Math.max(0, Math.min(1000000, Math.floor(normalized.duelWins || 0))),
    duelLosses: Math.max(0, Math.min(1000000, Math.floor(normalized.duelLosses || 0))),
    duelStreak: Math.max(0, Math.min(100000, Math.floor(normalized.duelStreak || 0))),
    bestDuelStreak: Math.max(0, Math.min(100000, Math.floor(normalized.bestDuelStreak || 0))),
    codexKills:
      normalized.codexKills && typeof normalized.codexKills === 'object'
        ? Object.fromEntries(
            Object.entries(normalized.codexKills)
              .slice(0, 32)
              .map(([k, v]) => [k, Math.max(0, Math.min(1000000, Math.floor(Number(v) || 0)))])
          )
        : {},
    codexClaimed: Array.isArray(normalized.codexClaimed) ? normalized.codexClaimed.slice(0, 80) : [],
    boosterCharges: {
      ...emptyBoosterCharges(),
      ...Object.fromEntries(
        (['gold_tonic', 'xp_surge', 'shield_cell', 'revive_feather', 'skill_core'] as ShopBoosterId[]).map((id) => [
          id,
          Math.max(0, Math.min(20, Math.floor(Number(normalized.boosterCharges?.[id]) || 0))),
        ])
      ),
    } as Record<ShopBoosterId, number>,
    activeBoosters: Array.isArray(normalized.activeBoosters)
      ? Array.from(new Set(normalized.activeBoosters)).filter((id): id is ShopBoosterId =>
          ['gold_tonic', 'xp_surge', 'shield_cell', 'revive_feather', 'skill_core'].includes(id)
        )
      : [],
    dailyDealDate: typeof normalized.dailyDealDate === 'string' ? normalized.dailyDealDate : base.dailyDealDate,
    boughtDailyDeals: Array.isArray(normalized.boughtDailyDeals) ? normalized.boughtDailyDeals.slice(0, 12) : [],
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
  const localPrestige = Math.max(0, localMeta.prestigeLevel || 0);
  const cloudPrestige = Math.max(0, Number(cloudMeta.prestigeLevel) || 0);
  const topPrestige = Math.max(localPrestige, cloudPrestige);
  for (const key of Object.keys(base.campRanks) as Array<keyof MetaProgression['campRanks']>) {
    if (localPrestige === cloudPrestige) {
      mergedCamp[key] = Math.max(mergedCamp[key] ?? 0, Number(cloudMeta.campRanks?.[key]) || 0);
    } else if (cloudPrestige > localPrestige) {
      mergedCamp[key] = Number(cloudMeta.campRanks?.[key]) || 0;
    }
  }
  const mergedClassBest = { ...base.classBestFloor, ...localMeta.classBestFloor };
  for (const key of Object.keys(base.classBestFloor) as Array<keyof MetaProgression['classBestFloor']>) {
    mergedClassBest[key] = Math.max(mergedClassBest[key] ?? 1, Number(cloudMeta.classBestFloor?.[key]) || 1);
  }
  const mergedMasteryXp = { ...base.classMasteryXp, ...localMeta.classMasteryXp };
  for (const key of Object.keys(base.classMasteryXp) as Array<keyof MetaProgression['classMasteryXp']>) {
    mergedMasteryXp[key] = Math.max(mergedMasteryXp[key] ?? 0, Number(cloudMeta.classMasteryXp?.[key]) || 0);
  }
  const relicMap = new Map<string, RelicItem>();
  for (const item of cloudMeta.relicInventory ?? []) {
    if (item && item.id) relicMap.set(item.id, item);
  }
  for (const item of localMeta.relicInventory ?? []) {
    if (!item || !item.id) continue;
    const prev = relicMap.get(item.id);
    if (!prev || item.level >= prev.level) relicMap.set(item.id, item);
  }
  const mergedRelics = Array.from(relicMap.values()).slice(0, 36);
  const mergedEquipped = {
    weapon: localMeta.equippedRelics.weapon ?? cloudMeta.equippedRelics?.weapon ?? null,
    ring: localMeta.equippedRelics.ring ?? cloudMeta.equippedRelics?.ring ?? null,
    amulet: localMeta.equippedRelics.amulet ?? cloudMeta.equippedRelics?.amulet ?? null,
  };
  const skins = new Set<HeroSkinId>([
    ...localMeta.unlockedSkins,
    ...((cloudMeta.unlockedSkins ?? []) as HeroSkinId[]),
    'classic',
  ]);
  const achievements = Array.from(
    new Set([...localMeta.claimedAchievements, ...(cloudMeta.claimedAchievements ?? [])])
  );
  const mergedCodexKills: Record<string, number> = { ...(localMeta.codexKills ?? {}) };
  for (const [k, v] of Object.entries(cloudMeta.codexKills ?? {})) {
    mergedCodexKills[k] = Math.max(mergedCodexKills[k] ?? 0, Number(v) || 0);
  }
  const mergedCodexClaimed = Array.from(
    new Set([...(localMeta.codexClaimed ?? []), ...(cloudMeta.codexClaimed ?? [])])
  );

  const today = base.dailyBountyDate;
  const week = base.weeklyBountyWeek;
  const useLocalDailyB = localMeta.dailyBountyDate === today;
  const useCloudDailyB = cloudMeta.dailyBountyDate === today;
  const mergedDailyProg = emptyBountyProgress();
  if (useLocalDailyB || useCloudDailyB) {
    const ld = useLocalDailyB ? localMeta.dailyBountyProgress : emptyBountyProgress();
    const cd = useCloudDailyB && cloudMeta.dailyBountyProgress ? cloudMeta.dailyBountyProgress : emptyBountyProgress();
    mergedDailyProg.kills = Math.max(ld.kills, cd.kills);
    mergedDailyProg.runs = Math.max(ld.runs, cd.runs);
    mergedDailyProg.bosses = Math.max(ld.bosses, cd.bosses);
    mergedDailyProg.stages = Math.max(ld.stages, cd.stages);
    mergedDailyProg.duelWins = Math.max(ld.duelWins, cd.duelWins);
  }
  const mergedClaimedDaily = Array.from(
    new Set([
      ...(useLocalDailyB ? localMeta.claimedDailyBounties : []),
      ...(useCloudDailyB ? cloudMeta.claimedDailyBounties ?? [] : []),
    ])
  );

  const useLocalWeeklyB = localMeta.weeklyBountyWeek === week;
  const useCloudWeeklyB = cloudMeta.weeklyBountyWeek === week;
  const mergedWeeklyProg = emptyBountyProgress();
  if (useLocalWeeklyB || useCloudWeeklyB) {
    const lw = useLocalWeeklyB ? localMeta.weeklyBountyProgress : emptyBountyProgress();
    const cw = useCloudWeeklyB && cloudMeta.weeklyBountyProgress ? cloudMeta.weeklyBountyProgress : emptyBountyProgress();
    mergedWeeklyProg.kills = Math.max(lw.kills, cw.kills);
    mergedWeeklyProg.runs = Math.max(lw.runs, cw.runs);
    mergedWeeklyProg.bosses = Math.max(lw.bosses, cw.bosses);
    mergedWeeklyProg.stages = Math.max(lw.stages, cw.stages);
    mergedWeeklyProg.duelWins = Math.max(lw.duelWins, cw.duelWins);
  }
  const mergedClaimedWeekly = Array.from(
    new Set([
      ...(useLocalWeeklyB ? localMeta.claimedWeeklyBounties : []),
      ...(useCloudWeeklyB ? cloudMeta.claimedWeeklyBounties ?? [] : []),
    ])
  );

  const localClaimDate = localMeta.lastDailyClaimDate || '';
  const cloudClaimDate = cloudMeta.lastDailyClaimDate || '';
  const useCloudDailyClaim = cloudClaimDate > localClaimDate;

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
    realm2UnlockedStage: Math.max(localMeta.realm2UnlockedStage || 19, Number(cloudMeta.realm2UnlockedStage) || 19),
    realm3UnlockedStage: Math.max(localMeta.realm3UnlockedStage || 37, Number(cloudMeta.realm3UnlockedStage) || 37),
    unlockedHeroes: Array.from(
      new Set([
        ...base.unlockedHeroes,
        ...(localMeta.unlockedHeroes ?? []),
        ...(Array.isArray(cloudMeta.unlockedHeroes) ? cloudMeta.unlockedHeroes : []),
      ])
    ),
    selectedClass: cloudMeta.selectedClass ?? localMeta.selectedClass,
    selectedSkin: cloudMeta.selectedSkin ?? localMeta.selectedSkin,
    unlockedSkins: Array.from(skins),
    campRanks: mergedCamp,
    classBestFloor: mergedClassBest,
    stageStars: mergedStars,
    claimedAchievements: achievements,
    relicInventory: mergedRelics,
    equippedRelics: mergedEquipped,
    prestigeLevel: topPrestige,
    classMasteryXp: mergedMasteryXp,
    dailyStreak: useCloudDailyClaim ? Number(cloudMeta.dailyStreak) || 0 : localMeta.dailyStreak,
    lastDailyClaimDate: useCloudDailyClaim ? cloudClaimDate : localClaimDate,
    dailyChallengeBestDate: today,
    dailyChallengeBestScore: Math.max(
      localMeta.dailyChallengeBestDate === today ? localMeta.dailyChallengeBestScore : 0,
      cloudMeta.dailyChallengeBestDate === today ? Number(cloudMeta.dailyChallengeBestScore) || 0 : 0
    ),
    dailyBountyDate: today,
    dailyBountyProgress: mergedDailyProg,
    claimedDailyBounties: mergedClaimedDaily,
    weeklyBountyWeek: week,
    weeklyBountyProgress: mergedWeeklyProg,
    claimedWeeklyBounties: mergedClaimedWeekly,
    duelElo: Math.max(localMeta.duelElo, Number(cloudMeta.duelElo) || 1000),
    duelWins: Math.max(localMeta.duelWins, Number(cloudMeta.duelWins) || 0),
    duelLosses: Math.max(localMeta.duelLosses, Number(cloudMeta.duelLosses) || 0),
    duelStreak: Math.max(localMeta.duelStreak, Number(cloudMeta.duelStreak) || 0),
    bestDuelStreak: Math.max(localMeta.bestDuelStreak, Number(cloudMeta.bestDuelStreak) || 0),
    codexKills: mergedCodexKills,
    codexClaimed: mergedCodexClaimed,
    boosterCharges: {
      ...emptyBoosterCharges(),
      ...Object.fromEntries(
        (['gold_tonic', 'xp_surge', 'shield_cell', 'revive_feather', 'skill_core'] as ShopBoosterId[]).map((id) => [
          id,
          Math.max(localMeta.boosterCharges?.[id] ?? 0, Number(cloudMeta.boosterCharges?.[id]) || 0),
        ])
      ),
    } as Record<ShopBoosterId, number>,
    activeBoosters: localMeta.activeBoosters ?? [],
    dailyDealDate: today,
    boughtDailyDeals: Array.from(
      new Set([
        ...(localMeta.dailyDealDate === today ? localMeta.boughtDailyDeals ?? [] : []),
        ...(cloudMeta.dailyDealDate === today ? cloudMeta.boughtDailyDeals ?? [] : []),
      ])
    ),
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

export async function fetchDailyLeaderboard(dateKey: string, maxRows = 25): Promise<DailyLeaderboardEntry[]> {
  const path = 'leaderboard_daily';
  try {
    const q = query(collection(db, path), where('dateKey', '==', dateKey), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as DailyLeaderboardEntry)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxRows);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitDailyScore(
  uid: string,
  displayName: string | null | undefined,
  entry: Omit<DailyLeaderboardEntry, 'entryId' | 'userId' | 'displayName'>
): Promise<boolean> {
  const entryId = `${entry.dateKey}_${uid}`;
  const path = `leaderboard_daily/${entryId}`;
  try {
    const docRef = doc(db, 'leaderboard_daily', entryId);
    const existingSnap = await getDoc(docRef);
    const cleanScore = Math.max(0, Math.min(50000000, Math.floor(entry.score)));
    if (existingSnap.exists()) {
      const prev = existingSnap.data() as DailyLeaderboardEntry;
      if (cleanScore < prev.score) return false;
    }
    await setDoc(docRef, {
      entryId,
      dateKey: entry.dateKey,
      userId: uid,
      displayName: sanitizeDisplayName(displayName),
      heroClass: entry.heroClass,
      heroSkin: entry.heroSkin,
      floor: Math.max(1, Math.min(9999, Math.floor(entry.floor))),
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

export async function fetchDuelLeaderboard(maxRows = 25): Promise<DuelLeaderboardEntry[]> {
  const path = 'leaderboard_duel';
  try {
    const q = query(collection(db, path), orderBy('elo', 'desc'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as DuelLeaderboardEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitDuelRecord(
  uid: string,
  displayName: string | null | undefined,
  entry: Omit<DuelLeaderboardEntry, 'userId' | 'displayName'>
): Promise<void> {
  const path = `leaderboard_duel/${uid}`;
  try {
    await setDoc(doc(db, 'leaderboard_duel', uid), {
      userId: uid,
      displayName: sanitizeDisplayName(displayName),
      elo: Math.max(800, Math.min(5000, Math.floor(entry.elo))),
      wins: Math.max(0, Math.min(1000000, Math.floor(entry.wins))),
      losses: Math.max(0, Math.min(1000000, Math.floor(entry.losses))),
      streak: Math.max(0, Math.min(100000, Math.floor(entry.streak))),
      bestStreak: Math.max(0, Math.min(100000, Math.floor(entry.bestStreak))),
      heroClass: entry.heroClass,
      heroSkin: entry.heroSkin,
      masteryLevel: Math.max(1, Math.min(20, Math.floor(entry.masteryLevel))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- Serverless Cloud P2P Multiplayer Rooms (Firestore Signaling) ----------

const MP_HERO_BASE_HP: Record<HeroClassId, number> = {
  vanguard: 135,
  arcanist: 96,
  ranger: 108,
  shadowblade: 104,
  paladin: 158,
  pyromancer: 98,
  starweaver: 112,
};

export function computeMpMatchHp(hero: HeroClassId, mode: MultiplayerMode): number {
  const base = MP_HERO_BASE_HP[hero] ?? 120;
  if (mode === 'duel_1v1') return Math.round(base * 4.2);
  if (mode === 'team_2v2') return Math.round(base * 3.0);
  return Math.round(base * 1.2);
}

export interface MpRoomDoc {
  code: string;
  mode: MultiplayerMode;
  mapTheme: number;
  isPublic: boolean;
  hostUid: string;
  guestUid: string;
  status: 'waiting' | 'countdown' | 'playing' | 'ended';
  countdown: number;
  seed: number;
  winnerId: string;
  winnerName: string;
  reason: string;
  player0: RoomPlayerInfo;
  player1: RoomPlayerInfo | null;
  offerSdp: string;
  answerSdp: string;
  hostIce: string[];
  guestIce: string[];
  updatedAt?: Timestamp | unknown;
}

function cleanMpPlayerName(raw: string): string {
  const trimmed = (raw || 'Citadel Hero').trim().replace(/\s+/g, ' ').slice(0, 30);
  return trimmed || 'Citadel Hero';
}

export function mpDocToLobbyState(d: MpRoomDoc): RoomLobbyState {
  const players: RoomPlayerInfo[] = [d.player0];
  if (d.player1) players.push(d.player1);
  return {
    code: d.code,
    mode: d.mode,
    mapTheme: d.mapTheme,
    isPublic: d.isPublic,
    hostId: d.player0.id,
    status: d.status,
    countdown: d.countdown,
    players,
    winnerId: d.winnerId || null,
    winnerName: d.winnerName || null,
    reason: d.reason || null,
  };
}

function genMpRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function createMpRoomDoc(opts: {
  playerId: string;
  name: string;
  heroClass: HeroClassId;
  heroSkin: HeroSkinId;
  mode: MultiplayerMode;
  mapTheme: number;
  isPublic: boolean;
}): Promise<MpRoomDoc> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Google Sign-In required to host online rooms.');

  const maxHp = computeMpMatchHp(opts.heroClass, opts.mode);
  const player0: RoomPlayerInfo = {
    id: opts.playerId,
    slot: 0,
    name: cleanMpPlayerName(opts.name),
    heroClass: opts.heroClass,
    heroSkin: opts.heroSkin,
    ready: true,
    hp: maxHp,
    maxHp,
    kills: 0,
    score: 0,
    alive: true,
  };

  for (let attempt = 0; attempt < 8; attempt++) {
    const code = genMpRoomCode();
    const path = `mp_rooms/${code}`;
    try {
      const existingSnap = await getDoc(doc(db, 'mp_rooms', code));
      if (existingSnap.exists()) continue;

      const roomDoc: Omit<MpRoomDoc, 'updatedAt'> & { updatedAt: ReturnType<typeof serverTimestamp> } = {
        code,
        mode: opts.mode,
        mapTheme: Math.max(1, Math.min(18, Math.floor(opts.mapTheme || 1))),
        isPublic: opts.isPublic,
        hostUid: uid,
        guestUid: '',
        status: 'waiting',
        countdown: 0,
        seed: Math.floor(1 + Math.random() * 999999),
        winnerId: '',
        winnerName: '',
        reason: '',
        player0,
        player1: null,
        offerSdp: '',
        answerSdp: '',
        hostIce: [],
        guestIce: [],
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'mp_rooms', code), roomDoc);
      return { ...roomDoc, updatedAt: null };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
  throw new Error('Could not allocate a unique room code. Please try again.');
}

export async function joinMpRoomDoc(opts: {
  code: string;
  playerId: string;
  name: string;
  heroClass: HeroClassId;
  heroSkin: HeroSkinId;
}): Promise<MpRoomDoc> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Google Sign-In required to join online rooms.');

  const code = opts.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const path = `mp_rooms/${code}`;
  if (code.length < 4 || code.length > 8) {
    throw new Error(`Invalid room code "${opts.code}".`);
  }

  let snap;
  try {
    snap = await getDoc(doc(db, 'mp_rooms', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    throw new Error(`Room "${code}" not found.`);
  }

  const data = snap.data() as MpRoomDoc;
  if (data.guestUid && data.player1) {
    throw new Error(`Room ${code} is already full.`);
  }
  if (data.status !== 'waiting') {
    throw new Error(`Match already in progress in ${code}.`);
  }

  const maxHp = computeMpMatchHp(opts.heroClass, data.mode);
  const player1: RoomPlayerInfo = {
    id: opts.playerId,
    slot: data.mode === 'team_2v2' ? 2 : 1,
    team: data.mode === 'team_2v2' ? 'red' : 'blue',
    name: cleanMpPlayerName(opts.name),
    heroClass: opts.heroClass,
    heroSkin: opts.heroSkin,
    ready: true,
    hp: maxHp,
    maxHp,
    kills: 0,
    score: 0,
    alive: true,
  };

  try {
    await updateDoc(doc(db, 'mp_rooms', code), {
      guestUid: uid,
      player1,
      updatedAt: serverTimestamp(),
    });
    return { ...data, guestUid: uid, player1 };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMpRoomHost(
  code: string,
  patch: Partial<
    Pick<
      MpRoomDoc,
      'status' | 'countdown' | 'seed' | 'winnerId' | 'winnerName' | 'reason' | 'player0' | 'offerSdp' | 'hostIce'
    >
  >
): Promise<void> {
  const path = `mp_rooms/${code}`;
  try {
    await updateDoc(doc(db, 'mp_rooms', code), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMpRoomGuest(
  code: string,
  patch: Partial<Pick<MpRoomDoc, 'player1' | 'answerSdp' | 'guestIce'>>
): Promise<void> {
  const path = `mp_rooms/${code}`;
  try {
    await updateDoc(doc(db, 'mp_rooms', code), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function leaveMpRoomAsGuest(code: string): Promise<void> {
  const path = `mp_rooms/${code}`;
  try {
    await updateDoc(doc(db, 'mp_rooms', code), {
      guestUid: '',
      player1: null,
      answerSdp: '',
      guestIce: [],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMpRoomDoc(code: string): Promise<void> {
  const path = `mp_rooms/${code}`;
  try {
    await deleteDoc(doc(db, 'mp_rooms', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeMpRoom(
  code: string,
  onData: (room: MpRoomDoc | null) => void,
  onError: (err: unknown) => void
): () => void {
  const path = `mp_rooms/${code}`;
  return onSnapshot(
    doc(db, 'mp_rooms', code),
    (snap) => {
      onData(snap.exists() ? (snap.data() as MpRoomDoc) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function listPublicMpRooms(): Promise<RoomSummary[]> {
  if (!auth.currentUser) return [];
  const path = 'mp_rooms';
  try {
    const q = query(collection(db, path), where('isPublic', '==', true), limit(20));
    const snap = await getDocs(q);
    const now = Date.now();
    const summaries: RoomSummary[] = [];
    for (const d of snap.docs) {
      const data = d.data() as MpRoomDoc;
      if (data.status !== 'waiting' || data.player1 !== null) continue;
      const updatedMs =
        data.updatedAt && typeof (data.updatedAt as Timestamp).toMillis === 'function'
          ? (data.updatedAt as Timestamp).toMillis()
          : now;
      if (now - updatedMs > 20 * 60 * 1000) continue;
      summaries.push({
        code: data.code,
        mode: data.mode,
        hostName: data.player0?.name || 'Host',
        mapTheme: data.mapTheme,
        playerCount: 1,
        status: 'waiting',
      });
    }
    return summaries;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
