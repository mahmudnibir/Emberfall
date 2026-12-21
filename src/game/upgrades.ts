import {
  AchievementDef,
  CampUpgradeDef,
  DifficultyDef,
  DifficultyId,
  FloorTheme,
  HeroClassDef,
  HeroClassId,
  HeroSkinDef,
  HeroSkinId,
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
    attackRange: 74,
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
  shadowblade: {
    id: 'shadowblade',
    name: 'Shadowblade',
    role: 'Phantom Assassin',
    accent: '#c084fc',
    weaponName: 'Twin Kris Daggers',
    skillName: 'Phantom Vortex',
    skillDesc: '8 dagger blades + shadow slash',
    maxHp: 104,
    damage: 19,
    moveSpeed: 192,
    attackCooldown: 0.32,
    attackRange: 92,
    critChance: 0.3,
    armor: 2,
    skillCooldown: 5.8,
    portraitNote: 'Fastest strikes · 30% Crit · Throwing daggers',
  },
  paladin: {
    id: 'paladin',
    name: 'Templar',
    role: 'Radiant Guardian',
    accent: '#fde047',
    weaponName: 'Dawn Warhammer',
    skillName: 'Judgment Slam',
    skillDesc: 'Holy shockwave + self heal',
    maxHp: 158,
    damage: 26,
    moveSpeed: 150,
    attackCooldown: 0.62,
    attackRange: 84,
    critChance: 0.14,
    armor: 4,
    skillCooldown: 8.0,
    portraitNote: 'Highest HP & Armor · Holy hammer · Self-heal',
  },
  pyromancer: {
    id: 'pyromancer',
    name: 'Pyromancer',
    role: 'Inferno Mage',
    accent: '#fb923c',
    weaponName: 'Ember Grimoire',
    skillName: 'Inferno Ring',
    skillDesc: 'Scorching fire wave + 10 embers',
    maxHp: 98,
    damage: 21,
    moveSpeed: 166,
    attackCooldown: 0.48,
    attackRange: 265,
    critChance: 0.18,
    armor: 1,
    skillCooldown: 6.2,
    portraitNote: 'Igniting fireballs · Burn DoT · Huge firestorms',
  },
};

export const HERO_SKINS: Record<HeroSkinId, HeroSkinDef> = {
  classic: {
    id: 'classic',
    name: 'Classic',
    cost: 0,
    accent: '#e2e8f0',
    tagline: 'Signature citadel guild colors',
  },
  ember: {
    id: 'ember',
    name: 'Crimson Ember',
    cost: 90,
    accent: '#fb7185',
    tagline: 'Forged in volcanic ruby & ash',
  },
  frost: {
    id: 'frost',
    name: 'Glacier Azure',
    cost: 140,
    accent: '#38bdf8',
    tagline: 'Frosted mithril & sapphire trim',
  },
  royal: {
    id: 'royal',
    name: 'Sovereign Gold',
    cost: 220,
    accent: '#fde047',
    tagline: 'Imperial obsidian & gilded plate',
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
    defaultLayout: 'courtyard',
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
    defaultLayout: 'twin_halls',
    enemyHpScale: 1.38,
    enemyDmgScale: 1.2,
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
    defaultLayout: 'crossroads',
    enemyHpScale: 1.82,
    enemyDmgScale: 1.42,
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
    defaultLayout: 'ring_arena',
    enemyHpScale: 2.35,
    enemyDmgScale: 1.65,
  },
  {
    floorName: 'Frostbound Vault',
    floorBase: '#182838',
    floorAlt: '#1e3247',
    floorCrack: '#0f1924',
    wallTop: '#0d1620',
    wallFace: '#2b4761',
    wallTrim: '#67e8f9',
    accent: '#67e8f9',
    torchColor: '#a5f3fc',
    ambientTint: 'rgba(14, 38, 56, 0.14)',
    mossColor: '#255e7a',
    defaultLayout: 'gauntlet',
    enemyHpScale: 2.95,
    enemyDmgScale: 1.88,
  },
  {
    floorName: 'Crimson Foundry',
    floorBase: '#2d1c19',
    floorAlt: '#38221e',
    floorCrack: '#1a0e0c',
    wallTop: '#170c0a',
    wallFace: '#572c22',
    wallTrim: '#ea580c',
    accent: '#fb923c',
    torchColor: '#f97316',
    ambientTint: 'rgba(48, 16, 8, 0.14)',
    mossColor: '#7c2d12',
    defaultLayout: 'crossroads',
    enemyHpScale: 3.65,
    enemyDmgScale: 2.12,
  },
  {
    floorName: 'Gilded Sanctum',
    floorBase: '#29231a',
    floorAlt: '#332c20',
    floorCrack: '#18140e',
    wallTop: '#17130d',
    wallFace: '#4c412f',
    wallTrim: '#eab308',
    accent: '#fde047',
    torchColor: '#facc15',
    ambientTint: 'rgba(42, 30, 10, 0.12)',
    mossColor: '#5e4c2a',
    defaultLayout: 'ring_arena',
    enemyHpScale: 4.45,
    enemyDmgScale: 2.38,
  },
  {
    floorName: 'Void Citadel',
    floorBase: '#1d162c',
    floorAlt: '#261c3b',
    floorCrack: '#110c1c',
    wallTop: '#0d0917',
    wallFace: '#3d2c61',
    wallTrim: '#a855f7',
    accent: '#c084fc',
    torchColor: '#e879f9',
    ambientTint: 'rgba(30, 10, 48, 0.16)',
    mossColor: '#4c1d95',
    defaultLayout: 'twin_halls',
    enemyHpScale: 5.4,
    enemyDmgScale: 2.68,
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
    enemyHpScale: base.enemyHpScale * Math.pow(1.42, cycle),
    enemyDmgScale: base.enemyDmgScale * Math.pow(1.22, cycle),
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
    id: 'glacier_core',
    name: 'Frost Wrath+',
    kind: 'skill',
    accent: '#a5f3fc',
    maxLevel: 5,
    iconKey: 'frost',
    description: (lvl) => `Boosts [C] Frost Wrath: +30% DMG, longer freeze & shards (Lv ${lvl})`,
  },
  {
    id: 'valor_surge',
    name: 'Valor Surge',
    kind: 'skill',
    accent: '#fbbf24',
    maxLevel: 4,
    iconKey: 'flame',
    description: (lvl) => `-15% cooldown & +15% power on all 4 active skills (Lv ${lvl})`,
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
    spawnMult: 1.0,
    rewardMult: 1.0,
  },
  veteran: {
    id: 'veteran',
    name: 'Veteran',
    tagline: 'Stronger foes · 1.5× Gold & Score',
    accent: '#fbbf24',
    enemyHpMult: 1.38,
    enemyDmgMult: 1.25,
    spawnMult: 1.15,
    rewardMult: 1.5,
  },
  nightmare: {
    id: 'nightmare',
    name: 'Nightmare',
    tagline: 'Fierce horde · 2.25× Gold & Score',
    accent: '#f43f5e',
    enemyHpMult: 1.85,
    enemyDmgMult: 1.52,
    spawnMult: 1.3,
    rewardMult: 2.25,
  },
  torment: {
    id: 'torment',
    name: 'Torment',
    tagline: 'Relentless elites · 3× Gold & Score',
    accent: '#c084fc',
    enemyHpMult: 2.45,
    enemyDmgMult: 1.85,
    spawnMult: 1.48,
    rewardMult: 3.0,
  },
  abyssal: {
    id: 'abyssal',
    name: 'Abyssal',
    tagline: 'Brutal gauntlet · 4× Gold & Score',
    accent: '#fb923c',
    enemyHpMult: 3.2,
    enemyDmgMult: 2.25,
    spawnMult: 1.65,
    rewardMult: 4.0,
  },
};

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_run',
    name: 'First Ascent',
    description: 'Complete your first run inside the citadel.',
    rewardGold: 45,
    metric: 'totalRuns',
    target: 1,
  },
  {
    id: 'floor_3',
    name: 'Catacomb Delver',
    description: 'Reach Stage or Floor 3 in any difficulty.',
    rewardGold: 85,
    metric: 'bestFloor',
    target: 3,
  },
  {
    id: 'floor_8',
    name: 'Citadel Veteran',
    description: 'Reach Stage or Floor 8 in any difficulty.',
    rewardGold: 160,
    metric: 'bestFloor',
    target: 8,
  },
  {
    id: 'floor_14',
    name: 'Foundry Conqueror',
    description: 'Reach Stage or Floor 14 in any difficulty.',
    rewardGold: 260,
    metric: 'bestFloor',
    target: 14,
  },
  {
    id: 'combo_25',
    name: 'Unstoppable',
    description: 'Chain a 25x defeat combo in one run.',
    rewardGold: 90,
    metric: 'bestCombo',
    target: 25,
  },
  {
    id: 'slay_150',
    name: 'Citadel Reaper',
    description: 'Defeat 150 enemies across all runs.',
    rewardGold: 120,
    metric: 'totalKills',
    target: 150,
  },
  {
    id: 'slay_500',
    name: 'Abyssal Bane',
    description: 'Defeat 500 enemies across all runs.',
    rewardGold: 240,
    metric: 'totalKills',
    target: 500,
  },
  {
    id: 'veteran_2',
    name: 'Veteran Blade',
    description: 'Reach Stage or Floor 2 on Veteran or higher.',
    rewardGold: 125,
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
  { id: 1, name: 'Gatehouse Courtyard', subtitle: 'Slimes & Skeletons', themeFloor: 1, mapLayout: 'courtyard', killGoal: 12, parTimeSec: 55, bonusGold: 35, hpScale: 0.9, dmgScale: 0.9 },
  { id: 2, name: 'Torchlit Outer Wall', subtitle: 'Ash Bats join the horde', themeFloor: 1, mapLayout: 'crossroads', killGoal: 16, parTimeSec: 65, bonusGold: 45, hpScale: 1.05, dmgScale: 1.0 },
  { id: 3, name: 'Mossy Cloister', subtitle: 'Ember Imps cast firebolts', themeFloor: 2, mapLayout: 'twin_halls', killGoal: 18, parTimeSec: 72, bonusGold: 60, hpScale: 1.25, dmgScale: 1.12 },
  { id: 4, name: 'Overgrown Vault', subtitle: 'Volatile Blight Scarabs', themeFloor: 2, mapLayout: 'ring_arena', killGoal: 22, parTimeSec: 80, bonusGold: 75, hpScale: 1.45, dmgScale: 1.22 },
  { id: 5, name: 'Ashen Catacombs', subtitle: 'Crypt Knights enter battle', themeFloor: 3, mapLayout: 'crossroads', killGoal: 24, parTimeSec: 88, bonusGold: 90, hpScale: 1.7, dmgScale: 1.35 },
  { id: 6, name: 'Bone Ossuary', subtitle: 'Shadow Wraiths blink close', themeFloor: 3, mapLayout: 'gauntlet', killGoal: 26, parTimeSec: 95, bonusGold: 108, hpScale: 1.95, dmgScale: 1.46 },
  { id: 7, name: 'Storm Belfry', subtitle: 'Necro Acolytes fire spreads', themeFloor: 4, mapLayout: 'ring_arena', killGoal: 28, parTimeSec: 102, bonusGold: 125, hpScale: 2.25, dmgScale: 1.58 },
  { id: 8, name: 'Lightning Spire', subtitle: 'High-voltage ambush', themeFloor: 4, mapLayout: 'courtyard', killGoal: 32, parTimeSec: 110, bonusGold: 145, hpScale: 2.55, dmgScale: 1.7 },
  { id: 9, name: 'Frostbound Vault', subtitle: 'Obsidian Golems awaken', themeFloor: 5, mapLayout: 'gauntlet', killGoal: 34, parTimeSec: 118, bonusGold: 165, hpScale: 2.9, dmgScale: 1.84 },
  { id: 10, name: 'Glacier Keep', subtitle: 'Frozen halls & scarab swarms', themeFloor: 5, mapLayout: 'twin_halls', killGoal: 36, parTimeSec: 124, bonusGold: 190, hpScale: 3.25, dmgScale: 1.98 },
  { id: 11, name: 'Crimson Foundry', subtitle: 'Smelted iron & flame imps', themeFloor: 6, mapLayout: 'crossroads', killGoal: 38, parTimeSec: 130, bonusGold: 215, hpScale: 3.65, dmgScale: 2.12 },
  { id: 12, name: 'Molten Anvil', subtitle: 'Armored golems & necromancers', themeFloor: 6, mapLayout: 'ring_arena', killGoal: 40, parTimeSec: 136, bonusGold: 240, hpScale: 4.1, dmgScale: 2.28 },
  { id: 13, name: 'Gilded Hall', subtitle: 'Royal sanctum guardians', themeFloor: 7, mapLayout: 'twin_halls', killGoal: 42, parTimeSec: 142, bonusGold: 270, hpScale: 4.55, dmgScale: 2.44 },
  { id: 14, name: 'Solar Treasury', subtitle: 'Dense elite knight phalanx', themeFloor: 7, mapLayout: 'courtyard', killGoal: 44, parTimeSec: 148, bonusGold: 300, hpScale: 5.05, dmgScale: 2.6 },
  { id: 15, name: 'Void Threshold', subtitle: 'Wraiths & dark spellcasters', themeFloor: 8, mapLayout: 'gauntlet', killGoal: 46, parTimeSec: 155, bonusGold: 340, hpScale: 5.6, dmgScale: 2.78 },
  { id: 16, name: 'Astral Spire', subtitle: 'Eldritch citadel gauntlet', themeFloor: 8, mapLayout: 'crossroads', killGoal: 48, parTimeSec: 162, bonusGold: 380, hpScale: 6.2, dmgScale: 2.95 },
  { id: 17, name: 'Sovereign Bastion', subtitle: 'Final ascent before the throne', themeFloor: 7, mapLayout: 'ring_arena', killGoal: 52, parTimeSec: 170, bonusGold: 430, hpScale: 6.9, dmgScale: 3.15 },
  { id: 18, name: 'Abyssal Throne', subtitle: 'Supreme Citadel Warden', themeFloor: 8, mapLayout: 'courtyard', killGoal: 56, parTimeSec: 185, bonusGold: 550, hpScale: 7.7, dmgScale: 3.4 },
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
    selectedSkin: 'classic',
    unlockedSkins: ['classic'],
    difficulty: 'normal',
    mutators: {
      glassCannon: false,
      swarmFrenzy: false,
      turboArena: false,
    },
    selectedMode: 'campaign',
    selectedStage: 1,
    selectedMap: 0,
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
      shadowblade: 1,
      paladin: 1,
      pyromancer: 1,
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
      mutators: { ...base.mutators, ...(parsed.mutators ?? {}) },
      unlockedSkins: Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0 ? parsed.unlockedSkins : ['classic'],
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

export function getCampInvestedGold(ranks: Record<CampUpgradeDef['id'], number>): number {
  let total = 0;
  for (const def of CAMP_UPGRADES) {
    const r = ranks[def.id] ?? 0;
    for (let i = 0; i < r; i++) {
      total += getCampCost(def, i);
    }
  }
  return total;
}
