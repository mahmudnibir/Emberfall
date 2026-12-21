import {
  AchievementDef,
  CampUpgradeDef,
  DifficultyDef,
  DifficultyId,
  FloorTheme,
  HeroClassDef,
  HeroClassId,
  MetaProgression,
  StageDef,
  UpgradeDef,
} from './types';

export const HERO_CLASSES: Record<HeroClassId, HeroClassDef> = {
  vanguard: {
    id: 'vanguard',
    name: 'Vanguard',
    role: 'Melee Bruiser',
    accent: '#ef4444',
    weaponName: 'Iron Broadsword',
    skillName: 'Whirlwind Slam',
    skillDesc: 'Spinning cleave & shockwave',
    maxHp: 135,
    damage: 24,
    moveSpeed: 158,
    attackCooldown: 0.56,
    attackRange: 72,
    critChance: 0.12,
    armor: 3,
    skillCooldown: 7.5,
    portraitNote: 'High armor · Wide cleave · Knockback',
  },
  arcanist: {
    id: 'arcanist',
    name: 'Arcanist',
    role: 'Spell Weaver',
    accent: '#38bdf8',
    weaponName: 'Runic Staff',
    skillName: 'Meteor Nova',
    skillDesc: 'Blazing ring + chain bolts',
    maxHp: 96,
    damage: 22,
    moveSpeed: 168,
    attackCooldown: 0.52,
    attackRange: 255,
    critChance: 0.16,
    armor: 1,
    skillCooldown: 6.5,
    portraitNote: 'Piercing bolts · Huge AoE · Fast cast',
  },
  ranger: {
    id: 'ranger',
    name: 'Ranger',
    role: 'Swift Marksman',
    accent: '#4ade80',
    weaponName: 'Recurve Bow',
    skillName: 'Arrow Storm',
    skillDesc: '12-arrow radial volley',
    maxHp: 108,
    damage: 17,
    moveSpeed: 184,
    attackCooldown: 0.36,
    attackRange: 295,
    critChance: 0.24,
    armor: 1,
    skillCooldown: 6.0,
    portraitNote: 'Twin arrows · High crit · Fastest speed',
  },
};

export const FLOOR_THEMES: FloorTheme[] = [
  {
    floorName: 'Outer Courtyard',
    floorBase: '#202633',
    floorAlt: '#262d3d',
    floorCrack: '#141822',
    wallTop: '#171b24',
    wallFace: '#313a4d',
    wallTrim: '#4c5873',
    accent: '#f59e0b',
    torchColor: '#fb923c',
    ambientTint: 'rgba(18, 22, 34, 0.12)',
    mossColor: '#2d4a36',
    enemyHpScale: 1,
    enemyDmgScale: 1,
  },
  {
    floorName: 'Mossy Cloister',
    floorBase: '#1d2827',
    floorAlt: '#23312e',
    floorCrack: '#111a18',
    wallTop: '#121a19',
    wallFace: '#2e403d',
    wallTrim: '#4a6661',
    accent: '#34d399',
    torchColor: '#fbbf24',
    ambientTint: 'rgba(12, 30, 26, 0.14)',
    mossColor: '#1f6443',
    enemyHpScale: 1.42,
    enemyDmgScale: 1.22,
  },
  {
    floorName: 'Ashen Catacombs',
    floorBase: '#291f25',
    floorAlt: '#32252d',
    floorCrack: '#181116',
    wallTop: '#191216',
    wallFace: '#46323e',
    wallTrim: '#6c4d5e',
    accent: '#fb7185',
    torchColor: '#f97316',
    ambientTint: 'rgba(38, 12, 20, 0.16)',
    mossColor: '#522938',
    enemyHpScale: 1.92,
    enemyDmgScale: 1.48,
  },
  {
    floorName: 'Storm Belfry',
    floorBase: '#1d2236',
    floorAlt: '#242b44',
    floorCrack: '#121524',
    wallTop: '#111421',
    wallFace: '#343e61',
    wallTrim: '#556599',
    accent: '#60a5fa',
    torchColor: '#38bdf8',
    ambientTint: 'rgba(14, 22, 48, 0.16)',
    mossColor: '#2d3f6b',
    enemyHpScale: 2.55,
    enemyDmgScale: 1.75,
  },
  {
    floorName: 'Gilded Sanctum',
    floorBase: '#29231a',
    floorAlt: '#332c20',
    floorCrack: '#18140e',
    wallTop: '#17130d',
    wallFace: '#4c412f',
    wallTrim: '#a8843f',
    accent: '#fde047',
    torchColor: '#facc15',
    ambientTint: 'rgba(42, 30, 10, 0.12)',
    mossColor: '#5e4c2a',
    enemyHpScale: 3.35,
    enemyDmgScale: 2.08,
  },
];

export function getFloorTheme(floor: number): FloorTheme {
  const idx = (floor - 1) % FLOOR_THEMES.length;
  const cycle = Math.floor((floor - 1) / FLOOR_THEMES.length);
  const base = FLOOR_THEMES[idx];
  if (cycle === 0) return base;
  return {
    ...base,
    floorName: `${base.floorName} ${roman(cycle + 1)}`,
    enemyHpScale: base.enemyHpScale * Math.pow(1.45, cycle),
    enemyDmgScale: base.enemyDmgScale * Math.pow(1.25, cycle),
  };
}

function roman(n: number): string {
  const map: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let out = '';
  let rem = n;
  for (const [val, sym] of map) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

export const UPGRADE_CATALOG: UpgradeDef[] = [
  {
    id: 'orbit_blades',
    name: 'Orbiting Runes',
    kind: 'weapon',
    accent: '#fbbf24',
    maxLevel: 5,
    iconKey: 'orbit',
    description: (lvl) => (lvl === 1 ? 'Summon 2 spinning runes that shred nearby foes' : `Add +1 rune & +25% orbit damage (Lv ${lvl})`),
  },
  {
    id: 'chain_lightning',
    name: 'Arc Lightning',
    kind: 'weapon',
    accent: '#38bdf8',
    maxLevel: 5,
    iconKey: 'bolt',
    description: (lvl) => (lvl === 1 ? 'Auto-zap nearby foes with jumping lightning' : `+1 chain bounce & faster recharge (Lv ${lvl})`),
  },
  {
    id: 'frost_nova',
    name: 'Frost Ring',
    kind: 'weapon',
    accent: '#67e8f9',
    maxLevel: 5,
    iconKey: 'frost',
    description: (lvl) => (lvl === 1 ? 'Periodic icy pulse that damages & slows foes' : `Wider blast radius & stronger chill (Lv ${lvl})`),
  },
  {
    id: 'ember_volley',
    name: 'Ember Shards',
    kind: 'weapon',
    accent: '#fb923c',
    maxLevel: 5,
    iconKey: 'flame',
    description: (lvl) => (lvl === 1 ? 'Launch burning shards that ignite enemies' : `Fire +1 extra shard with heavier burn (Lv ${lvl})`),
  },
  {
    id: 'blade_fury',
    name: 'Weapon Mastery',
    kind: 'skill',
    accent: '#f87171',
    maxLevel: 5,
    iconKey: 'blade',
    description: (lvl) => `+22% attack damage & +12% weapon reach (Lv ${lvl})`,
  },
  {
    id: 'quick_volley',
    name: 'Twin Strike',
    kind: 'skill',
    accent: '#4ade80',
    maxLevel: 4,
    iconKey: 'volley',
    description: (lvl) => `+18% attack speed & extra strike projectile (Lv ${lvl})`,
  },
  {
    id: 'vital_heart',
    name: 'Dragon Heart',
    kind: 'stat',
    accent: '#f43f5e',
    maxLevel: 5,
    iconKey: 'heart',
    description: () => '+28 Max HP and restore 35% HP immediately',
  },
  {
    id: 'swift_boots',
    name: 'Windstrider',
    kind: 'stat',
    accent: '#34d399',
    maxLevel: 4,
    iconKey: 'boots',
    description: () => '+13% move speed & shorter dash cooldown',
  },
  {
    id: 'iron_guard',
    name: 'Bastion Plate',
    kind: 'stat',
    accent: '#94a3b8',
    maxLevel: 4,
    iconKey: 'shield',
    description: () => '+3 Armor (flat damage reduction) & +12 Max HP',
  },
  {
    id: 'crit_tome',
    name: 'Seeker Edge',
    kind: 'stat',
    accent: '#facc15',
    maxLevel: 4,
    iconKey: 'crit',
    description: () => '+10% Critical Strike chance (2× damage)',
  },
  {
    id: 'magnet_relic',
    name: 'Soul Magnet',
    kind: 'stat',
    accent: '#a78bfa',
    maxLevel: 4,
    iconKey: 'magnet',
    description: () => '+42% XP & gold pickup magnet radius',
  },
  {
    id: 'life_leech',
    name: 'Crimson Leech',
    kind: 'stat',
    accent: '#fb7185',
    maxLevel: 4,
    iconKey: 'leech',
    description: () => 'Heal HP on every 10th kill & +0.9 HP/s regen',
  },
  {
    id: 'tempest_coil',
    name: 'Arc Nova+',
    kind: 'skill',
    accent: '#38bdf8',
    maxLevel: 5,
    iconKey: 'bolt',
    description: (lvl) => `Boosts [Q] Arc Nova: +2 targets, +28% DMG & shorter CD (Lv ${lvl})`,
  },
  {
    id: 'sanctuary_ward',
    name: 'Aegis Pulse+',
    kind: 'skill',
    accent: '#34d399',
    maxLevel: 5,
    iconKey: 'shield',
    description: (lvl) => `Boosts [F] Aegis Pulse: +5% heal, wider ward & push (Lv ${lvl})`,
  },
  {
    id: 'valor_surge',
    name: 'Valor Surge',
    kind: 'skill',
    accent: '#fbbf24',
    maxLevel: 4,
    iconKey: 'flame',
    description: (lvl) => `-15% cooldown & +15% power on all active skills (Lv ${lvl})`,
  },
];

export const CAMP_UPGRADES: CampUpgradeDef[] = [
  {
    id: 'vitality',
    name: 'Vitality',
    description: 'Increases starting Max HP',
    maxRank: 5,
    baseCost: 35,
    costStep: 35,
    perRankLabel: '+16 HP',
  },
  {
    id: 'might',
    name: 'Might',
    description: 'Boosts all weapon & skill damage',
    maxRank: 5,
    baseCost: 40,
    costStep: 45,
    perRankLabel: '+9% DMG',
  },
  {
    id: 'haste',
    name: 'Haste',
    description: 'Faster movement & dodge recovery',
    maxRank: 4,
    baseCost: 45,
    costStep: 50,
    perRankLabel: '+6% SPD',
  },
  {
    id: 'ward',
    name: 'Iron Ward',
    description: 'Reduces damage taken from every hit',
    maxRank: 4,
    baseCost: 45,
    costStep: 55,
    perRankLabel: '+1 Armor',
  },
  {
    id: 'greed',
    name: 'Fortune',
    description: 'Earn more gold coins per run',
    maxRank: 5,
    baseCost: 30,
    costStep: 35,
    perRankLabel: '+20% Gold',
  },
  {
    id: 'mending',
    name: 'Mending',
    description: 'Steady HP regeneration in combat',
    maxRank: 4,
    baseCost: 50,
    costStep: 55,
    perRankLabel: '+0.6 HP/s',
  },
];

export const DIFFICULTIES: Record<DifficultyId, DifficultyDef> = {
  normal: {
    id: 'normal',
    name: 'Normal',
    tagline: 'Balanced ascent · 1× Gold & Score',
    accent: '#4ade80',
    enemyHpMult: 1.0,
    enemyDmgMult: 1.0,
    rewardMult: 1.0,
  },
  veteran: {
    id: 'veteran',
    name: 'Veteran',
    tagline: 'Stronger foes · 1.5× Gold & Score',
    accent: '#fbbf24',
    enemyHpMult: 1.38,
    enemyDmgMult: 1.28,
    rewardMult: 1.5,
  },
  nightmare: {
    id: 'nightmare',
    name: 'Nightmare',
    tagline: 'Brutal horde · 2.25× Gold & Score',
    accent: '#f43f5e',
    enemyHpMult: 1.85,
    enemyDmgMult: 1.58,
    rewardMult: 2.25,
  },
};

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_run',
    name: 'First Ascent',
    description: 'Complete your first run inside the citadel.',
    rewardGold: 40,
    metric: 'totalRuns',
    target: 1,
  },
  {
    id: 'floor_3',
    name: 'Catacomb Delver',
    description: 'Reach Floor 3 in any difficulty.',
    rewardGold: 75,
    metric: 'bestFloor',
    target: 3,
  },
  {
    id: 'floor_5',
    name: 'Sanctum Climber',
    description: 'Reach Floor 5 in any difficulty.',
    rewardGold: 140,
    metric: 'bestFloor',
    target: 5,
  },
  {
    id: 'combo_25',
    name: 'Unstoppable',
    description: 'Chain a 25x defeat combo in one run.',
    rewardGold: 80,
    metric: 'bestCombo',
    target: 25,
  },
  {
    id: 'slay_150',
    name: 'Citadel Reaper',
    description: 'Defeat 150 enemies across all runs.',
    rewardGold: 110,
    metric: 'totalKills',
    target: 150,
  },
  {
    id: 'veteran_2',
    name: 'Veteran Blade',
    description: 'Reach Floor 2 on Veteran or higher.',
    rewardGold: 120,
    metric: 'veteranFloor',
    target: 2,
  },
];

export function getAchievementValue(meta: MetaProgression, metric: AchievementDef['metric']): number {
  switch (metric) {
    case 'bestFloor':
      return meta.bestFloor;
    case 'totalKills':
      return meta.totalKills;
    case 'bestKills':
      return meta.bestKills;
    case 'bestCombo':
      return meta.bestCombo;
    case 'totalRuns':
      return meta.totalRuns;
    case 'veteranFloor':
      return meta.veteranBestFloor;
  }
}

export function countClaimableAchievements(meta: MetaProgression): number {
  return ACHIEVEMENTS.filter(
    (a) => !meta.claimedAchievements.includes(a.id) && getAchievementValue(meta, a.metric) >= a.target
  ).length;
}

const STORAGE_KEY = 'emberfall_rpg_save_v1';

export const CAMPAIGN_STAGES: StageDef[] = [
  { id: 1, name: 'Gatehouse Courtyard', subtitle: 'Slimes & Skeletons', themeFloor: 1, killGoal: 12, parTimeSec: 55, bonusGold: 30, hpScale: 0.9, dmgScale: 0.9 },
  { id: 2, name: 'Torchlit Outer Wall', subtitle: 'Ash Bats join the horde', themeFloor: 1, killGoal: 16, parTimeSec: 65, bonusGold: 42, hpScale: 1.05, dmgScale: 1.0 },
  { id: 3, name: 'Mossy Cloister', subtitle: 'Ember Imps cast firebolts', themeFloor: 2, killGoal: 18, parTimeSec: 72, bonusGold: 55, hpScale: 1.25, dmgScale: 1.12 },
  { id: 4, name: 'Overgrown Vault', subtitle: 'Dense cloister ambush', themeFloor: 2, killGoal: 22, parTimeSec: 80, bonusGold: 68, hpScale: 1.45, dmgScale: 1.22 },
  { id: 5, name: 'Ashen Catacombs', subtitle: 'Crypt Knights enter battle', themeFloor: 3, killGoal: 24, parTimeSec: 88, bonusGold: 85, hpScale: 1.7, dmgScale: 1.35 },
  { id: 6, name: 'Crypt of Embers', subtitle: 'Fast relentless waves', themeFloor: 3, killGoal: 28, parTimeSec: 95, bonusGold: 100, hpScale: 1.98, dmgScale: 1.48 },
  { id: 7, name: 'Storm Belfry', subtitle: 'High-voltage gauntlet', themeFloor: 4, killGoal: 30, parTimeSec: 102, bonusGold: 120, hpScale: 2.3, dmgScale: 1.6 },
  { id: 8, name: 'Lightning Spire', subtitle: 'Elite knights & casters', themeFloor: 4, killGoal: 34, parTimeSec: 112, bonusGold: 145, hpScale: 2.65, dmgScale: 1.74 },
  { id: 9, name: 'Gilded Hall', subtitle: 'Sanctum guardians await', themeFloor: 5, killGoal: 36, parTimeSec: 120, bonusGold: 175, hpScale: 3.05, dmgScale: 1.9 },
  { id: 10, name: 'Sovereign Sanctum', subtitle: 'Final Citadel Warden', themeFloor: 5, killGoal: 42, parTimeSec: 135, bonusGold: 260, hpScale: 3.55, dmgScale: 2.1 },
];

export function getStageDef(id: number): StageDef {
  return CAMPAIGN_STAGES.find((s) => s.id === id) ?? CAMPAIGN_STAGES[0];
}

export function getTotalStars(stageStars: Record<number, number>): number {
  return Object.values(stageStars).reduce((sum, n) => sum + Math.min(3, Math.max(0, n)), 0);
}

export function defaultMeta(): MetaProgression {
  return {
    gold: 0,
    bestScore: 0,
    bestFloor: 1,
    bestKills: 0,
    bestCombo: 0,
    bestTime: 0,
    totalRuns: 0,
    totalKills: 0,
    veteranBestFloor: 0,
    selectedClass: 'vanguard',
    difficulty: 'normal',
    selectedMode: 'campaign',
    selectedStage: 1,
    unlockedStage: 1,
    stageStars: {},
    touchMode: 'joystick',
    touchSize: 'compact',
    forceTouchControls: false,
    muted: false,
    showMinimap: true,
    campRanks: {
      vitality: 0,
      might: 0,
      haste: 0,
      ward: 0,
      greed: 0,
      mending: 0,
    },
    classBestFloor: {
      vanguard: 1,
      arcanist: 1,
      ranger: 1,
    },
    claimedAchievements: [],
  };
}

export function loadMeta(): MetaProgression {
  if (typeof window === 'undefined') return defaultMeta();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultMeta();
    const parsed = JSON.parse(raw) as Partial<MetaProgression>;
    const base = defaultMeta();
    return {
      ...base,
      ...parsed,
      campRanks: { ...base.campRanks, ...(parsed.campRanks ?? {}) },
      classBestFloor: { ...base.classBestFloor, ...(parsed.classBestFloor ?? {}) },
      stageStars: { ...(parsed.stageStars ?? {}) },
      claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
    };
  } catch {
    return defaultMeta();
  }
}

export function saveMeta(meta: MetaProgression) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

export function getCampCost(def: CampUpgradeDef, currentRank: number): number {
  return def.baseCost + currentRank * def.costStep;
}

export function getCampInvestedGold(ranks: MetaProgression['campRanks']): number {
  let total = 0;
  for (const def of CAMP_UPGRADES) {
    const r = ranks[def.id] ?? 0;
    for (let i = 0; i < r; i++) {
      total += getCampCost(def, i);
    }
  }
  return total;
}
