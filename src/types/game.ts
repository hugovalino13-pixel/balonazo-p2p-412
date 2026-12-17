export type GameScreen = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type SportId = 'soccer' | 'basket' | 'boxing' | 'hockey' | 'tennis';
export type GameMode = '1P' | '2P' | '4P';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type TargetGoals = 5 | 10 | 15;
export type TeamFormat = '2v2' | '2v2_no_gk' | '1v1';
export type SeasonId = 'winter' | 'summer' | 'spring' | 'autumn';
export type SelectionCategory = 'nations' | 'clubs' | 'special' | 'players';

export type RandomModifierId =
  | 'normal'
  | 'super_bounce'
  | 'giant_goals'
  | 'small_goals'
  | 'giant_ball'
  | 'small_ball'
  | 'multiball'
  | 'lunar_gravity'
  | 'strong_wind'
  | 'special_jumps'
  | 'beach_ball'
  | 'fire_ball'
  | 'ice_floor'
  | 'big_heads';

export type RandomModeSetting = 'auto' | RandomModifierId;
export type RandomFrequency = 'classic_mix' | 'chaos' | 'pure_classic';
export type BallStyle = 'classic' | 'gold' | 'fire' | 'beach' | 'bowling' | 'rainbow';

export type CelebrationStyle =
  | 'siuuu_leap'
  | 'ice_slide'
  | 'backflip_spin'
  | 'titan_flex'
  | 'beach_dance'
  | 'frost_tornado';

export interface CharacterPalette {
  skin: string;
  hair: string;
  hairHighlight: string;
  jerseyPrimary: string;
  jerseySecondary: string;
  jerseyPattern?: 'solid' | 'stripes' | 'sash';
  shorts: string;
  socks: string;
  boots: string;
  eyeColor: string;
  accessory?: 'headband' | 'shades' | 'scarf' | 'crown_band' | 'visor' | 'mask' | 'none';
  accessoryColor?: string;
}

export interface CharacterDef {
  id: string;
  name: string;
  tagline: string;
  description: string;
  favoriteSeason: SeasonId;
  celebration: CelebrationStyle;
  celebrationLabel: string;
  jerseyNumber: number;
  heightScale: number;
  buildScale: number;
  stats: {
    speed: number;
    jump: number;
    power: number;
  };
  palette: CharacterPalette;
  unlockedByDefault: boolean;
  unlockRequirementText: string;
  unlockCheck: (progress: PlayerProgress) => boolean;
}

export interface TeamKitColors {
  jerseyPrimary: string;
  jerseySecondary: string;
  jerseyPattern?: 'solid' | 'stripes' | 'sash';
  shorts: string;
  socks: string;
  boots?: string;
  skinOverride?: string;
  hairOverride?: string;
  accessoryOverride?: CharacterPalette['accessory'];
  accessoryColorOverride?: string;
}

export interface TeamDef {
  id: string;
  category: 'nations' | 'clubs' | 'special';
  name: string;
  shortName: string;
  ovr: number;
  tagline: string;
  badgePrimary: string;
  badgeSecondary: string;
  badgeAccent: string;
  strikerCharacterId: string;
  keeperCharacterId: string;
  stats: {
    speed: number;
    jump: number;
    power: number;
  };
  strikerKit: TeamKitColors;
  keeperKit: TeamKitColors;
  shopItemId?: string;
}

export interface DailyMission {
  id: string;
  title: string;
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
  type: 'goals' | 'wins' | 'power_or_ko' | 'multi_sport' | 'streak';
}

export interface TrophyRecord {
  id: string;
  cupId: string;
  title: string;
  sport: SportId;
  teamId: string;
  teamName: string;
  wonAt: string;
  count: number;
}

export interface PlayerProgress {
  totalGoals: number;
  matchesWon: number;
  hardWins: number;
  comebackGoals: number;
  powerShotsHit: number;
  summerWins: number;
  coins: number;
  bestStreak: number;
  unlockedShopIds: string[];
  trophies: TrophyRecord[];
  dailyMissionsDate: string;
  dailyMissions: DailyMission[];
  sportsPlayedToday: SportId[];
}

export interface SeasonConfig {
  id: SeasonId;
  name: string;
  subtitle: string;
  skyTop: string;
  skyBottom: string;
  horizonColor: string;
  turfLight: string;
  turfDark: string;
  lineColor: string;
  borderColor: string;
  accentColor: string;
  ballPrimary: string;
  ballSecondary: string;
  friction: number;
  bounceFactor: number;
}

export interface PlayerEntity {
  id: string;
  team: 1 | 2;
  role: 'striker' | 'keeper';
  characterId: string;
  jerseyNumber: number;
  heightScale: number;
  buildScale: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  headRadius: number;
  facing: 1 | -1;
  angle: number;
  angVel: number;
  grounded: boolean;
  kickTimer: number;
  kickCooldown: number;
  chilenaTimer: number;
  knockdownTimer: number;
  walkPhase: number;
  celebrateTimer: number;
  hp: number;
  maxHp: number;
  stats: {
    speed: number;
    jump: number;
    power: number;
  };
  palette: CharacterPalette;
  celebration: CelebrationStyle;
}

export interface BallEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  angVel: number;
  isPowerShot: boolean;
  powerOwnerTeam: 1 | 2 | null;
  powerTrailTimer: number;
  lastTouchTeam: 1 | 2 | null;
  lastTouchPart?: 'foot' | 'head' | 'body' | null;
  lastTouchCharId?: string | null;
  lastTouchX?: number;
  bouncesOnLeft?: number;
  bouncesOnRight?: number;
  trail: Array<{ x: number; y: number; alpha: number; power: boolean }>;
}

export interface ReplayFrame {
  players: Array<{
    x: number;
    y: number;
    angle: number;
    facing: 1 | -1;
    kickTimer: number;
    chilenaTimer: number;
    walkPhase: number;
    grounded: boolean;
    role: 'striker' | 'keeper';
    team: 1 | 2;
    heightScale: number;
    buildScale: number;
    jerseyNumber: number;
    palette: CharacterPalette;
  }>;
  balls: Array<{
    x: number;
    y: number;
    radius: number;
    angle: number;
    isPowerShot: boolean;
  }>;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape?: 'square' | 'star' | 'ring';
}

export interface ComicPopup {
  id: number;
  text: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  strokeColor: string;
  scale: number;
  rot: number;
  life: number;
  maxLife: number;
}

export interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  phase: number;
  rot: number;
  rotSpeed: number;
}

export interface MatchConfig {
  sport: SportId;
  mode: GameMode;
  difficulty: Difficulty;
  targetGoals: TargetGoals;
  teamFormat: TeamFormat;
  randomMode: RandomModeSetting;
  randomFrequency?: RandomFrequency;
  ballStyle?: BallStyle;
  comebackEnabled?: boolean;
  season: SeasonId;
  selectionCategory: SelectionCategory;
  p1TeamId: string;
  p2TeamId: string;
  p1CharacterId: string;
  p2CharacterId: string;
  p1LabelOverride?: string;
  p2LabelOverride?: string;
}

export interface MatchSnapshot {
  score1: number;
  score2: number;
  targetScore: number;
  p1PowerActive: boolean;
  p2PowerActive: boolean;
  p1Hp: number;
  p2Hp: number;
  tennisPts1: number;
  tennisPts2: number;
  goalBannerTeam: 1 | 2 | null;
  goalBannerText: string;
  comebackBannerTeam: 1 | 2 | null;
  comebackBannerText: string;
  activeModifier: RandomModifierId;
  activeModifierLabel: string;
  showModifierBanner: boolean;
  multiballRemaining: number;
  replayActive: boolean;
  windForce: number;
  elapsedSeconds: number;
  powerShotsP1: number;
  powerShotsP2: number;
  headerGoalsP1: number;
  headerGoalsP2: number;
  threePointersP1: number;
  threePointersP2: number;
  kosP1: number;
  kosP2: number;
  postHitsP1: number;
  postHitsP2: number;
  mvpName: string;
  mvpTeamLabel: string;
  mvpReason: string;
  banterLine: string;
  winner: 1 | 2 | null;
  newlyUnlockedIds: string[];
}

export interface TournamentPlayer {
  id: string;
  name: string;
  teamId: string;
}

export interface TournamentMatch {
  id: string;
  roundLabel: string;
  sport?: SportId;
  player1Id: string | null;
  player2Id: string | null;
  score1: number | null;
  score2: number | null;
  winnerId: string | null;
}

export interface TournamentState {
  kind: 'friends' | 'cup8';
  cupId: string;
  title: string;
  sport: SportId;
  rotateSports: boolean;
  players: TournamentPlayer[];
  humanPlayerIds: string[];
  matches: TournamentMatch[];
  currentMatchIndex: number;
  championId: string | null;
  baseConfig: MatchConfig;
}

export interface StreakRunState {
  active: boolean;
  wins: number;
  lost: boolean;
  lastOpponentName: string;
  lastCoinsEarned: number;
  baseConfig: MatchConfig;
}

export type OnlineRoomStatus = 'waiting' | 'countdown' | 'playing' | 'finished';

export interface OnlinePlayerSlot {
  slot: 1 | 2;
  playerId: string;
  name: string;
  connected: boolean;
  ready: boolean;
  selectionCategory: SelectionCategory;
  teamId: string;
  characterId: string;
  rematchVote: boolean;
}

export interface OnlineRoomView {
  code: string;
  isPublic: boolean;
  status: OnlineRoomStatus;
  countdownSeconds: number;
  config: MatchConfig;
  slots: {
    1: OnlinePlayerSlot | null;
    2: OnlinePlayerSlot | null;
  };
  opponentDisconnected: boolean;
}

export interface NetPlayerState {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  grounded: boolean;
  kickTimer: number;
  kickCooldown: number;
  chilenaTimer: number;
  knockdownTimer: number;
  walkPhase: number;
  celebrateTimer: number;
}

export interface NetBallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  angVel: number;
  isPowerShot: boolean;
  powerOwnerTeam: 1 | 2 | null;
  powerTrailTimer: number;
  lastTouchTeam: 1 | 2 | null;
  trail: Array<{ x: number; y: number; alpha: number; power: boolean }>;
}

export interface NetWorldSnapshot {
  tick: number;
  players: NetPlayerState[];
  balls: NetBallState[];
  particles: Particle[];
  comicPopups: ComicPopup[];
  crowdExcitement: number;
  windForce: number;
  score1: number;
  score2: number;
  p1PowerActive: boolean;
  p2PowerActive: boolean;
  goalCelebrationTimer: number;
  scoringTeam: 1 | 2 | null;
  goalBannerText: string;
  comebackBannerTimer: number;
  comebackBannerTeam: 1 | 2 | null;
  comebackBannerText: string;
  activeModifier: RandomModifierId;
  activeModifierLabel: string;
  modifierBannerTimer: number;
  multiballTimer: number;
  replayActive: boolean;
  currentGoalHeight: number;
  currentBounceBoost: number;
  screenShake: number;
  hitStopTimer: number;
  netRippleLeft: number;
  netRippleRight: number;
  netImpactYLeft: number;
  netImpactYRight: number;
  elapsedSeconds: number;
  powerShotsP1: number;
  powerShotsP2: number;
  headerGoalsP1: number;
  headerGoalsP2: number;
  postHitsP1: number;
  postHitsP2: number;
  goalsByChar: Record<string, number>;
  touchesByChar: Record<string, number>;
  comebackGoalsP1: number;
  winner: 1 | 2 | null;
  time: number;
  sfx: string[];
}

export interface OnlineLobbyStats {
  connectedPlayers: number;
  waitingPublicRooms: number;
  activeMatches: number;
}

