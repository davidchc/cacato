export type GameScreen =
  | 'LOADING'
  | 'MENU'
  | 'LEVELS'
  | 'CUSTOMIZE'
  | 'ACHIEVEMENTS'
  | 'SETTINGS'
  | 'PLAYING'
  | 'ENDING_PARTY';

export type PlayState =
  | 'IDLE'
  | 'DIALOGUE'
  | 'RUNNING'
  | 'PAUSED'
  | 'LEVEL_COMPLETE'
  | 'GAME_OVER';

export type DifficultyId = 'easy' | 'normal' | 'challenging';

export type GraphicsQuality = 'low' | 'balanced' | 'high';

export type PositiveItemType =
  | 'banana'
  | 'bunch'
  | 'golden'
  | 'heart'
  | 'shield'
  | 'clock'
  | 'basket';

export type NegativeItemType =
  | 'coconut'
  | 'peel'
  | 'branch'
  | 'rotten'
  | 'stone'
  | 'mud'
  | 'bucket';

export type ItemType = PositiveItemType | NegativeItemType;

export type HatId = 'none' | 'straw' | 'explorer' | 'leaves' | 'pirate' | 'crown';
export type ScarfId = 'green' | 'blue' | 'yellow' | 'purple' | 'red';
export type BasketId = 'vine' | 'flower' | 'bamboo' | 'golden';

export interface CustomizationState {
  hat: HatId;
  scarf: ScarfId;
  basket: BasketId;
}

export interface AccessoryItem<T extends string> {
  id: T;
  name: string;
  unlockText: string;
  color: string;
  accent?: string;
  isUnlocked: (progress: SaveData) => boolean;
}

export interface DialogueLine {
  speaker: 'cacato' | 'caquito';
  mood: 'happy' | 'curious' | 'mischief' | 'surprised' | 'celebrate';
  text: string;
}

export interface PhaseConfig {
  id: number;
  name: string;
  subtitle: string;
  goalBananas: number;
  bgUrl: string;
  biomeTint: number;
  skyGlow: number;
  hasCaquito: boolean;
  caquitoMode: 'none' | 'peek_fixed' | 'hopping' | 'agile' | 'waves';
  hasWaterfall: boolean;
  hasWind: boolean;
  windStrength: number;
  isNight: boolean;
  isFestive: boolean;
  bananaInterval: [number, number];
  fallSpeed: number;
  angledMaxVx: number;
  throwInterval: [number, number];
  hazardPool: NegativeItemType[];
  positiveWeights: Partial<Record<PositiveItemType, number>>;
  introDialogue: DialogueLine[];
  outroDialogue?: DialogueLine[];
  tutorialHint?: string;
}

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  description: string;
  lives: number;
  speedMult: number;
  throwRateMult: number;
  powerupMult: number;
  scoreMult: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: 'banana' | 'crown' | 'shield' | 'star' | 'trophy' | 'sparkles' | 'zap' | 'heart';
}

export interface SettingsState {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
  graphicsQuality: GraphicsQuality;
  reduceMotion: boolean;
  showTouchButtons: boolean;
}

export interface PhaseProgress {
  completed: boolean;
  stars: number;
  bestScore: number;
}

export interface SaveStats {
  totalBananas: number;
  totalGolden: number;
  totalDodged: number;
  maxCombo: number;
  infiniteBest: number;
  infiniteBananas: number;
  noHitLevel: boolean;
  allLevelsDone: boolean;
}

export interface SaveData {
  version: number;
  difficulty: DifficultyId;
  highestUnlockedPhase: number;
  phases: Record<number, PhaseProgress>;
  stats: SaveStats;
  achievements: string[];
  customization: CustomizationState;
  settings: SettingsState;
}

export interface ActiveEffectHUD {
  type: 'shield' | 'clock' | 'basket' | 'mud' | 'slip' | 'wet';
  remaining: number;
  duration: number;
}

export interface HudSnapshot {
  screen: GameScreen;
  playState: PlayState;
  mode: 'story' | 'infinite';
  phaseId: number;
  phaseName: string;
  lives: number;
  maxLives: number;
  score: number;
  bananas: number;
  goalBananas: number;
  combo: number;
  bestComboRun: number;
  dodgedRun: number;
  goldenRun: number;
  starsEarned: number;
  newRecord: boolean;
  windDir: number;
  dialogue: DialogueLine[];
  dialogueIndex: number;
  activeEffects: ActiveEffectHUD[];
  newlyUnlockedAchievements: string[];
  tutorialHint: string | null;
  infiniteLevel: number;
  isMuted: boolean;
}

export interface AABB {
  x: number;
  y: number;
  w: number;
  h: number;
}
