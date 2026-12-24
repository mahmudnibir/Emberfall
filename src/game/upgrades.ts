import {
  AchievementDef,
  BountyDef,
  BountyProgress,
  CampUpgradeDef,
  DailyChallengeDef,
  DailyDealDef,
  DifficultyDef,
  DifficultyId,
  FloorTheme,
  HeroClassDef,
  HeroClassId,
  HeroSkinDef,
  HeroSkinId,
  MetaProgression,
  RelicAffix,
  RelicAffixStat,
  RelicItem,
  RelicRarity,
  RelicSlot,
  ShopBoosterDef,
  ShopBoosterId,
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
    dashSkillName: 'Shield Charge',
    dashSkillDesc: 'Armored dash forward with brief invulnerability',
    dashShortLabel: 'CHARGE',
    skillName: 'Whirlwind Slam',
    skillDesc: '360° heavy cleave & shockwave',
    skillShortLabel: 'SLAM',
    skill2Name: 'Tremor Wave',
    skill2Desc: 'Seismic blast line that slams foes back',
    skill2ShortLabel: 'TREMOR',
    skill3Name: 'Iron Bulwark',
    skill3Desc: 'Heal, clear arrows & hurl foes away',
    skill3ShortLabel: 'BULWRK',
    skill4Name: 'Titan Leap',
    skill4Desc: 'Crushing impact dash-slam crater',
    skill4ShortLabel: 'LEAP',
    maxHp: 135,
    damage: 24,
    moveSpeed: 158,
    attackCooldown: 0.56,
    attackRange: 74,
    critChance: 0.12,
    armor: 3,
    skillCooldown: 7.5,
    portraitNote: 'High armor · Wide cleave · Wall slams',
  },
  arcanist: {
    id: 'arcanist',
    name: 'Arcanist',
    role: 'Spell Weaver',
    accent: '#38bdf8',
    weaponName: 'Runic Staff',
    dashSkillName: 'Blink Step',
    dashSkillDesc: 'Instant arcane slip through danger',
    dashShortLabel: 'BLINK',
    skillName: 'Meteor Nova',
    skillDesc: 'Blazing arcane ring + ember bolts',
    skillShortLabel: 'METEOR',
    skill2Name: 'Arc Nova',
    skill2Desc: 'Chain lightning arcing across foes',
    skill2ShortLabel: 'ARC',
    skill3Name: 'Mana Barrier',
    skill3Desc: 'Restore HP & shatter incoming bolts',
    skill3ShortLabel: 'MANA',
    skill4Name: 'Frost Wrath',
    skill4Desc: 'Glacier freeze burst + shard volley',
    skill4ShortLabel: 'FROST',
    maxHp: 96,
    damage: 22,
    moveSpeed: 168,
    attackCooldown: 0.52,
    attackRange: 255,
    critChance: 0.16,
    armor: 1,
    skillCooldown: 6.5,
    portraitNote: 'Chain lightning · Elemental combos',
  },
  ranger: {
    id: 'ranger',
    name: 'Ranger',
    role: 'Swift Marksman',
    accent: '#4ade80',
    weaponName: 'Recurve Bow',
    dashSkillName: 'Tumble Roll',
    dashSkillDesc: 'Agile evasive dodge roll',
    dashShortLabel: 'ROLL',
    skillName: 'Arrow Storm',
    skillDesc: '12-arrow radial piercing volley',
    skillShortLabel: 'STORM',
    skill2Name: 'Rail Volley',
    skill2Desc: 'Twin high-speed crit lances',
    skill2ShortLabel: 'RAIL',
    skill3Name: 'Gale Backstep',
    skill3Desc: 'Heal, vault back & push foes away',
    skill3ShortLabel: 'GALE',
    skill4Name: 'Briar Volley',
    skill4Desc: 'Slowing frost-thorn arrow barrage',
    skill4ShortLabel: 'BRIAR',
    maxHp: 108,
    damage: 17,
    moveSpeed: 184,
    attackCooldown: 0.36,
    attackRange: 295,
    critChance: 0.24,
    armor: 1,
    skillCooldown: 6.0,
    portraitNote: 'Twin arrows · High crit · Swift kite',
  },
  shadowblade: {
    id: 'shadowblade',
    name: 'Shadowblade',
    role: 'Phantom Assassin',
    accent: '#c084fc',
    weaponName: 'Twin Kris Daggers',
    dashSkillName: 'Shadow Step',
    dashSkillDesc: 'Slip through shadows unharmed',
    dashShortLabel: 'STEP',
    skillName: 'Phantom Vortex',
    skillDesc: '8 dagger blades + shadow slash',
    skillShortLabel: 'VORTEX',
    skill2Name: 'Venom Fan',
    skill2Desc: 'Cone of 6 toxic piercing daggers',
    skill2ShortLabel: 'VENOM',
    skill3Name: 'Smoke Veil',
    skill3Desc: 'Invuln mist heal & area slow',
    skill3ShortLabel: 'VEIL',
    skill4Name: 'Night Rend',
    skill4Desc: 'Blink-strike nearest foe for huge crit',
    skill4ShortLabel: 'REND',
    maxHp: 104,
    damage: 19,
    moveSpeed: 192,
    attackCooldown: 0.32,
    attackRange: 92,
    critChance: 0.3,
    armor: 2,
    skillCooldown: 5.8,
    portraitNote: 'Fastest strikes · Poison · Blink crit',
  },
  paladin: {
    id: 'paladin',
    name: 'Templar',
    role: 'Radiant Guardian',
    accent: '#fde047',
    weaponName: 'Dawn Warhammer',
    dashSkillName: 'Valor Stride',
    dashSkillDesc: 'Radiant armored surge forward',
    dashShortLabel: 'STRIDE',
    skillName: 'Judgment Slam',
    skillDesc: 'Holy shockwave + self heal',
    skillShortLabel: 'JUDGE',
    skill2Name: 'Smite Pillars',
    skill2Desc: 'Call radiant bolts onto foes',
    skill2ShortLabel: 'SMITE',
    skill3Name: 'Aegis Pulse',
    skill3Desc: 'Divine ward heal + heavy knockback',
    skill3ShortLabel: 'AEGIS',
    skill4Name: 'Consecrate',
    skill4Desc: 'Sanctified slow & burn aura ring',
    skill4ShortLabel: 'SANCT',
    maxHp: 158,
    damage: 26,
    moveSpeed: 150,
    attackCooldown: 0.62,
    attackRange: 84,
    critChance: 0.14,
    armor: 4,
    skillCooldown: 8.0,
    portraitNote: 'Highest HP & Armor · Holy sustain',
  },
  pyromancer: {
    id: 'pyromancer',
    name: 'Pyromancer',
    role: 'Inferno Mage',
    accent: '#fb923c',
    weaponName: 'Ember Grimoire',
    dashSkillName: 'Flame Surge',
    dashSkillDesc: 'Fiery glide leaving ember sparks',
    dashShortLabel: 'SURGE',
    skillName: 'Inferno Ring',
    skillDesc: 'Scorching fire wave + 10 embers',
    skillShortLabel: 'INFRNO',
    skill2Name: 'Magma Surge',
    skill2Desc: 'Ignite & chain-burn 5 nearest foes',
    skill2ShortLabel: 'MAGMA',
    skill3Name: 'Cinder Ward',
    skill3Desc: 'Heal & fiery knockback that ignites',
    skill3ShortLabel: 'CINDER',
    skill4Name: 'Solar Nova',
    skill4Desc: 'Huge fire burst triggering combos',
    skill4ShortLabel: 'SOLAR',
    maxHp: 98,
    damage: 21,
    moveSpeed: 166,
    attackCooldown: 0.48,
    attackRange: 265,
    critChance: 0.18,
    armor: 1,
    skillCooldown: 6.2,
    portraitNote: 'Igniting fireballs · Burn & Flare combos',
  },
  starweaver: {
    id: 'starweaver',
    name: 'Starweaver',
    role: 'Cosmic Pilot',
    accent: '#67e8f9',
    weaponName: 'Pulsar Cannon',
    dashSkillName: 'Star Jetpack',
    dashSkillDesc: 'Hold Shift for twin-thruster zero-G jetpack flight',
    dashShortLabel: 'JET',
    skillName: 'Orbital Strike',
    skillDesc: 'Calls down plasma comet blasts & star-ring',
    skillShortLabel: 'ORBIT',
    skill2Name: 'Black Hole',
    skill2Desc: 'Event-horizon vortex pulls & crushes foes',
    skill2ShortLabel: 'VOID',
    skill3Name: 'Warp Shield',
    skill3Desc: 'Hex force-field blink + clears all shots',
    skill3ShortLabel: 'SHIELD',
    skill4Name: 'Hypernova',
    skill4Desc: 'Star detonation + spiral shards & ion arcs',
    skill4ShortLabel: 'NOVA',
    maxHp: 112,
    damage: 24,
    moveSpeed: 190,
    attackCooldown: 0.4,
    attackRange: 295,
    critChance: 0.24,
    armor: 2,
    skillCooldown: 5.8,
    portraitNote: 'Orbital Rift passive: +35% Credit Magnet · Faster Warp',
    unlockCost: 600,
    unlockNote: 'Unlock in Orbital Rift (Clear Stage 37) or 600g',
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
  abyssal: {
    id: 'abyssal',
    name: 'Abyssal Void',
    cost: 0,
    accent: '#e879f9',
    tagline: 'Void-forged amethyst armor & neon edge',
    unlockNote: 'Reach Stage/Floor 12 or Ascend Prestige I',
  },
  champion: {
    id: 'champion',
    name: 'Apex Champion',
    cost: 0,
    accent: '#fbbf24',
    tagline: 'Crimson-gold conqueror regalia',
    unlockNote: 'Win 5 1v1 Duels, reach Gold Rank, or clear Stage 18',
  },
};

export const FLOOR_THEMES: FloorTheme[] = [
  {
    floorName: 'Outer Courtyard',
    realm: 1,
    tileStyle: 'stone',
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
    realm: 1,
    tileStyle: 'stone',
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
    realm: 1,
    tileStyle: 'stone',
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
    realm: 1,
    tileStyle: 'stone',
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
    realm: 1,
    tileStyle: 'stone',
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
    realm: 1,
    tileStyle: 'stone',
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
    realm: 1,
    tileStyle: 'stone',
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
    realm: 1,
    tileStyle: 'stone',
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
  // -------- REALM II: SHATTERED WILDS & DEPTHS BIOMES (9..14) --------
  {
    floorName: 'Sunscorched Dunes',
    realm: 2,
    tileStyle: 'sand',
    floorBase: '#8f6538',
    floorAlt: '#a37743',
    floorCrack: '#6e4a24',
    wallTop: '#4a3117',
    wallFace: '#b4834e',
    wallTrim: '#f5d08a',
    accent: '#fbbf24',
    torchColor: '#fde047',
    ambientTint: 'rgba(72, 42, 12, 0.12)',
    mossColor: '#c99c5d',
    waterOrHazardColor: '#0ea5e9',
    defaultLayout: 'oasis_isle',
    enemyHpScale: 1.45,
    enemyDmgScale: 1.25,
  },
  {
    floorName: 'Sunken Coral Reef',
    realm: 2,
    tileStyle: 'reef',
    floorBase: '#155463',
    floorAlt: '#1b6778',
    floorCrack: '#0b3844',
    wallTop: '#082730',
    wallFace: '#237c8f',
    wallTrim: '#5eead4',
    accent: '#2dd4bf',
    torchColor: '#67e8f9',
    ambientTint: 'rgba(6, 52, 68, 0.16)',
    mossColor: '#fb7185',
    waterOrHazardColor: '#0c4a6e',
    defaultLayout: 'spiral_bridge',
    enemyHpScale: 1.95,
    enemyDmgScale: 1.45,
  },
  {
    floorName: 'Verdant Canopy',
    realm: 2,
    tileStyle: 'forest',
    floorBase: '#234a2c',
    floorAlt: '#2a5934',
    floorCrack: '#16301c',
    wallTop: '#0e2112',
    wallFace: '#4d3a24',
    wallTrim: '#86efac',
    accent: '#4ade80',
    torchColor: '#bef264',
    ambientTint: 'rgba(14, 40, 18, 0.14)',
    mossColor: '#3f7d47',
    waterOrHazardColor: '#0f4c5c',
    defaultLayout: 'hex_sanctum',
    enemyHpScale: 2.55,
    enemyDmgScale: 1.68,
  },
  {
    floorName: 'Fungal Grotto',
    realm: 2,
    tileStyle: 'fungal',
    floorBase: '#251e3d',
    floorAlt: '#30274e',
    floorCrack: '#171226',
    wallTop: '#100c1c',
    wallFace: '#43346e',
    wallTrim: '#e879f9',
    accent: '#e879f9',
    torchColor: '#2dd4bf',
    ambientTint: 'rgba(32, 16, 58, 0.16)',
    mossColor: '#14b8a6',
    waterOrHazardColor: '#3b0764',
    defaultLayout: 'twin_bridges',
    enemyHpScale: 3.25,
    enemyDmgScale: 1.92,
  },
  {
    floorName: 'Obsidian Caldera',
    realm: 2,
    tileStyle: 'lava',
    floorBase: '#261e20',
    floorAlt: '#302527',
    floorCrack: '#171112',
    wallTop: '#120a0b',
    wallFace: '#4f2924',
    wallTrim: '#f97316',
    accent: '#fb923c',
    torchColor: '#fef08a',
    ambientTint: 'rgba(64, 18, 8, 0.15)',
    mossColor: '#ea580c',
    waterOrHazardColor: '#f97316',
    defaultLayout: 'oasis_isle',
    enemyHpScale: 4.1,
    enemyDmgScale: 2.2,
  },
  {
    floorName: 'Astral Skybridge',
    realm: 2,
    tileStyle: 'sky',
    floorBase: '#2d3759',
    floorAlt: '#38446b',
    floorCrack: '#1c243d',
    wallTop: '#0d1326',
    wallFace: '#4f6294',
    wallTrim: '#fde68a',
    accent: '#fde047',
    torchColor: '#a5f3fc',
    ambientTint: 'rgba(18, 28, 62, 0.14)',
    mossColor: '#93c5fd',
    waterOrHazardColor: '#0f172a',
    defaultLayout: 'twin_bridges',
    enemyHpScale: 5.2,
    enemyDmgScale: 2.55,
  },
  // REALM III: Orbital Rift (Space Biomes 15-18)
  {
    floorName: 'Docking Bay Alpha',
    realm: 3,
    tileStyle: 'orbital',
    floorBase: '#131b2c',
    floorAlt: '#1a253b',
    floorCrack: '#0b101d',
    wallTop: '#04060e',
    wallFace: '#2c3d59',
    wallTrim: '#38bdf8',
    accent: '#67e8f9',
    torchColor: '#a5f3fc',
    ambientTint: 'rgba(10, 26, 48, 0.14)',
    mossColor: '#38bdf8',
    waterOrHazardColor: '#060a14',
    defaultLayout: 'star_deck',
    enemyHpScale: 2.0,
    enemyDmgScale: 1.5,
  },
  {
    floorName: 'Nebula Reactor',
    realm: 3,
    tileStyle: 'nebula',
    floorBase: '#1c1532',
    floorAlt: '#261c42',
    floorCrack: '#100c1f',
    wallTop: '#070412',
    wallFace: '#432d6b',
    wallTrim: '#e879f9',
    accent: '#c084fc',
    torchColor: '#f0abfc',
    ambientTint: 'rgba(42, 12, 68, 0.16)',
    mossColor: '#22d3ee',
    waterOrHazardColor: '#090418',
    defaultLayout: 'void_bridge',
    enemyHpScale: 2.9,
    enemyDmgScale: 1.85,
  },
  {
    floorName: 'Asteroid Foundry',
    realm: 3,
    tileStyle: 'asteroid',
    floorBase: '#1f1d28',
    floorAlt: '#292635',
    floorCrack: '#121018',
    wallTop: '#06050a',
    wallFace: '#473c52',
    wallTrim: '#fb923c',
    accent: '#fbbf24',
    torchColor: '#fde68a',
    ambientTint: 'rgba(30, 18, 22, 0.14)',
    mossColor: '#f97316',
    waterOrHazardColor: '#08060c',
    defaultLayout: 'star_deck',
    enemyHpScale: 3.9,
    enemyDmgScale: 2.15,
  },
  {
    floorName: 'Eclipse Citadel',
    realm: 3,
    tileStyle: 'eclipse',
    floorBase: '#14121d',
    floorAlt: '#1e1a2b',
    floorCrack: '#0a0810',
    wallTop: '#030208',
    wallFace: '#3d2842',
    wallTrim: '#fde047',
    accent: '#f43f5e',
    torchColor: '#fef08a',
    ambientTint: 'rgba(38, 10, 26, 0.16)',
    mossColor: '#fb7185',
    waterOrHazardColor: '#05030b',
    defaultLayout: 'void_bridge',
    enemyHpScale: 5.4,
    enemyDmgScale: 2.6,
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
    description: () => '+13% move speed, faster dash & jetpack recharge',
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
    name: 'Skill Q+',
    kind: 'skill',
    accent: '#38bdf8',
    maxLevel: 5,
    iconKey: 'bolt',
    description: (lvl) => `Boosts hero [Q] skill: +28% power & shorter CD (Lv ${lvl})`,
  },
  {
    id: 'sanctuary_ward',
    name: 'Skill F+',
    kind: 'skill',
    accent: '#34d399',
    maxLevel: 5,
    iconKey: 'shield',
    description: (lvl) => `Boosts hero [F] skill: +5% heal, wider ward & push (Lv ${lvl})`,
  },
  {
    id: 'glacier_core',
    name: 'Skill C+',
    kind: 'skill',
    accent: '#a5f3fc',
    maxLevel: 5,
    iconKey: 'frost',
    description: (lvl) => `Boosts hero [C] skill: +30% power & stronger effect (Lv ${lvl})`,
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

export const REALM_META: Record<1 | 2 | 3, { name: string; subtitle: string; accent: string; bossName: string; physicsNote: string }> = {
  1: {
    name: 'Ember Citadel',
    subtitle: 'Heavy stone keep · Formation AI & Wall-Slams',
    accent: '#fbbf24',
    bossName: 'Citadel Warden',
    physicsNote: 'Snappy footing · Knocking foes into walls deals bonus crunch damage',
  },
  2: {
    name: 'Shattered Wilds',
    subtitle: 'Living biomes · Pack flanking & Terrain Physics',
    accent: '#2dd4bf',
    bossName: 'Primal Leviathan',
    physicsNote: 'Slick reef currents, slowing sands & Spore healers',
  },
  3: {
    name: 'Orbital Rift',
    subtitle: 'Zero-G Space Station · Unlocks Starweaver Hero',
    accent: '#67e8f9',
    bossName: 'Eclipse Sovereign',
    physicsNote: 'Low-G drift · Bowling chain-collisions · Gravity Wells',
  },
};

export const CAMPAIGN_STAGES: StageDef[] = [
  // REALM I: Ember Citadel (Stages 1-18)
  { id: 1, realm: 1, realmStageIndex: 1, name: 'Gatehouse Courtyard', subtitle: 'Slimes & Skeletons', themeFloor: 1, mapLayout: 'courtyard', killGoal: 12, parTimeSec: 55, bonusGold: 35, hpScale: 0.9, dmgScale: 0.9 },
  { id: 2, realm: 1, realmStageIndex: 2, name: 'Torchlit Outer Wall', subtitle: 'Ash Bats join the horde', themeFloor: 1, mapLayout: 'crossroads', killGoal: 16, parTimeSec: 65, bonusGold: 45, hpScale: 1.05, dmgScale: 1.0 },
  { id: 3, realm: 1, realmStageIndex: 3, name: 'Mossy Cloister', subtitle: 'Ember Imps cast firebolts', themeFloor: 2, mapLayout: 'twin_halls', killGoal: 18, parTimeSec: 72, bonusGold: 60, hpScale: 1.25, dmgScale: 1.12 },
  { id: 4, realm: 1, realmStageIndex: 4, name: 'Overgrown Vault', subtitle: 'Volatile Blight Scarabs', themeFloor: 2, mapLayout: 'ring_arena', killGoal: 22, parTimeSec: 80, bonusGold: 75, hpScale: 1.45, dmgScale: 1.22 },
  { id: 5, realm: 1, realmStageIndex: 5, name: 'Ashen Catacombs', subtitle: 'BOSS ROUND · Catacomb Warden', themeFloor: 3, mapLayout: 'crossroads', killGoal: 24, parTimeSec: 95, bonusGold: 130, hpScale: 1.78, dmgScale: 1.4 },
  { id: 6, realm: 1, realmStageIndex: 6, name: 'Bone Ossuary', subtitle: 'Shadow Wraiths blink close', themeFloor: 3, mapLayout: 'gauntlet', killGoal: 26, parTimeSec: 95, bonusGold: 108, hpScale: 1.95, dmgScale: 1.46 },
  { id: 7, realm: 1, realmStageIndex: 7, name: 'Storm Belfry', subtitle: 'Necro Acolytes fire spreads', themeFloor: 4, mapLayout: 'ring_arena', killGoal: 28, parTimeSec: 102, bonusGold: 125, hpScale: 2.25, dmgScale: 1.58 },
  { id: 8, realm: 1, realmStageIndex: 8, name: 'Lightning Spire', subtitle: 'High-voltage ambush', themeFloor: 4, mapLayout: 'courtyard', killGoal: 32, parTimeSec: 110, bonusGold: 145, hpScale: 2.55, dmgScale: 1.7 },
  { id: 9, realm: 1, realmStageIndex: 9, name: 'Frostbound Vault', subtitle: 'Obsidian Golems awaken', themeFloor: 5, mapLayout: 'gauntlet', killGoal: 34, parTimeSec: 118, bonusGold: 165, hpScale: 2.9, dmgScale: 1.84 },
  { id: 10, realm: 1, realmStageIndex: 10, name: 'Glacier Keep', subtitle: 'BOSS ROUND · Glacial Warden', themeFloor: 5, mapLayout: 'twin_halls', killGoal: 36, parTimeSec: 132, bonusGold: 260, hpScale: 3.4, dmgScale: 2.05 },
  { id: 11, realm: 1, realmStageIndex: 11, name: 'Crimson Foundry', subtitle: 'Smelted iron & flame imps', themeFloor: 6, mapLayout: 'crossroads', killGoal: 38, parTimeSec: 130, bonusGold: 215, hpScale: 3.65, dmgScale: 2.12 },
  { id: 12, realm: 1, realmStageIndex: 12, name: 'Molten Anvil', subtitle: 'Armored golems & necromancers', themeFloor: 6, mapLayout: 'ring_arena', killGoal: 40, parTimeSec: 136, bonusGold: 240, hpScale: 4.1, dmgScale: 2.28 },
  { id: 13, realm: 1, realmStageIndex: 13, name: 'Gilded Hall', subtitle: 'Royal sanctum guardians', themeFloor: 7, mapLayout: 'twin_halls', killGoal: 42, parTimeSec: 142, bonusGold: 270, hpScale: 4.55, dmgScale: 2.44 },
  { id: 14, realm: 1, realmStageIndex: 14, name: 'Solar Treasury', subtitle: 'Dense elite knight phalanx', themeFloor: 7, mapLayout: 'courtyard', killGoal: 44, parTimeSec: 148, bonusGold: 300, hpScale: 5.05, dmgScale: 2.6 },
  { id: 15, realm: 1, realmStageIndex: 15, name: 'Void Threshold', subtitle: 'BOSS ROUND · Void Warden', themeFloor: 8, mapLayout: 'gauntlet', killGoal: 46, parTimeSec: 165, bonusGold: 440, hpScale: 5.8, dmgScale: 2.86 },
  { id: 16, realm: 1, realmStageIndex: 16, name: 'Astral Spire', subtitle: 'Eldritch citadel gauntlet', themeFloor: 8, mapLayout: 'crossroads', killGoal: 48, parTimeSec: 162, bonusGold: 380, hpScale: 6.2, dmgScale: 2.95 },
  { id: 17, realm: 1, realmStageIndex: 17, name: 'Sovereign Bastion', subtitle: 'Final ascent before the throne', themeFloor: 7, mapLayout: 'ring_arena', killGoal: 52, parTimeSec: 170, bonusGold: 430, hpScale: 6.9, dmgScale: 3.15 },
  { id: 18, realm: 1, realmStageIndex: 18, name: 'Abyssal Throne', subtitle: 'FINAL BOSS · Supreme Citadel Warden', themeFloor: 8, mapLayout: 'courtyard', killGoal: 56, parTimeSec: 195, bonusGold: 600, hpScale: 7.7, dmgScale: 3.4 },

  // REALM II: Shattered Wilds (Stages 19-36)
  { id: 19, realm: 2, realmStageIndex: 1, name: 'Mirage Oasis', subtitle: 'Dune Scorpions & Tide Jellies', themeFloor: 9, mapLayout: 'oasis_isle', killGoal: 16, parTimeSec: 60, bonusGold: 75, hpScale: 1.15, dmgScale: 1.05 },
  { id: 20, realm: 2, realmStageIndex: 2, name: 'Sunbleached Basin', subtitle: 'BOSS ROUND · Dune Leviathan', themeFloor: 9, mapLayout: 'hex_sanctum', killGoal: 20, parTimeSec: 76, bonusGold: 135, hpScale: 1.4, dmgScale: 1.2 },
  { id: 21, realm: 2, realmStageIndex: 3, name: 'Sandstone Causeway', subtitle: 'Cinder Hounds dash fast', themeFloor: 9, mapLayout: 'spiral_bridge', killGoal: 21, parTimeSec: 75, bonusGold: 105, hpScale: 1.5, dmgScale: 1.26 },
  { id: 22, realm: 2, realmStageIndex: 4, name: 'Azure Tidepools', subtitle: 'Electric Jellyfish bloom', themeFloor: 10, mapLayout: 'spiral_bridge', killGoal: 23, parTimeSec: 82, bonusGold: 120, hpScale: 1.72, dmgScale: 1.36 },
  { id: 23, realm: 2, realmStageIndex: 5, name: 'Pearl Atoll', subtitle: 'Coral Juggernauts charge', themeFloor: 10, mapLayout: 'oasis_isle', killGoal: 25, parTimeSec: 88, bonusGold: 140, hpScale: 1.98, dmgScale: 1.48 },
  { id: 24, realm: 2, realmStageIndex: 6, name: 'Abyssal Reef Wall', subtitle: 'Twin bridge reef ambush', themeFloor: 10, mapLayout: 'twin_bridges', killGoal: 28, parTimeSec: 95, bonusGold: 160, hpScale: 2.25, dmgScale: 1.6 },
  { id: 25, realm: 2, realmStageIndex: 7, name: 'Mossroot Glade', subtitle: 'BOSS ROUND · Elder Leviathan', themeFloor: 11, mapLayout: 'hex_sanctum', killGoal: 30, parTimeSec: 112, bonusGold: 260, hpScale: 2.65, dmgScale: 1.78 },
  { id: 26, realm: 2, realmStageIndex: 8, name: 'Emerald Crossing', subtitle: 'Spore Druids cloud the path', themeFloor: 11, mapLayout: 'twin_bridges', killGoal: 32, parTimeSec: 110, bonusGold: 210, hpScale: 2.88, dmgScale: 1.86 },
  { id: 27, realm: 2, realmStageIndex: 9, name: 'Elderwood Heart', subtitle: 'Treant & Scorpion grove', themeFloor: 11, mapLayout: 'oasis_isle', killGoal: 34, parTimeSec: 116, bonusGold: 235, hpScale: 3.22, dmgScale: 2.0 },
  { id: 28, realm: 2, realmStageIndex: 10, name: 'Bioluminescent Rift', subtitle: 'Glacial Sentinels awaken', themeFloor: 12, mapLayout: 'spiral_bridge', killGoal: 36, parTimeSec: 124, bonusGold: 265, hpScale: 3.6, dmgScale: 2.15 },
  { id: 29, realm: 2, realmStageIndex: 11, name: 'Sporecap Sanctum', subtitle: 'Dense toxic mushroom covens', themeFloor: 12, mapLayout: 'hex_sanctum', killGoal: 38, parTimeSec: 130, bonusGold: 295, hpScale: 4.02, dmgScale: 2.3 },
  { id: 30, realm: 2, realmStageIndex: 12, name: 'Mycelial Depths', subtitle: 'BOSS ROUND · Mycelial Leviathan', themeFloor: 12, mapLayout: 'twin_bridges', killGoal: 40, parTimeSec: 148, bonusGold: 430, hpScale: 4.65, dmgScale: 2.54 },
  { id: 31, realm: 2, realmStageIndex: 13, name: 'Magma Shelf', subtitle: 'Cinder Hound packs prowl', themeFloor: 13, mapLayout: 'oasis_isle', killGoal: 42, parTimeSec: 145, bonusGold: 365, hpScale: 4.98, dmgScale: 2.64 },
  { id: 32, realm: 2, realmStageIndex: 14, name: 'Brimstone Arch', subtitle: 'Lava chasm crossfire', themeFloor: 13, mapLayout: 'spiral_bridge', killGoal: 44, parTimeSec: 152, bonusGold: 405, hpScale: 5.5, dmgScale: 2.82 },
  { id: 33, realm: 2, realmStageIndex: 15, name: 'Caldera Furnace', subtitle: 'Volcanic titans & frost wisps', themeFloor: 13, mapLayout: 'hex_sanctum', killGoal: 46, parTimeSec: 158, bonusGold: 450, hpScale: 6.1, dmgScale: 3.0 },
  { id: 34, realm: 2, realmStageIndex: 16, name: 'Starfall Terrace', subtitle: 'Astral Weavers blink in', themeFloor: 14, mapLayout: 'twin_bridges', killGoal: 48, parTimeSec: 166, bonusGold: 500, hpScale: 6.75, dmgScale: 3.2 },
  { id: 35, realm: 2, realmStageIndex: 17, name: 'Celestial Causeway', subtitle: 'BOSS ROUND · Celestial Leviathan', themeFloor: 14, mapLayout: 'spiral_bridge', killGoal: 52, parTimeSec: 184, bonusGold: 660, hpScale: 7.75, dmgScale: 3.48 },
  { id: 36, realm: 2, realmStageIndex: 18, name: 'Leviathan Crown', subtitle: 'FINAL BOSS · Supreme Primal Leviathan', themeFloor: 14, mapLayout: 'hex_sanctum', killGoal: 56, parTimeSec: 195, bonusGold: 780, hpScale: 8.4, dmgScale: 3.65 },

  // REALM III: Orbital Rift — Space Realm (Stages 37-54)
  { id: 37, realm: 3, realmStageIndex: 1, name: 'Airlock Alpha', subtitle: 'Unlocks Starweaver on Clear!', themeFloor: 15, mapLayout: 'star_deck', killGoal: 16, parTimeSec: 62, bonusGold: 110, hpScale: 1.3, dmgScale: 1.1 },
  { id: 38, realm: 3, realmStageIndex: 2, name: 'Observation Deck', subtitle: 'Orbital Drones flank in rings', themeFloor: 15, mapLayout: 'void_bridge', killGoal: 19, parTimeSec: 70, bonusGold: 130, hpScale: 1.5, dmgScale: 1.2 },
  { id: 39, realm: 3, realmStageIndex: 3, name: 'Gravity Hangar', subtitle: 'Plasma Cores split on death', themeFloor: 15, mapLayout: 'star_deck', killGoal: 22, parTimeSec: 78, bonusGold: 150, hpScale: 1.72, dmgScale: 1.32 },
  { id: 40, realm: 3, realmStageIndex: 4, name: 'Starlight Conduit', subtitle: 'BOSS ROUND · Conduit Sovereign', themeFloor: 16, mapLayout: 'void_bridge', killGoal: 24, parTimeSec: 94, bonusGold: 240, hpScale: 2.08, dmgScale: 1.5 },
  { id: 41, realm: 3, realmStageIndex: 5, name: 'Violet Reactor', subtitle: 'Dual gravity wells warp shots', themeFloor: 16, mapLayout: 'star_deck', killGoal: 26, parTimeSec: 92, bonusGold: 200, hpScale: 2.26, dmgScale: 1.56 },
  { id: 42, realm: 3, realmStageIndex: 6, name: 'Ion Catwalk', subtitle: 'Solar Turrets sweep beams', themeFloor: 16, mapLayout: 'void_bridge', killGoal: 28, parTimeSec: 98, bonusGold: 225, hpScale: 2.58, dmgScale: 1.7 },
  { id: 43, realm: 3, realmStageIndex: 7, name: 'Meteor Quarry', subtitle: 'Hull Breakers bounce off walls', themeFloor: 17, mapLayout: 'star_deck', killGoal: 30, parTimeSec: 106, bonusGold: 255, hpScale: 2.94, dmgScale: 1.84 },
  { id: 44, realm: 3, realmStageIndex: 8, name: 'Crater Smelter', subtitle: 'Solar flares ignite the deck', themeFloor: 17, mapLayout: 'void_bridge', killGoal: 32, parTimeSec: 112, bonusGold: 290, hpScale: 3.35, dmgScale: 1.98 },
  { id: 45, realm: 3, realmStageIndex: 9, name: 'Debris Belt 09', subtitle: 'BOSS ROUND · Debris Sovereign', themeFloor: 17, mapLayout: 'star_deck', killGoal: 34, parTimeSec: 128, bonusGold: 420, hpScale: 3.95, dmgScale: 2.2 },
  { id: 46, realm: 3, realmStageIndex: 10, name: 'Nebula Sanctum', subtitle: 'Stalker & Plasma Core surge', themeFloor: 16, mapLayout: 'void_bridge', killGoal: 36, parTimeSec: 126, bonusGold: 360, hpScale: 4.3, dmgScale: 2.28 },
  { id: 47, realm: 3, realmStageIndex: 11, name: 'Pulsar Array', subtitle: 'Synchronized drone crossfire', themeFloor: 15, mapLayout: 'star_deck', killGoal: 38, parTimeSec: 132, bonusGold: 400, hpScale: 4.85, dmgScale: 2.45 },
  { id: 48, realm: 3, realmStageIndex: 12, name: 'Event Horizon Gate', subtitle: 'Hull Breakers guard the core', themeFloor: 18, mapLayout: 'void_bridge', killGoal: 40, parTimeSec: 140, bonusGold: 445, hpScale: 5.45, dmgScale: 2.64 },
  { id: 49, realm: 3, realmStageIndex: 13, name: 'Solar Crown Dock', subtitle: 'Overheated flare corridors', themeFloor: 17, mapLayout: 'star_deck', killGoal: 42, parTimeSec: 148, bonusGold: 490, hpScale: 6.1, dmgScale: 2.84 },
  { id: 50, realm: 3, realmStageIndex: 14, name: 'Singularity Bridge', subtitle: 'BOSS ROUND · Singularity Sovereign', themeFloor: 18, mapLayout: 'void_bridge', killGoal: 44, parTimeSec: 164, bonusGold: 680, hpScale: 7.05, dmgScale: 3.12 },
  { id: 51, realm: 3, realmStageIndex: 15, name: 'Corona Spire', subtitle: 'Triple turret star barrage', themeFloor: 18, mapLayout: 'star_deck', killGoal: 46, parTimeSec: 160, bonusGold: 600, hpScale: 7.55, dmgScale: 3.24 },
  { id: 52, realm: 3, realmStageIndex: 16, name: 'Dark Matter Vault', subtitle: 'Splitting plasma swarm', themeFloor: 16, mapLayout: 'void_bridge', killGoal: 48, parTimeSec: 168, bonusGold: 660, hpScale: 8.35, dmgScale: 3.45 },
  { id: 53, realm: 3, realmStageIndex: 17, name: 'Eclipse Threshold', subtitle: 'Royal cosmic vanguard', themeFloor: 18, mapLayout: 'star_deck', killGoal: 52, parTimeSec: 178, bonusGold: 740, hpScale: 9.2, dmgScale: 3.68 },
  { id: 54, realm: 3, realmStageIndex: 18, name: 'Throne of the Eclipse', subtitle: 'FINAL BOSS · Supreme Eclipse Sovereign', themeFloor: 18, mapLayout: 'void_bridge', killGoal: 56, parTimeSec: 200, bonusGold: 1020, hpScale: 10.2, dmgScale: 3.95 },
];

export function isStageUnlocked(meta: MetaProgression, stageId: number): boolean {
  const def = getStageDef(stageId);
  if (def.realm === 3) {
    return stageId <= Math.max(37, meta.realm3UnlockedStage || 37);
  }
  if (def.realm === 2) {
    return stageId <= Math.max(19, meta.realm2UnlockedStage || 19);
  }
  return stageId <= Math.max(1, meta.unlockedStage || 1);
}

export function isHeroUnlocked(meta: MetaProgression, id: HeroClassId): boolean {
  if (id !== 'starweaver') return true;
  if (meta.unlockedHeroes?.includes('starweaver')) return true;
  if ((meta.realm3UnlockedStage || 37) >= 38) return true;
  if (getTotalStars(meta.stageStars) >= 18) return true;
  return false;
}

export function getStageDef(id: number): StageDef {
  return CAMPAIGN_STAGES.find((s) => s.id === id) ?? CAMPAIGN_STAGES[0];
}

export function getTotalStars(stageStars: Record<number, number>): number {
  return Object.values(stageStars).reduce((sum, n) => sum + Math.min(3, Math.max(0, n)), 0);
}

export function emptyBountyProgress(): BountyProgress {
  return { kills: 0, runs: 0, bosses: 0, stages: 0, duelWins: 0 };
}

export function getTodayDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(now = new Date()): string {
  const prev = new Date(now.getTime() - 86400000);
  return getTodayDateKey(prev);
}

export function getCurrentWeekKey(now = new Date()): string {
  const tmp = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const day = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((tmp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function defaultMeta(): MetaProgression {
  const today = getTodayDateKey();
  const week = getCurrentWeekKey();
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
    realm2UnlockedStage: 19,
    realm3UnlockedStage: 37,
    unlockedHeroes: ['vanguard', 'arcanist', 'ranger', 'shadowblade', 'paladin', 'pyromancer'],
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
      starweaver: 1,
    },
    claimedAchievements: [],
    relicInventory: [],
    equippedRelics: { weapon: null, ring: null, amulet: null },
    dailyStreak: 0,
    lastDailyClaimDate: '',
    dailyChallengeBestDate: '',
    dailyChallengeBestScore: 0,
    dailyBountyDate: today,
    dailyBountyProgress: emptyBountyProgress(),
    claimedDailyBounties: [],
    weeklyBountyWeek: week,
    weeklyBountyProgress: emptyBountyProgress(),
    claimedWeeklyBounties: [],
    prestigeLevel: 0,
    classMasteryXp: {
      vanguard: 0,
      arcanist: 0,
      ranger: 0,
      shadowblade: 0,
      paladin: 0,
      pyromancer: 0,
      starweaver: 0,
    },
    duelElo: 1000,
    duelWins: 0,
    duelLosses: 0,
    duelStreak: 0,
    bestDuelStreak: 0,
    codexKills: {},
    codexClaimed: [],
    boosterCharges: emptyBoosterCharges(),
    activeBoosters: [],
    dailyDealDate: today,
    boughtDailyDeals: [],
  };
}

export function emptyBoosterCharges(): Record<ShopBoosterId, number> {
  return {
    gold_tonic: 0,
    xp_surge: 0,
    shield_cell: 0,
    revive_feather: 0,
    skill_core: 0,
  };
}

export const SHOP_BOOSTERS: ShopBoosterDef[] = [
  {
    id: 'gold_tonic',
    name: 'Midas Tonic',
    shortLabel: '+50% Gold',
    description: '+50% Gold & Stellar Credits earned for 1 run',
    cost: 65,
    accent: '#fbbf24',
    maxStack: 10,
  },
  {
    id: 'xp_surge',
    name: 'XP Surge Cell',
    shortLabel: '+50% XP',
    description: '+50% XP gain to level up faster for 1 run',
    cost: 60,
    accent: '#38bdf8',
    maxStack: 10,
  },
  {
    id: 'shield_cell',
    name: 'Aegis Shield',
    shortLabel: '+65 Shield',
    description: 'Start run with a 65 HP absorbable energy shield',
    cost: 80,
    accent: '#67e8f9',
    maxStack: 10,
  },
  {
    id: 'skill_core',
    name: 'Overcharge Core',
    shortLabel: '+1 Skill Pt',
    description: 'Begin the run with +1 Skill Boost point ready',
    cost: 95,
    accent: '#c084fc',
    maxStack: 10,
  },
  {
    id: 'revive_feather',
    name: 'Phoenix Core',
    shortLabel: '1x Revive',
    description: 'Auto-revive once at 50% HP with shockwave',
    cost: 150,
    accent: '#fb7185',
    maxStack: 5,
  },
];

export function getDailyShopDeals(dateKey = getTodayDateKey()): DailyDealDef[] {
  let seed = 0;
  for (let i = 0; i < dateKey.length; i++) {
    seed = (seed * 31 + dateKey.charCodeAt(i)) % 100000;
  }
  const bundleCost = 145 + (seed % 3) * 15;
  const relicCost = 240 + ((seed >> 2) % 3) * 20;
  const creditCost = 110;
  return [
    {
      id: 'deal_relic',
      title: 'Smuggled Epic Relic',
      subtitle: 'Guaranteed Epic Relic (22% Mythic chance)',
      kind: 'epic_relic',
      originalCost: 380,
      cost: relicCost,
      accent: '#c084fc',
    },
    {
      id: 'deal_bundle',
      title: 'Pilot Starter Pack',
      subtitle: '1x Midas Tonic · 1x Aegis Shield · 1x XP Surge',
      kind: 'booster_bundle',
      originalCost: 205,
      cost: bundleCost,
      accent: '#67e8f9',
    },
    {
      id: 'deal_credits',
      title: 'Reserve Bounty Crate',
      subtitle: '2x Overcharge Core · 1x Phoenix Core',
      kind: 'credit_crate',
      originalCost: 340,
      cost: creditCost,
      accent: '#fbbf24',
    },
  ];
}

export function normalizeBountyRollovers(meta: MetaProgression): MetaProgression {
  const today = getTodayDateKey();
  const week = getCurrentWeekKey();
  let changed = false;
  let next = meta;
  if (meta.dailyBountyDate !== today) {
    next = {
      ...next,
      dailyBountyDate: today,
      dailyBountyProgress: emptyBountyProgress(),
      claimedDailyBounties: [],
    };
    changed = true;
  }
  if (meta.weeklyBountyWeek !== week) {
    next = {
      ...next,
      weeklyBountyWeek: week,
      weeklyBountyProgress: emptyBountyProgress(),
      claimedWeeklyBounties: [],
    };
    changed = true;
  }
  if (meta.dailyChallengeBestDate && meta.dailyChallengeBestDate !== today) {
    next = {
      ...next,
      dailyChallengeBestDate: today,
      dailyChallengeBestScore: 0,
    };
    changed = true;
  }
  if (meta.dailyDealDate !== today) {
    next = {
      ...next,
      dailyDealDate: today,
      boughtDailyDeals: [],
    };
    changed = true;
  }
  return changed ? next : meta;
}

export function loadMeta(): MetaProgression {
  if (typeof window === 'undefined') return defaultMeta();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultMeta();
    const parsed = JSON.parse(raw) as Partial<MetaProgression>;
    const base = defaultMeta();
    const loaded: MetaProgression = {
      ...base,
      ...parsed,
      mutators: { ...base.mutators, ...(parsed.mutators ?? {}) },
      unlockedSkins: Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0 ? parsed.unlockedSkins : ['classic'],
      campRanks: { ...base.campRanks, ...(parsed.campRanks ?? {}) },
      classBestFloor: { ...base.classBestFloor, ...(parsed.classBestFloor ?? {}) },
      stageStars: { ...(parsed.stageStars ?? {}) },
      claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
      relicInventory: Array.isArray(parsed.relicInventory) ? parsed.relicInventory.slice(0, 36) : [],
      equippedRelics: { ...base.equippedRelics, ...(parsed.equippedRelics ?? {}) },
      dailyBountyProgress: { ...base.dailyBountyProgress, ...(parsed.dailyBountyProgress ?? {}) },
      claimedDailyBounties: Array.isArray(parsed.claimedDailyBounties) ? parsed.claimedDailyBounties : [],
      weeklyBountyProgress: { ...base.weeklyBountyProgress, ...(parsed.weeklyBountyProgress ?? {}) },
      claimedWeeklyBounties: Array.isArray(parsed.claimedWeeklyBounties) ? parsed.claimedWeeklyBounties : [],
      classMasteryXp: { ...base.classMasteryXp, ...(parsed.classMasteryXp ?? {}) },
      realm2UnlockedStage: Math.max(19, Math.min(36, Math.floor(Number(parsed.realm2UnlockedStage) || 19))),
      realm3UnlockedStage: Math.max(37, Math.min(54, Math.floor(Number(parsed.realm3UnlockedStage) || 37))),
      unlockedHeroes: Array.isArray(parsed.unlockedHeroes)
        ? Array.from(new Set([...base.unlockedHeroes, ...parsed.unlockedHeroes]))
        : [...base.unlockedHeroes],
      duelElo: Math.max(800, Number(parsed.duelElo) || 1000),
      codexKills: parsed.codexKills && typeof parsed.codexKills === 'object' ? { ...parsed.codexKills } : {},
      codexClaimed: Array.isArray(parsed.codexClaimed) ? parsed.codexClaimed : [],
      boosterCharges: { ...emptyBoosterCharges(), ...(parsed.boosterCharges ?? {}) },
      activeBoosters: Array.isArray(parsed.activeBoosters)
        ? Array.from(new Set(parsed.activeBoosters)).filter((id): id is ShopBoosterId =>
            ['gold_tonic', 'xp_surge', 'shield_cell', 'revive_feather', 'skill_core'].includes(id)
          )
        : [],
      dailyDealDate: typeof parsed.dailyDealDate === 'string' ? parsed.dailyDealDate : base.dailyDealDate,
      boughtDailyDeals: Array.isArray(parsed.boughtDailyDeals) ? parsed.boughtDailyDeals : [],
    };
    return normalizeBountyRollovers(loaded);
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

export function isCampMaxed(ranks: Record<CampUpgradeDef['id'], number>): boolean {
  return CAMP_UPGRADES.every((def) => (ranks[def.id] ?? 0) >= def.maxRank);
}

// ---------- Relics & Blacksmith Forge (#1) ----------

export const RELIC_RARITY_META: Record<
  RelicRarity,
  { label: string; color: string; bg: string; border: string; salvageGold: number; upgradeBase: number }
> = {
  common: { label: 'Common', color: '#cbd5e1', bg: '#182030', border: '#475569', salvageGold: 30, upgradeBase: 45 },
  rare: { label: 'Rare', color: '#38bdf8', bg: '#122438', border: '#0284c7', salvageGold: 75, upgradeBase: 90 },
  epic: { label: 'Epic', color: '#c084fc', bg: '#221536', border: '#9333ea', salvageGold: 165, upgradeBase: 160 },
  mythic: { label: 'Mythic', color: '#fbbf24', bg: '#2b1e0e', border: '#f59e0b', salvageGold: 360, upgradeBase: 280 },
};

const RELIC_PREFIXES: Record<RelicRarity, string[]> = {
  common: ['Iron', 'Worn', 'Soldier', 'Slate'],
  rare: ['Runed', 'Storm', 'Glacier', 'Vanguard'],
  epic: ['Crimson', 'Astral', 'Soulbound', 'Dread'],
  mythic: ['Emberfall', 'Sovereign', 'Abyssal', 'Radiant'],
};

const RELIC_NOUNS: Record<RelicSlot, string[]> = {
  weapon: ['Edge', 'Fang', 'Cleaver', 'Focus'],
  ring: ['Signet', 'Loop', 'Band', 'Coil'],
  amulet: ['Talisman', 'Crest', 'Locket', 'Relic'],
};

const AFFIX_POOL: RelicAffixStat[] = ['damagePct', 'maxHp', 'critPct', 'speedPct', 'armor', 'goldPct', 'cooldownPct', 'regen'];

function rollAffixValue(stat: RelicAffixStat, rarity: RelicRarity): number {
  const mult = rarity === 'common' ? 1 : rarity === 'rare' ? 1.55 : rarity === 'epic' ? 2.25 : 3.2;
  const jitter = 0.85 + Math.random() * 0.35;
  switch (stat) {
    case 'damagePct':
      return Math.max(4, Math.round(6 * mult * jitter));
    case 'maxHp':
      return Math.max(10, Math.round(14 * mult * jitter));
    case 'critPct':
      return Math.max(2, Math.round(3 * mult * jitter));
    case 'speedPct':
      return Math.max(3, Math.round(4 * mult * jitter));
    case 'armor':
      return Math.max(1, Math.round(1.2 * mult * jitter));
    case 'goldPct':
      return Math.max(6, Math.round(9 * mult * jitter));
    case 'cooldownPct':
      return Math.max(3, Math.round(4 * mult * jitter));
    case 'regen':
      return Number(Math.max(0.4, 0.5 * mult * jitter).toFixed(1));
  }
}

export function rollRelicItem(rarity?: RelicRarity, forcedSlot?: RelicSlot): RelicItem {
  const chosenRarity: RelicRarity =
    rarity ??
    (() => {
      const r = Math.random();
      if (r < 0.06) return 'mythic';
      if (r < 0.24) return 'epic';
      if (r < 0.58) return 'rare';
      return 'common';
    })();

  const slots: RelicSlot[] = ['weapon', 'ring', 'amulet'];
  const slot = forcedSlot ?? slots[Math.floor(Math.random() * slots.length)];
  const affixCount = chosenRarity === 'common' ? 1 : chosenRarity === 'rare' ? 2 : chosenRarity === 'epic' ? 3 : 4;
  const shuffledStats = [...AFFIX_POOL].sort(() => Math.random() - 0.5).slice(0, affixCount);
  const affixes: RelicAffix[] = shuffledStats.map((stat) => ({
    stat,
    value: rollAffixValue(stat, chosenRarity),
  }));

  const prefixes = RELIC_PREFIXES[chosenRarity];
  const nouns = RELIC_NOUNS[slot];
  const name = `${prefixes[Math.floor(Math.random() * prefixes.length)]} ${nouns[Math.floor(Math.random() * nouns.length)]}`;

  return {
    id: `rel_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    slot,
    rarity: chosenRarity,
    level: 1,
    affixes,
  };
}

export function formatRelicAffix(affix: RelicAffix, level: number): string {
  const scale = 1 + (Math.max(1, level) - 1) * 0.25;
  const raw = affix.value * scale;
  const val = affix.stat === 'regen' ? Number(raw.toFixed(1)) : Math.round(raw);
  switch (affix.stat) {
    case 'damagePct':
      return `+${val}% Damage`;
    case 'maxHp':
      return `+${val} Max HP`;
    case 'critPct':
      return `+${val}% Crit Chance`;
    case 'speedPct':
      return `+${val}% Move Speed`;
    case 'armor':
      return `+${val} Armor`;
    case 'goldPct':
      return `+${val}% Gold Gain`;
    case 'cooldownPct':
      return `-${val}% Skill Cooldown`;
    case 'regen':
      return `+${val} HP/s Regen`;
  }
}

export function computeEquippedRelicBonuses(meta: MetaProgression): Record<RelicAffixStat, number> {
  const totals: Record<RelicAffixStat, number> = {
    damagePct: 0,
    maxHp: 0,
    critPct: 0,
    speedPct: 0,
    armor: 0,
    goldPct: 0,
    cooldownPct: 0,
    regen: 0,
  };
  const slots: RelicSlot[] = ['weapon', 'ring', 'amulet'];
  for (const slot of slots) {
    const id = meta.equippedRelics[slot];
    if (!id) continue;
    const item = meta.relicInventory.find((r) => r.id === id);
    if (!item) continue;
    const scale = 1 + (Math.max(1, item.level) - 1) * 0.25;
    for (const af of item.affixes) {
      totals[af.stat] += af.value * scale;
    }
  }
  return totals;
}

export function getRelicUpgradeCost(item: RelicItem): number {
  const meta = RELIC_RARITY_META[item.rarity];
  return meta.upgradeBase * item.level;
}

// ---------- Daily Login Streak, Bounties & Seeded Daily Challenge (#2) ----------

function hashStr(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export const DAILY_STREAK_REWARDS: Array<{ day: number; gold: number; relic?: RelicRarity; label: string }> = [
  { day: 1, gold: 80, label: '+80g' },
  { day: 2, gold: 120, label: '+120g' },
  { day: 3, gold: 150, relic: 'rare', label: '+150g + Rare Relic' },
  { day: 4, gold: 210, label: '+210g' },
  { day: 5, gold: 260, relic: 'epic', label: '+260g + Epic Relic' },
  { day: 6, gold: 340, label: '+340g' },
  { day: 7, gold: 550, relic: 'mythic', label: '+550g + Mythic Relic' },
];

export function canClaimDailyStreak(meta: MetaProgression): boolean {
  return meta.lastDailyClaimDate !== getTodayDateKey();
}

export function getNextDailyStreakDay(meta: MetaProgression): number {
  const today = getTodayDateKey();
  if (meta.lastDailyClaimDate === today) return Math.max(1, meta.dailyStreak);
  const yesterday = getYesterdayDateKey();
  if (meta.lastDailyClaimDate === yesterday) {
    return (meta.dailyStreak % 7) + 1;
  }
  return 1;
}

const DAILY_TITLES = [
  'Ashen Siege',
  'Frostbite Surge',
  'Void Gauntlet',
  'Crimson Reckoning',
  'Thunder Spire',
  'Gilded Trial',
];

export function getDailyChallengeDef(dateKey = getTodayDateKey()): DailyChallengeDef {
  const h = hashStr(`daily_${dateKey}`);
  const diffs: DifficultyId[] = ['veteran', 'nightmare', 'torment'];
  const mapTheme = (h % FLOOR_THEMES.length) + 1;
  const difficulty = diffs[Math.floor(h / 7) % diffs.length];
  const mutIdx = Math.floor(h / 13) % 3;
  return {
    dateKey,
    title: DAILY_TITLES[h % DAILY_TITLES.length],
    mapTheme,
    difficulty,
    mutators: {
      glassCannon: mutIdx === 0 || mutIdx === 2,
      swarmFrenzy: mutIdx === 0 || mutIdx === 1,
      turboArena: mutIdx === 1 || mutIdx === 2,
    },
    seed: (h % 900000) + 10000,
  };
}

export function getDailyBounties(dateKey = getTodayDateKey()): BountyDef[] {
  const h = hashStr(`bounties_${dateKey}`);
  const variants: BountyDef[] = [
    { id: 'd_slayer', title: 'Citadel Slayer', metric: 'kills', target: 45 + (h % 4) * 15, rewardGold: 135 },
    { id: 'd_warden', title: 'Warden Hunter', metric: 'bosses', target: 2 + (h % 2), rewardGold: 165, rewardRelicRarity: 'rare' },
    { id: 'd_stages', title: 'Ascend Floors', metric: 'stages', target: 3, rewardGold: 150 },
    { id: 'd_duel', title: 'Arena Victor', metric: 'duelWins', target: 1 + (h % 2), rewardGold: 190, rewardRelicRarity: 'rare' },
    { id: 'd_runs', title: 'Battle Hardened', metric: 'runs', target: 3, rewardGold: 120 },
  ];
  const pick1 = variants[h % variants.length];
  const pick2 = variants[(h + 2) % variants.length];
  const pick3 = variants[(h + 3) % variants.length];
  return [pick1, pick2, pick3];
}

export function getWeeklyBounties(weekKey = getCurrentWeekKey()): BountyDef[] {
  const h = hashStr(`weekly_${weekKey}`);
  return [
    {
      id: 'w_mass_slayer',
      title: 'Weekly Reaper',
      metric: 'kills',
      target: 350 + (h % 3) * 100,
      rewardGold: 420,
      rewardRelicRarity: 'epic',
    },
    {
      id: 'w_duelist',
      title: 'Weekly Gladiator',
      metric: 'duelWins',
      target: 5,
      rewardGold: 520,
      rewardRelicRarity: 'mythic',
    },
  ];
}

// ---------- Hero Mastery & Camp Ascension Prestige (#4) ----------

export function getMasteryInfo(xp: number): { level: number; intoLevel: number; neededForNext: number } {
  let rem = Math.max(0, Math.floor(xp || 0));
  let level = 1;
  while (level < 20) {
    const req = 80 + level * 55;
    if (rem < req) {
      return { level, intoLevel: rem, neededForNext: req };
    }
    rem -= req;
    level += 1;
  }
  return { level: 20, intoLevel: 1, neededForNext: 1 };
}

export function getDuelRankInfo(elo: number): {
  tier: string;
  color: string;
  nextTierElo: number;
} {
  if (elo >= 1700) return { tier: 'Mythic', color: '#fde047', nextTierElo: 2000 };
  if (elo >= 1450) return { tier: 'Platinum', color: '#38bdf8', nextTierElo: 1700 };
  if (elo >= 1250) return { tier: 'Gold', color: '#fbbf24', nextTierElo: 1450 };
  if (elo >= 1100) return { tier: 'Silver', color: '#e2e8f0', nextTierElo: 1250 };
  if (elo >= 950) return { tier: 'Bronze', color: '#fb923c', nextTierElo: 1100 };
  return { tier: 'Iron', color: '#94a3b8', nextTierElo: 950 };
}

export function checkMilestoneSkinUnlocks(meta: MetaProgression): HeroSkinId[] {
  const newlyUnlocked: HeroSkinId[] = [];
  if (
    !meta.unlockedSkins.includes('abyssal') &&
    (meta.bestFloor >= 12 || meta.prestigeLevel >= 1)
  ) {
    meta.unlockedSkins.push('abyssal');
    newlyUnlocked.push('abyssal');
  }
  if (
    !meta.unlockedSkins.includes('champion') &&
    (meta.duelWins >= 5 || meta.duelElo >= 1250 || (meta.stageStars[18] ?? 0) >= 1)
  ) {
    meta.unlockedSkins.push('champion');
    newlyUnlocked.push('champion');
  }
  return newlyUnlocked;
}

// ---------- Bestiary / Enemy Codex (#6) ----------

export const CODEX_ENTRIES: import('./types').CodexEntryDef[] = [
  // Realm I: Ember Citadel (10)
  { kind: 'slime', name: 'Cinder Slime', realm: 1, role: 'Swarm', biome: 'Outer Courtyard', accent: '#34d399', weakness: 'Burn / Wide Cleave', lore: 'Gelatinous scavenger oozing from damp courtyard drains.', goal1: 15, reward1: 40, goal2: 60, reward2: 110 },
  { kind: 'skeleton', name: 'Crypt Soldier', realm: 1, role: 'Swarm', biome: 'Outer Courtyard', accent: '#cbd5e1', weakness: 'Knockback / Frost', lore: 'Reanimated watchman marching tirelessly along the stone walls.', goal1: 15, reward1: 45, goal2: 60, reward2: 120 },
  { kind: 'bat', name: 'Belfry Bat', realm: 1, role: 'Swarm', biome: 'Storm Belfry', accent: '#a78bfa', weakness: 'Lightning / Bow', lore: 'Swift shriekers that swoop in packs from shadowed rafters.', goal1: 15, reward1: 45, goal2: 60, reward2: 120 },
  { kind: 'imp', name: 'Ash Imp', realm: 1, role: 'Ranged', biome: 'Ashen Catacombs', accent: '#fb7185', weakness: 'Dash Close / Crit', lore: 'Cackling fire-slinger hurling glowing cinder orbs from afar.', goal1: 10, reward1: 55, goal2: 40, reward2: 140 },
  { kind: 'knight', name: 'Iron Vanguard', realm: 1, role: 'Bruiser', biome: 'Gilded Sanctum', accent: '#94a3b8', weakness: 'Magic / Shatter', lore: 'Shield-wall sentinel guarding ranged allies in Realm I.', goal1: 10, reward1: 60, goal2: 40, reward2: 155 },
  { kind: 'wraith', name: 'Frost Wraith', realm: 1, role: 'Assassin', biome: 'Frostbound Vault', accent: '#38bdf8', weakness: 'Burn / High DPS', lore: 'Lunging phantom that freezes the air before blinking forward.', goal1: 8, reward1: 65, goal2: 30, reward2: 165 },
  { kind: 'golem', name: 'Obsidian Golem', realm: 1, role: 'Bruiser', biome: 'Crimson Foundry', accent: '#fb923c', weakness: 'Wall-Slam / Frost', lore: 'Molten stone colossus whose ground slam rattles the floor.', goal1: 6, reward1: 75, goal2: 24, reward2: 185 },
  { kind: 'necro', name: 'Void Cultist', realm: 1, role: 'Ranged', biome: 'Void Citadel', accent: '#c084fc', weakness: 'Focus Fire / Dash', lore: 'Chants forbidden runes behind a wall of Iron Vanguards.', goal1: 8, reward1: 70, goal2: 30, reward2: 175 },
  { kind: 'bomber', name: 'Blight Scarab', realm: 1, role: 'Assassin', biome: 'Ashen Catacombs', accent: '#f97316', weakness: 'Ranged Pop', lore: 'Scurries recklessly before detonating in a scorching blast.', goal1: 8, reward1: 65, goal2: 30, reward2: 165 },
  { kind: 'warden', name: 'Citadel Warden', realm: 1, role: 'Boss', biome: 'Ember Citadel', accent: '#f43f5e', weakness: 'Phase 2 Dodge Rings', lore: 'Crowned tyrant of Realm I. Enrages at half HP with radial volleys.', goal1: 1, reward1: 120, goal2: 5, reward2: 320 },

  // Realm II: Shattered Wilds (9)
  { kind: 'scorpion', name: 'Dune Scorpion', realm: 2, role: 'Assassin', biome: 'Sunscorched Dunes', accent: '#fbbf24', weakness: 'Frost / Knockback', lore: 'Flanks in packs before striking sharply with desert venom.', goal1: 12, reward1: 55, goal2: 45, reward2: 145 },
  { kind: 'jelly', name: 'Tide Jelly', realm: 2, role: 'Ranged', biome: 'Sunken Coral Reef', accent: '#22d3ee', weakness: 'Lightning Conduct', lore: 'Bioluminescent drifter pulsing electric seafoam bolts.', goal1: 10, reward1: 60, goal2: 40, reward2: 155 },
  { kind: 'treant', name: 'Thorn Treant', realm: 2, role: 'Bruiser', biome: 'Verdant Canopy', accent: '#4ade80', weakness: 'Burn / Toxic Flare', lore: 'Ancient guardian smashing roots across the forest floor.', goal1: 6, reward1: 80, goal2: 24, reward2: 190 },
  { kind: 'sporemage', name: 'Spore Mystic', realm: 2, role: 'Ranged', biome: 'Fungal Grotto', accent: '#e879f9', weakness: 'Burst Focus', lore: 'Heals nearby wilds beasts while lobbing toxic spore orbs.', goal1: 8, reward1: 75, goal2: 30, reward2: 180 },
  { kind: 'magma_hound', name: 'Magma Hound', realm: 2, role: 'Assassin', biome: 'Obsidian Caldera', accent: '#f97316', weakness: 'Thermal Shatter', lore: 'Blazing pack-runner flanking swiftly around your sides.', goal1: 10, reward1: 70, goal2: 35, reward2: 175 },
  { kind: 'frost_wisp', name: 'Astral Wisp', realm: 2, role: 'Ranged', biome: 'Astral Skybridge', accent: '#7dd3fc', weakness: 'Thermal Shatter', lore: 'Crystalline lantern spirit firing chilled starlight shards.', goal1: 10, reward1: 65, goal2: 35, reward2: 165 },
  { kind: 'beetle_tank', name: 'Carapace Titan', realm: 2, role: 'Bruiser', biome: 'Sunscorched Dunes', accent: '#2dd4bf', weakness: 'Side-step Charge', lore: 'Armored scarab hulk that charges down entire corridors.', goal1: 6, reward1: 85, goal2: 24, reward2: 205 },
  { kind: 'seraph', name: 'Solar Seraph', realm: 2, role: 'Ranged', biome: 'Astral Skybridge', accent: '#fde047', weakness: 'Shock / Burst', lore: 'Radiant winged sentinel raining golden spears from above.', goal1: 8, reward1: 80, goal2: 28, reward2: 195 },
  { kind: 'dreadlord', name: 'Primal Leviathan', realm: 2, role: 'Boss', biome: 'Shattered Wilds', accent: '#2dd4bf', weakness: 'Phase 2 Sidestep', lore: 'Sovereign apex titan of Realm II wielding tidal shockwaves.', goal1: 1, reward1: 160, goal2: 5, reward2: 400 },

  // Realm III: Orbital Rift — Space (6)
  { kind: 'drone', name: 'Orbital Drone', realm: 3, role: 'Ranged', biome: 'Docking Bay Alpha', accent: '#38bdf8', weakness: 'Bowling Collisions', lore: 'Sleek sentry drone that orbits your ship firing cross-lasers.', goal1: 12, reward1: 65, goal2: 45, reward2: 165 },
  { kind: 'rift_stalker', name: 'Rift Stalker', realm: 3, role: 'Assassin', biome: 'Nebula Reactor', accent: '#e879f9', weakness: 'AoE / Freeze', lore: 'Phase-blinks directly behind your drift vector with void blades.', goal1: 8, reward1: 80, goal2: 30, reward2: 200 },
  { kind: 'hull_breaker', name: 'Hull Breaker', realm: 3, role: 'Bruiser', biome: 'Asteroid Foundry', accent: '#fb923c', weakness: 'Gravity Well / Dodge', lore: 'Thruster mech that boost-charges and ricochets off bulkheads.', goal1: 6, reward1: 95, goal2: 24, reward2: 230 },
  { kind: 'plasma_core', name: 'Plasma Core', realm: 3, role: 'Swarm', biome: 'Nebula Reactor', accent: '#67e8f9', weakness: 'Shock Conduct', lore: 'Unstable orb that splits into two orbiting drones on death!', goal1: 10, reward1: 75, goal2: 36, reward2: 190 },
  { kind: 'solar_turret', name: 'Solar Turret', realm: 3, role: 'Ranged', biome: 'Asteroid Foundry', accent: '#fde047', weakness: 'Rush Close', lore: 'Floating beacon firing synchronized solar tri-beams.', goal1: 8, reward1: 85, goal2: 28, reward2: 215 },
  { kind: 'star_eater', name: 'Eclipse Sovereign', realm: 3, role: 'Boss', biome: 'Eclipse Citadel', accent: '#e879f9', weakness: 'Dodge Gravity Rings', lore: 'Apex singularity titan of Realm III. Bends space around it.', goal1: 1, reward1: 220, goal2: 5, reward2: 520 },

  // Special Event (1)
  { kind: 'loot_goblin', name: 'Treasure Goblin', realm: 'event', role: 'Event', biome: 'All Realms', accent: '#fde047', weakness: 'Slow / Dash Chase', lore: 'Greedy runner dropping gold coins—catch it before it escapes!', goal1: 1, reward1: 100, goal2: 5, reward2: 280 },
];

export function countClaimableCodexRewards(meta: MetaProgression): number {
  let count = 0;
  for (const e of CODEX_ENTRIES) {
    const kills = meta.codexKills?.[e.kind] ?? 0;
    if (kills >= e.goal1 && !(meta.codexClaimed ?? []).includes(`${e.kind}_1`)) count++;
    if (kills >= e.goal2 && !(meta.codexClaimed ?? []).includes(`${e.kind}_2`)) count++;
  }
  return count;
}


