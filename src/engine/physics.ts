import { getCharacterById } from '../data/characters.ts';
import { getTeamById } from '../data/teams.ts';
import { SEASONS } from '../data/seasons.ts';
import { soundEngine } from '../audio/soundEngine.ts';
import type {
  BallEntity,
  BallStyle,
  ComicPopup,
  Difficulty,
  MatchConfig,
  Particle,
  PlayerEntity,
  RandomModifierId,
  ReplayFrame,
  SeasonId,
  WeatherParticle,
} from '../types/game.ts';

// Spacious Full 16:9 Field (matching reference image proportions, entire field visible at once)
export const WORLD_WIDTH = 1920;
export const WORLD_HEIGHT = 1080;
export const GROUND_Y = 915;
export const CEILING_Y = 24;

// Big 16:9 Goal Geometry (dynamic per surprise random round)
export const LEFT_GOAL_BACK_X = 68;
export const LEFT_GOAL_LINE_X = 256;
export const RIGHT_GOAL_LINE_X = 1664;
export const RIGHT_GOAL_BACK_X = 1852;
export const GOAL_HEIGHT = 445;
export const GOAL_TOP_Y = GROUND_Y - GOAL_HEIGHT; // 470
export const POST_RADIUS = 20;

// Tall, Clear Pixel-Art Players & Proportional Ball
export const PLAYER_VISUAL_SCALE = 2.32;
export const PLAYER_BODY_RADIUS = 42;
export const PLAYER_HEAD_RADIUS = 42;
export const PLAYER_FOOT_RADIUS = 45;
export const KEEPER_VISUAL_SCALE = 2.12;
export const KEEPER_BODY_RADIUS = 38;
export const KEEPER_HEAD_RADIUS = 38;
export const KEEPER_FOOT_RADIUS = 39;
export const KEEPER_SMALL_VISUAL_SCALE = 1.25;
export const KEEPER_SMALL_BODY_RADIUS = 22;
export const KEEPER_SMALL_HEAD_RADIUS = 22;
export const KEEPER_SMALL_FOOT_RADIUS = 23;
export const KEEPER_HOME_X_TEAM1 = 335;
export const KEEPER_HOME_X_TEAM2 = 1585;
export const BALL_RADIUS = 31;

export const RANDOM_MODIFIER_LABELS: Record<RandomModifierId, string> = {
  normal: 'PARTIDO CLÁSICO',
  super_bounce: '¡REBOTES EXAGERADOS!',
  giant_goals: '¡PORTERÍAS GIGANTES!',
  small_goals: '¡PORTERÍAS PEQUEÑAS!',
  giant_ball: '¡BALÓN GIGANTE!',
  small_ball: '¡BALÓN PEQUEÑO!',
  multiball: '¡MULTIBALÓN! (2 BALONES)',
  lunar_gravity: '¡GRAVEDAD LUNAR!',
  strong_wind: '¡VIENTO FUERTE!',
  special_jumps: '¡SALTOS ESPECIALES!',
  beach_ball: '¡BALÓN DE PLAYA!',
  fire_ball: '¡BALÓN DE FUEGO!',
  ice_floor: '¡SUELO DE HIELO!',
  big_heads: '¡MODO CABEZONES!',
};

export interface WorldState {
  config: MatchConfig;
  players: PlayerEntity[];
  ball: BallEntity;
  balls: BallEntity[];
  particles: Particle[];
  comicPopups: ComicPopup[];
  nextPopupId: number;
  weather: WeatherParticle[];
  replayBuffer: ReplayFrame[];
  replayFrames: ReplayFrame[];
  replayCursor: number;
  replayActive: boolean;
  replaySampleTimer: number;
  crowdExcitement: number;
  windForce: number;
  score1: number;
  score2: number;
  p1PowerActive: boolean;
  p2PowerActive: boolean;
  goalCelebrationTimer: number;
  scoringTeam: 1 | 2 | null;
  goalBannerText: string;
  lastTouchCharTeam1: string | null;
  lastTouchCharTeam2: string | null;
  comebackBannerTimer: number;
  comebackBannerTeam: 1 | 2 | null;
  comebackBannerText: string;
  activeModifier: RandomModifierId;
  activeModifierLabel: string;
  modifierBannerTimer: number;
  multiballTimer: number;
  roundsPlayed: number;
  randomEventsTriggered: number;
  targetRandomEvents: number;
  lastRandomModifier: RandomModifierId | null;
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
  aiThinkTimer: number;
  aiWantJump: boolean;
  pinchTimer: number;
  time: number;
}

export function createWeatherParticles(season: SeasonId): WeatherParticle[] {
  const list: WeatherParticle[] = [];
  const count = season === 'winter' ? 96 : season === 'autumn' ? 54 : season === 'spring' ? 34 : 26;

  for (let i = 0; i < count; i++) {
    let color = '#ffffff';
    let vy = 45 + Math.random() * 55;
    let vx = -20 + Math.random() * 40;
    let size = 6 + Math.random() * 5;

    if (season === 'autumn') {
      const leafColors = ['#ea580c', '#f97316', '#f59e0b', '#dc2626', '#eab308'];
      color = leafColors[i % leafColors.length];
      vy = 55 + Math.random() * 60;
      vx = -45 + Math.random() * 25;
      size = 8 + Math.random() * 5;
    } else if (season === 'spring') {
      const springColors = ['#f472b6', '#facc15', '#a78bfa', '#38bdf8', '#fb7185'];
      color = springColors[i % springColors.length];
      vy = -10 + Math.random() * 20;
      vx = 25 + Math.random() * 40;
      size = 7 + Math.random() * 5;
    } else if (season === 'summer') {
      color = i % 2 === 0 ? '#fef08a' : '#ffffff';
      vy = -12 - Math.random() * 18;
      vx = -15 + Math.random() * 30;
      size = 5 + Math.random() * 3;
    }

    list.push({
      x: Math.random() * WORLD_WIDTH,
      y: Math.random() * (GROUND_Y - 25),
      vx,
      vy,
      size,
      color,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 3,
    });
  }
  return list;
}

function createTeamPlayers(config: MatchConfig): PlayerEntity[] {
  const useTeams = config.selectionCategory !== 'players';
  const team1 = useTeams ? getTeamById(config.p1TeamId) : null;
  const team2 = useTeams ? getTeamById(config.p2TeamId) : null;

  const char1Striker = getCharacterById(team1 ? team1.strikerCharacterId : config.p1CharacterId);
  const char1Keeper = getCharacterById(team1 ? team1.keeperCharacterId : config.p1CharacterId);
  const char2Striker = getCharacterById(team2 ? team2.strikerCharacterId : config.p2CharacterId);
  const char2Keeper = getCharacterById(team2 ? team2.keeperCharacterId : config.p2CharacterId);

  const p1StrikerPalette = team1
    ? {
        ...char1Striker.palette,
        skin: team1.strikerKit.skinOverride ?? char1Striker.palette.skin,
        hair: team1.strikerKit.hairOverride ?? char1Striker.palette.hair,
        jerseyPrimary: team1.strikerKit.jerseyPrimary,
        jerseySecondary: team1.strikerKit.jerseySecondary,
        jerseyPattern: team1.strikerKit.jerseyPattern ?? 'solid',
        shorts: team1.strikerKit.shorts,
        socks: team1.strikerKit.socks,
        boots: team1.strikerKit.boots ?? char1Striker.palette.boots,
        accessory: team1.strikerKit.accessoryOverride ?? char1Striker.palette.accessory,
        accessoryColor: team1.strikerKit.accessoryColorOverride ?? char1Striker.palette.accessoryColor,
      }
    : { ...char1Striker.palette };

  const p1KeeperPalette = team1
    ? {
        ...char1Keeper.palette,
        skin: team1.keeperKit.skinOverride ?? char1Keeper.palette.skin,
        hair: team1.keeperKit.hairOverride ?? char1Keeper.palette.hair,
        jerseyPrimary: team1.keeperKit.jerseyPrimary,
        jerseySecondary: team1.keeperKit.jerseySecondary,
        jerseyPattern: team1.keeperKit.jerseyPattern ?? 'solid',
        shorts: team1.keeperKit.shorts,
        socks: team1.keeperKit.socks,
        boots: team1.keeperKit.boots ?? char1Keeper.palette.boots,
        accessory: team1.keeperKit.accessoryOverride ?? char1Keeper.palette.accessory,
        accessoryColor: team1.keeperKit.accessoryColorOverride ?? char1Keeper.palette.accessoryColor,
      }
    : {
        ...char1Keeper.palette,
        jerseyPrimary: char1Keeper.palette.jerseySecondary,
        jerseySecondary: char1Keeper.palette.jerseyPrimary,
      };

  const p2StrikerPalette = team2
    ? {
        ...char2Striker.palette,
        skin: team2.strikerKit.skinOverride ?? char2Striker.palette.skin,
        hair: team2.strikerKit.hairOverride ?? char2Striker.palette.hair,
        jerseyPrimary: team2.strikerKit.jerseyPrimary,
        jerseySecondary: team2.strikerKit.jerseySecondary,
        jerseyPattern: team2.strikerKit.jerseyPattern ?? 'solid',
        shorts: team2.strikerKit.shorts,
        socks: team2.strikerKit.socks,
        boots: team2.strikerKit.boots ?? char2Striker.palette.boots,
        accessory: team2.strikerKit.accessoryOverride ?? char2Striker.palette.accessory,
        accessoryColor: team2.strikerKit.accessoryColorOverride ?? char2Striker.palette.accessoryColor,
      }
    : { ...char2Striker.palette };

  const p2KeeperPalette = team2
    ? {
        ...char2Keeper.palette,
        skin: team2.keeperKit.skinOverride ?? char2Keeper.palette.skin,
        hair: team2.keeperKit.hairOverride ?? char2Keeper.palette.hair,
        jerseyPrimary: team2.keeperKit.jerseyPrimary,
        jerseySecondary: team2.keeperKit.jerseySecondary,
        jerseyPattern: team2.keeperKit.jerseyPattern ?? 'solid',
        shorts: team2.keeperKit.shorts,
        socks: team2.keeperKit.socks,
        boots: team2.keeperKit.boots ?? char2Keeper.palette.boots,
        accessory: team2.keeperKit.accessoryOverride ?? char2Keeper.palette.accessory,
        accessoryColor: team2.keeperKit.accessoryColorOverride ?? char2Keeper.palette.accessoryColor,
      }
    : {
        ...char2Keeper.palette,
        jerseyPrimary: char2Keeper.palette.jerseySecondary,
        jerseySecondary: char2Keeper.palette.jerseyPrimary,
      };

  const t1Stats = team1 ? { ...team1.stats } : { ...char1Striker.stats };
  const t2Stats = team2 ? { ...team2.stats } : { ...char2Striker.stats };

  const isFourPlayer = config.mode === '4P';
  const isNoKeeper = config.teamFormat === '2v2_no_gk';
  const hasPartner = config.teamFormat === '2v2' || isNoKeeper || isFourPlayer;

  const p1SupportPalette = team1
    ? {
        ...char1Keeper.palette,
        skin: team1.strikerKit.skinOverride ?? char1Keeper.palette.skin,
        hair: team1.strikerKit.hairOverride ?? char1Keeper.palette.hair,
        jerseyPrimary: team1.strikerKit.jerseyPrimary,
        jerseySecondary: team1.strikerKit.jerseySecondary,
        jerseyPattern: team1.strikerKit.jerseyPattern ?? 'solid',
        shorts: team1.strikerKit.shorts,
        socks: team1.strikerKit.socks,
        boots: team1.strikerKit.boots ?? char1Keeper.palette.boots,
        accessory: team1.strikerKit.accessoryOverride ?? char1Keeper.palette.accessory,
        accessoryColor: team1.strikerKit.accessoryColorOverride ?? char1Keeper.palette.accessoryColor,
      }
    : { ...char1Keeper.palette };

  const p2SupportPalette = team2
    ? {
        ...char2Keeper.palette,
        skin: team2.strikerKit.skinOverride ?? char2Keeper.palette.skin,
        hair: team2.strikerKit.hairOverride ?? char2Keeper.palette.hair,
        jerseyPrimary: team2.strikerKit.jerseyPrimary,
        jerseySecondary: team2.strikerKit.jerseySecondary,
        jerseyPattern: team2.strikerKit.jerseyPattern ?? 'solid',
        shorts: team2.strikerKit.shorts,
        socks: team2.strikerKit.socks,
        boots: team2.strikerKit.boots ?? char2Keeper.palette.boots,
        accessory: team2.strikerKit.accessoryOverride ?? char2Keeper.palette.accessory,
        accessoryColor: team2.strikerKit.accessoryColorOverride ?? char2Keeper.palette.accessoryColor,
      }
    : { ...char2Keeper.palette };

  const players: PlayerEntity[] = [];

  // Team 1 Striker
  players.push({
    id: 'p1-striker',
    team: 1,
    role: 'striker',
    characterId: char1Striker.id,
    jerseyNumber: char1Striker.jerseyNumber,
    heightScale: char1Striker.heightScale,
    buildScale: char1Striker.buildScale,
    x: hasPartner ? 715 : 620,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    radius: PLAYER_BODY_RADIUS,
    headRadius: PLAYER_HEAD_RADIUS,
    facing: 1,
    angle: 0.16,
    angVel: 0,
    grounded: true,
    kickTimer: 0,
    kickCooldown: 0,
    chilenaTimer: 0,
    knockdownTimer: 0,
    walkPhase: 0.2,
    celebrateTimer: 0,
    hp: 100,
    maxHp: 100,
    stats: t1Stats,
    palette: p1StrikerPalette,
    celebration: char1Striker.celebration,
  });

  if (hasPartner) {
    if (isNoKeeper) {
      players.push({
        id: 'p1-support',
        team: 1,
        role: 'striker',
        characterId: char1Keeper.id,
        jerseyNumber: char1Keeper.jerseyNumber !== 1 ? char1Keeper.jerseyNumber : 7,
        heightScale: char1Keeper.heightScale,
        buildScale: char1Keeper.buildScale,
        x: 455,
        y: GROUND_Y,
        vx: 0,
        vy: 0,
        radius: PLAYER_BODY_RADIUS,
        headRadius: PLAYER_HEAD_RADIUS,
        facing: 1,
        angle: 0.12,
        angVel: 0,
        grounded: true,
        kickTimer: 0,
        kickCooldown: 0,
        chilenaTimer: 0,
        knockdownTimer: 0,
        walkPhase: 1.9,
        celebrateTimer: 0,
        hp: 100,
        maxHp: 100,
        stats: t1Stats,
        palette: p1SupportPalette,
        celebration: char1Keeper.celebration,
      });
    } else {
      players.push({
        id: 'p1-keeper',
        team: 1,
        role: 'keeper',
        characterId: char1Keeper.id,
        jerseyNumber: 1,
        heightScale: char1Keeper.heightScale,
        buildScale: char1Keeper.buildScale,
        x: isFourPlayer ? 410 : KEEPER_HOME_X_TEAM1,
        y: GROUND_Y,
        vx: 0,
        vy: 0,
        radius: KEEPER_BODY_RADIUS,
        headRadius: KEEPER_HEAD_RADIUS,
        facing: 1,
        angle: isFourPlayer ? 0.1 : 0,
        angVel: 0,
        grounded: true,
        kickTimer: 0,
        kickCooldown: 0,
        chilenaTimer: 0,
        knockdownTimer: 0,
        walkPhase: 1.9,
        celebrateTimer: 0,
        hp: 100,
        maxHp: 100,
        stats: isFourPlayer
          ? t1Stats
          : {
              speed: Math.round(t1Stats.speed * 0.72),
              jump: Math.round(t1Stats.jump * 0.7),
              power: Math.round(t1Stats.power * 0.85),
            },
        palette: p1KeeperPalette,
        celebration: char1Keeper.celebration,
      });
    }
  }

  // Team 2 Striker
  players.push({
    id: 'p2-striker',
    team: 2,
    role: 'striker',
    characterId: char2Striker.id,
    jerseyNumber: char2Striker.jerseyNumber,
    heightScale: char2Striker.heightScale,
    buildScale: char2Striker.buildScale,
    x: hasPartner ? 1205 : 1300,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    radius: PLAYER_BODY_RADIUS,
    headRadius: PLAYER_HEAD_RADIUS,
    facing: -1,
    angle: -0.16,
    angVel: 0,
    grounded: true,
    kickTimer: 0,
    kickCooldown: 0,
    chilenaTimer: 0,
    knockdownTimer: 0,
    walkPhase: 0.9,
    celebrateTimer: 0,
    hp: 100,
    maxHp: 100,
    stats: t2Stats,
    palette: p2StrikerPalette,
    celebration: char2Striker.celebration,
  });

  if (hasPartner) {
    if (isNoKeeper) {
      players.push({
        id: 'p2-support',
        team: 2,
        role: 'striker',
        characterId: char2Keeper.id,
        jerseyNumber: char2Keeper.jerseyNumber !== 1 ? char2Keeper.jerseyNumber : 8,
        heightScale: char2Keeper.heightScale,
        buildScale: char2Keeper.buildScale,
        x: 1465,
        y: GROUND_Y,
        vx: 0,
        vy: 0,
        radius: PLAYER_BODY_RADIUS,
        headRadius: PLAYER_HEAD_RADIUS,
        facing: -1,
        angle: -0.12,
        angVel: 0,
        grounded: true,
        kickTimer: 0,
        kickCooldown: 0,
        chilenaTimer: 0,
        knockdownTimer: 0,
        walkPhase: 2.5,
        celebrateTimer: 0,
        hp: 100,
        maxHp: 100,
        stats: t2Stats,
        palette: p2SupportPalette,
        celebration: char2Keeper.celebration,
      });
    } else {
      players.push({
        id: 'p2-keeper',
        team: 2,
        role: 'keeper',
        characterId: char2Keeper.id,
        jerseyNumber: 1,
        heightScale: char2Keeper.heightScale,
        buildScale: char2Keeper.buildScale,
        x: isFourPlayer ? 1510 : KEEPER_HOME_X_TEAM2,
        y: GROUND_Y,
        vx: 0,
        vy: 0,
        radius: KEEPER_BODY_RADIUS,
        headRadius: KEEPER_HEAD_RADIUS,
        facing: -1,
        angle: isFourPlayer ? -0.1 : 0,
        angVel: 0,
        grounded: true,
        kickTimer: 0,
        kickCooldown: 0,
        chilenaTimer: 0,
        knockdownTimer: 0,
        walkPhase: 2.5,
        celebrateTimer: 0,
        hp: 100,
        maxHp: 100,
        stats: isFourPlayer
          ? t2Stats
          : {
              speed: Math.round(t2Stats.speed * 0.72),
              jump: Math.round(t2Stats.jump * 0.7),
              power: Math.round(t2Stats.power * 0.85),
            },
        palette: p2KeeperPalette,
        celebration: char2Keeper.celebration,
      });
    }
  }

  return players;
}

const SURPRISE_POOL: RandomModifierId[] = [
  'super_bounce',
  'giant_goals',
  'small_goals',
  'giant_ball',
  'small_ball',
  'multiball',
  'lunar_gravity',
  'strong_wind',
  'special_jumps',
  'beach_ball',
  'fire_ball',
  'ice_floor',
  'big_heads',
];

function pickRandomSurprise(lastRandom: RandomModifierId | null): RandomModifierId {
  const candidates = lastRandom ? SURPRISE_POOL.filter((m) => m !== lastRandom) : SURPRISE_POOL;
  return candidates[Math.floor(Math.random() * candidates.length)] ?? 'super_bounce';
}

function scheduleNextRoundModifier(world: WorldState): RandomModifierId {
  if (world.config.randomMode && world.config.randomMode !== 'auto') {
    return world.config.randomMode;
  }

  const freq = world.config.randomFrequency ?? 'classic_mix';
  if (freq === 'pure_classic') {
    return 'normal';
  }

  if (world.roundsPlayed === 0) {
    return 'normal';
  }

  if (freq === 'chaos') {
    if (Math.random() < 0.82) {
      return pickRandomSurprise(world.lastRandomModifier);
    }
    return 'normal';
  }

  const remainingMinRounds = Math.max(
    1,
    Math.min(world.config.targetGoals - world.score1, world.config.targetGoals - world.score2)
  );
  const neededRandom = Math.max(0, world.targetRandomEvents - world.randomEventsTriggered);
  const maxAllowedRandom = world.targetRandomEvents + 1;

  let triggerSurprise = false;
  if (neededRandom > 0) {
    if (remainingMinRounds <= neededRandom) {
      triggerSurprise = true;
    } else if (world.activeModifier !== 'normal' && remainingMinRounds > neededRandom + 1) {
      triggerSurprise = false;
    } else {
      triggerSurprise = Math.random() < 0.34;
    }
  } else if (world.randomEventsTriggered < maxAllowedRandom && world.activeModifier === 'normal') {
    triggerSurprise = Math.random() < 0.14;
  }

  if (!triggerSurprise) {
    return 'normal';
  }

  return pickRandomSurprise(world.lastRandomModifier);
}

function getModifierGoalHeight(mod: RandomModifierId): number {
  if (mod === 'giant_goals') return 595;
  if (mod === 'small_goals') return 240;
  return GOAL_HEIGHT; // 445
}

function getModifierBallRadius(mod: RandomModifierId, ballStyle?: BallStyle): number {
  if (mod === 'giant_ball') return 48;
  if (mod === 'small_ball') return 19;
  if (mod === 'beach_ball') return 41;
  if (mod === 'small_goals') return 27;
  if (ballStyle === 'beach') return 35;
  if (ballStyle === 'bowling') return 29;
  return BALL_RADIUS;
}

function getModifierBounceBoost(mod: RandomModifierId): number {
  if (mod === 'super_bounce') return 0.22;
  if (mod === 'beach_ball') return 0.16;
  if (mod === 'fire_ball') return 0.1;
  if (mod === 'giant_ball') return 0.06;
  return 0;
}

function applyModifierToRound(world: WorldState, mod: RandomModifierId) {
  world.activeModifier = mod;
  world.activeModifierLabel = RANDOM_MODIFIER_LABELS[mod];
  world.modifierBannerTimer = mod !== 'normal' ? 2.6 : 0;
  world.currentGoalHeight = getModifierGoalHeight(mod);
  const ballStyleBonus =
    world.config.ballStyle === 'beach' ? 0.11 : world.config.ballStyle === 'bowling' ? -0.14 : 0;
  world.currentBounceBoost = getModifierBounceBoost(mod) + ballStyleBonus;
  world.windForce = mod === 'strong_wind' ? (Math.random() < 0.5 ? -215 : 215) : 0;

  const ballRadius = getModifierBallRadius(mod, world.config.ballStyle);
  world.ball.radius = ballRadius;
  world.ball.isPowerShot = mod === 'fire_ball';

  if (mod === 'multiball') {
    world.multiballTimer = 8.0;
    const secondBall = createInitialBall(ballRadius);
    secondBall.x = WORLD_WIDTH / 2 + 65;
    secondBall.y = 260;
    secondBall.vx = -220;
    secondBall.vy = -120;
    world.balls = [world.ball, secondBall];
  } else {
    world.multiballTimer = 0;
    world.balls = [world.ball];
  }

  if (mod !== 'normal') {
    world.randomEventsTriggered += 1;
    world.lastRandomModifier = mod;
  }

  const isSmallGoal = mod === 'small_goals';
  const isBigHeads = mod === 'big_heads';
  for (const p of world.players) {
    if (p.role === 'keeper') {
      const baseBody = isSmallGoal ? KEEPER_SMALL_BODY_RADIUS : KEEPER_BODY_RADIUS;
      const baseHead = isSmallGoal ? KEEPER_SMALL_HEAD_RADIUS : KEEPER_HEAD_RADIUS;
      p.radius = baseBody;
      p.headRadius = isBigHeads ? Math.round(baseHead * 1.62) : baseHead;
    } else {
      p.headRadius = isBigHeads ? Math.round(PLAYER_HEAD_RADIUS * 1.62) : PLAYER_HEAD_RADIUS;
    }
  }
}

export function createInitialBall(radius = BALL_RADIUS): BallEntity {
  return {
    x: WORLD_WIDTH / 2,
    y: 320,
    vx: (Math.random() - 0.5) * 120,
    vy: -60,
    radius,
    angle: 0,
    angVel: 0,
    isPowerShot: false,
    powerOwnerTeam: null,
    powerTrailTimer: 0,
    lastTouchTeam: null,
    lastTouchPart: null,
    lastTouchCharId: null,
    trail: [],
  };
}

export function createWorldState(config: MatchConfig): WorldState {
  const targetRandomEvents = config.targetGoals >= 10 ? 3 : 2;
  const initialBall = createInitialBall(BALL_RADIUS);
  const world: WorldState = {
    config,
    players: createTeamPlayers(config),
    ball: initialBall,
    balls: [initialBall],
    particles: [],
    comicPopups: [],
    nextPopupId: 1,
    weather: createWeatherParticles(config.season),
    replayBuffer: [],
    replayFrames: [],
    replayCursor: 0,
    replayActive: false,
    replaySampleTimer: 0,
    crowdExcitement: 0.15,
    windForce: 0,
    score1: 0,
    score2: 0,
    p1PowerActive: false,
    p2PowerActive: false,
    goalCelebrationTimer: 0,
    scoringTeam: null,
    goalBannerText: '',
    lastTouchCharTeam1: null,
    lastTouchCharTeam2: null,
    comebackBannerTimer: 0,
    comebackBannerTeam: null,
    comebackBannerText: '',
    activeModifier: 'normal',
    activeModifierLabel: RANDOM_MODIFIER_LABELS.normal,
    modifierBannerTimer: 0,
    multiballTimer: 0,
    roundsPlayed: 0,
    randomEventsTriggered: 0,
    targetRandomEvents,
    lastRandomModifier: null,
    currentGoalHeight: GOAL_HEIGHT,
    currentBounceBoost: 0,
    screenShake: 0,
    hitStopTimer: 0,
    netRippleLeft: 0,
    netRippleRight: 0,
    netImpactYLeft: GROUND_Y - 180,
    netImpactYRight: GROUND_Y - 180,
    elapsedSeconds: 0,
    powerShotsP1: 0,
    powerShotsP2: 0,
    headerGoalsP1: 0,
    headerGoalsP2: 0,
    postHitsP1: 0,
    postHitsP2: 0,
    goalsByChar: {},
    touchesByChar: {},
    comebackGoalsP1: 0,
    winner: null,
    aiThinkTimer: 0,
    aiWantJump: false,
    pinchTimer: 0,
    time: 0,
  };
  const initialMod = scheduleNextRoundModifier(world);
  world.roundsPlayed = 1;
  applyModifierToRound(world, initialMod);
  return world;
}

export function resetPositionsForKickoff(world: WorldState) {
  const nextMod = scheduleNextRoundModifier(world);
  world.roundsPlayed += 1;
  world.players = createTeamPlayers(world.config);
  const freshBall = createInitialBall(getModifierBallRadius(nextMod, world.config.ballStyle));
  world.ball = freshBall;
  world.balls = [freshBall];
  world.pinchTimer = 0;
  world.scoringTeam = null;
  world.goalBannerText = '';
  world.replayActive = false;
  world.replayFrames = [];
  world.replayBuffer = [];
  world.lastTouchCharTeam1 = null;
  world.lastTouchCharTeam2 = null;
  applyModifierToRound(world, nextMod);

  const prevP1 = world.p1PowerActive;
  const prevP2 = world.p2PowerActive;
  const comebackOn = world.config.comebackEnabled !== false;

  world.p1PowerActive = comebackOn && world.score2 - world.score1 >= 2;
  world.p2PowerActive = comebackOn && world.score1 - world.score2 >= 2;

  if (!prevP1 && world.p1PowerActive) {
    world.comebackBannerTeam = 1;
    world.comebackBannerText = '¡TIRO POTENTE J1 ACTIVADO! (-2 GOLES)';
    world.comebackBannerTimer = 2.8;
    soundEngine.playComebackUnlock();
  } else if (!prevP2 && world.p2PowerActive) {
    world.comebackBannerTeam = 2;
    world.comebackBannerText =
      world.config.mode === '1P'
        ? '¡TIRO POTENTE RIVAL ACTIVADO!'
        : '¡TIRO POTENTE J2 ACTIVADO! (-2 GOLES)';
    world.comebackBannerTimer = 2.8;
    soundEngine.playComebackUnlock();
  } else if ((prevP1 && !world.p1PowerActive) || (prevP2 && !world.p2PowerActive)) {
    world.comebackBannerTeam = null;
    world.comebackBannerText = '';
    world.comebackBannerTimer = 0;
  }

  soundEngine.playWhistle();
}

function spawnComicPopup(
  world: WorldState,
  text: string,
  x: number,
  y: number,
  color: string,
  scale = 1.0,
  strokeColor = '#0f172a'
) {
  const clampedX = Math.max(180, Math.min(WORLD_WIDTH - 180, x));
  const clampedY = Math.max(110, Math.min(GROUND_Y - 120, y));
  world.comicPopups.push({
    id: world.nextPopupId++,
    text,
    x: clampedX,
    y: clampedY,
    vx: (Math.random() - 0.5) * 45,
    vy: -115,
    color,
    strokeColor,
    scale,
    rot: (Math.random() - 0.5) * 0.24,
    life: 0.78,
    maxLife: 0.78,
  });
}

function getSurfaceParticleColors(world: WorldState): string[] {
  if (world.activeModifier === 'ice_floor') {
    return ['#e0f2fe', '#bae6fd', '#ffffff'];
  }
  switch (world.config.season) {
    case 'winter':
      return ['#ffffff', '#e0f2fe', '#cbd5e1'];
    case 'summer':
      return ['#4ade80', '#22c55e', '#fde047'];
    case 'spring':
      return ['#34d399', '#86efac', '#f472b6'];
    case 'autumn':
      return ['#ea580c', '#facc15', '#84cc16'];
  }
}

const MAX_PARTICLES = 150;

function spawnParticles(
  world: WorldState,
  x: number,
  y: number,
  count: number,
  colors: string[],
  speedMin: number,
  speedMax: number,
  gravity = 450,
  sizeRange: [number, number] = [6, 12],
  shape: 'square' | 'star' | 'ring' = 'square'
) {
  for (let i = 0; i < count; i++) {
    if (world.particles.length >= MAX_PARTICLES) {
      world.particles.shift();
    }
    const angle = Math.random() * Math.PI * 2;
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    const maxLife = shape === 'ring' ? 0.34 : 0.35 + Math.random() * 0.55;
    world.particles.push({
      x,
      y,
      vx: shape === 'ring' ? 0 : Math.cos(angle) * speed,
      vy: shape === 'ring' ? 0 : Math.sin(angle) * speed - 60,
      size: sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0]),
      color: colors[i % colors.length],
      alpha: 1,
      life: maxLife,
      maxLife,
      gravity: shape === 'ring' ? 0 : gravity,
      shape,
    });
  }
}

function triggerJumpKick(player: PlayerEntity, ball: BallEntity, world: WorldState) {
  if (player.kickCooldown > 0) return;

  const isPower = player.team === 1 ? world.p1PowerActive : world.p2PowerActive;
  const dxToBall = ball.x - player.x;
  const sinA = Math.sin(player.angle);
  const cosA = Math.cos(player.angle);

  const isHumanControlledKeeper = player.role === 'keeper' && world.config.mode === '4P';

  // Auto goalkeeper: jumps when shot threatens, staying compact & fair in small goals
  if (player.role === 'keeper' && !isHumanControlledKeeper) {
    const homeX = player.team === 1 ? KEEPER_HOME_X_TEAM1 : KEEPER_HOME_X_TEAM2;
    const isSmallGoal = world.activeModifier === 'small_goals';
    if (player.grounded) {
      player.knockdownTimer = 0;
      const saveJump = isSmallGoal
        ? 390 + player.stats.jump * 1.15
        : 800 + player.stats.jump * 2.45;
      player.vy = -saveJump;
      player.grounded = false;
      player.vx = (homeX - player.x) * 1.1;
      player.facing = player.team === 1 ? 1 : -1;
      player.angVel = player.facing * 0.9;
      player.kickTimer = 0.34;
      player.kickCooldown = isSmallGoal ? 0.72 : 0.48;
    } else {
      player.kickTimer = 0.28;
      player.kickCooldown = 0.48;
    }
    return;
  }

  const isSpecialJumps = world.activeModifier === 'special_jumps';
  const jumpMult = isSpecialJumps ? 1.24 : 1.0;

  // Exact Soccer Random Jump: launches along the exact vector your body is tilted!
  if (player.grounded) {
    player.knockdownTimer = 0;

    const jumpStatBoost = (player.stats.jump - 88) * 5.2;
    const launchSpeed = (890 + player.stats.jump * 3.55 + jumpStatBoost + (isPower ? 65 : 0)) * jumpMult;
    // Launch direction follows body angle: tilted forward -> leap forward; tilted back -> leap back!
    player.vx = sinA * launchSpeed * 0.88 + player.vx * 0.25;
    player.vy = -Math.max(580, cosA * launchSpeed);
    player.grounded = false;

    player.facing = player.team === 1 ? 1 : -1;
    // Slight lean-back during kick extension, zero accidental somersaults on takeoff
    player.angVel = -player.facing * 1.15;
    player.kickTimer = 0.34;
    player.kickCooldown = 0.26;
    if (isSpecialJumps) {
      player.chilenaTimer = 0.4;
      player.angVel = -player.facing * 10.5;
    }

    soundEngine.playJump();
    spawnParticles(world, player.x, GROUND_Y - 5, 9, getSurfaceParticleColors(world), 70, 190, 360, [5, 9]);
  } else {
    // Mid-air crisp kick / acrobatic chilena when striking high balls!
    player.kickTimer = 0.34;
    player.kickCooldown = 0.3;
    const isHighChilena = ball.y < player.y - 125 || isSpecialJumps;
    const airSteerDir = Math.abs(dxToBall) > 20 ? (dxToBall >= 0 ? 1 : -1) : player.facing;
    if (isHighChilena && player.y < GROUND_Y - 60) {
      player.chilenaTimer = 0.42;
      player.angVel = -player.facing * 12.2;
    } else {
      player.angVel = Math.max(-1.8, Math.min(1.8, player.angVel + airSteerDir * 1.1));
    }
    player.vx += airSteerDir * 120;
    if (player.vy > -100) {
      player.vy -= isSpecialJumps ? 210 : 125;
    }
    soundEngine.playJump();
  }
}

function shouldAutoKeeperJump(keeper: PlayerEntity, ball: BallEntity, world: WorldState): boolean {
  if (keeper.kickCooldown > 0 || !keeper.grounded) return false;

  const goalTopY = GROUND_Y - world.currentGoalHeight;
  const isSmallGoal = world.activeModifier === 'small_goals';
  const isTeam1 = keeper.team === 1;
  const ballHeadingToGoal = isTeam1
    ? ball.x < 680 && (ball.vx < -30 || ball.x < 500)
    : ball.x > 1240 && (ball.vx > 30 || ball.x > 1420);

  if (!ballHeadingToGoal || ball.y < goalTopY - 85) return false;

  const dist = Math.hypot(ball.x - keeper.x, ball.y - (keeper.y - 110));
  const triggerRadius = isSmallGoal ? 165 : 275;
  if (dist > triggerRadius) return false;

  if (isSmallGoal) return Math.random() < 0.38;
  if (!isTeam1 && world.config.mode === '1P') {
    if (world.config.difficulty === 'easy') return Math.random() < 0.42;
    if (world.config.difficulty === 'normal') return Math.random() < 0.68;
  }
  return Math.random() < 0.78;
}

function shouldAiStrikerJump(striker: PlayerEntity, ball: BallEntity, diff: Difficulty): boolean {
  const leadTime = diff === 'easy' ? 0.06 : diff === 'normal' ? 0.12 : 0.16;
  const fx = ball.x + ball.vx * leadTime;
  const fy = ball.y + ball.vy * leadTime + 0.5 * 980 * leadTime * leadTime;

  const strikeCenterX = striker.x - 28;
  const strikeCenterY = striker.y - 110;
  const futureDist = Math.hypot(fx - strikeCenterX, fy - strikeCenterY);
  const currentDist = Math.hypot(ball.x - strikeCenterX, ball.y - strikeCenterY);

  const ballInFront = fx <= striker.x + 26;
  const leaningForward = striker.angle < 0.05;
  const ballDangerousIncoming = ball.vx > 150 && ball.x < striker.x + 40 && futureDist < 260;
  const ballHighInRange = fy < GROUND_Y - 145 && Math.abs(fx - striker.x) < 190 && ballInFront;
  const ballInKickWindow = futureDist < 195 && ballInFront && (leaningForward || currentDist < 145);
  const panicGoalClear = ball.x > 1300 && currentDist < 165;

  if (diff === 'easy') {
    return (ballInKickWindow || ballHighInRange) && Math.random() < 0.56;
  }
  if (diff === 'normal') {
    return Boolean(
      ballInKickWindow ||
        ballHighInRange ||
        (ballDangerousIncoming && Math.random() < 0.86) ||
        (!striker.grounded && currentDist < 160 && striker.kickCooldown <= 0 && ball.x <= striker.x + 40)
    );
  }
  return Boolean(
    ballInKickWindow ||
      ballHighInRange ||
      ballDangerousIncoming ||
      panicGoalClear ||
      (!striker.grounded && currentDist < 175 && striker.kickCooldown <= 0)
  );
}

function computeAiInput(world: WorldState, dt: number): boolean {
  const diff: Difficulty = world.config.difficulty;
  world.aiThinkTimer -= dt;

  const reactInterval = diff === 'easy' ? 0.19 : diff === 'normal' ? 0.075 : 0.032;
  if (world.aiThinkTimer > 0) {
    return world.aiWantJump;
  }
  world.aiThinkTimer = reactInterval;

  const ball = world.ball;
  let wantJump = false;

  for (const p of world.players) {
    if (p.team === 2 && p.role === 'striker') {
      let targetBall = ball;
      if (world.balls.length > 1) {
        let bestDist = Infinity;
        for (const b of world.balls) {
          const d = Math.hypot(b.x - p.x, b.y - p.y);
          if (d < bestDist) {
            bestDist = d;
            targetBall = b;
          }
        }
      }
      if (shouldAiStrikerJump(p, targetBall, diff)) {
        wantJump = true;
        break;
      }
    }
  }

  world.aiWantJump = wantJump;
  return wantJump;
}

function updatePlayerPhysicalBalance(
  player: PlayerEntity,
  ball: BallEntity,
  world: WorldState,
  dt: number,
  wantsHoldButton: boolean
) {
  const isTeam1 = player.team === 1;
  const isSupportOutfielder = player.id === 'p1-support' || player.id === 'p2-support';
  const isHumanKeeper4P = player.role === 'keeper' && world.config.mode === '4P';
  const isSmartBot = player.team === 2 && world.config.mode === '1P' && player.role === 'striker';
  const aiFactor = isSmartBot
    ? world.config.difficulty === 'easy'
      ? 0.9
      : world.config.difficulty === 'normal'
        ? 1.02
        : 1.12
    : 1.0;

  // In the air: maintain a clean Soccer Random lean without flips
  if (!player.grounded) {
    const desiredAirLean =
      wantsHoldButton && (player.role !== 'keeper' || isHumanKeeper4P)
        ? (ball.x >= player.x ? 0.36 : -0.36)
        : player.angle * 0.82;
    const airTorque = (desiredAirLean - player.angle) * 11 - player.angVel * 5.2;
    player.angVel += airTorque * dt;
    return;
  }

  if (player.knockdownTimer > 0) {
    player.vx *= Math.pow(0.12, dt);
    const recoverTorque = -player.angle * 20 - player.angVel * 6.0;
    player.angVel += recoverTorque * dt;
    return;
  }

  // Auto goalkeeper (1P/2P) stays near goal line with subtle lean; in 4P mode, 2nd teammate is human-controlled!
  if (player.role === 'keeper' && !isHumanKeeper4P) {
    const homeX = isTeam1 ? KEEPER_HOME_X_TEAM1 : KEEPER_HOME_X_TEAM2;
    player.facing = isTeam1 ? 1 : -1;
    const diffHome = homeX - player.x;
    const desiredLean =
      Math.abs(diffHome) > 10 ? Math.sign(diffHome) * Math.min(0.26, Math.abs(diffHome) / 120) : 0;
    const sway = Math.sin(world.time * 2.3 + (isTeam1 ? 0 : 1.7)) * 0.14;
    const targetAngle = desiredLean + sway;

    const balanceTorque = (targetAngle - player.angle) * 24 - player.angVel * 7.2;
    player.angVel += balanceTorque * dt;

    if (Math.abs(diffHome) > 8) {
      player.vx += Math.sign(diffHome) * Math.min(480, Math.abs(diffHome) * 4.5) * dt;
    }
    player.vx *= Math.pow(world.activeModifier === 'ice_floor' ? 0.72 : 0.06, dt);
    player.walkPhase += (Math.abs(player.vx) * 0.02 + 0.6) * dt;
    return;
  }

  // Balanced, snappy Soccer Random Lean:
  const predictedBallX = isSmartBot
    ? Math.max(LEFT_GOAL_LINE_X + 45, Math.min(RIGHT_GOAL_LINE_X - 45, ball.x + ball.vx * 0.2))
    : ball.x;

  const ballBehind = isTeam1 ? predictedBallX < player.x - 30 : predictedBallX > player.x + 30;
  const ballThreateningOwnGoal = isTeam1
    ? ball.vx < -140 && ball.x < player.x + 260
    : ball.vx > 140 && ball.x > player.x - 260;

  const isDeepPartner = isHumanKeeper4P || isSupportOutfielder;
  const desiredOffset = isDeepPartner
    ? isTeam1
      ? -245
      : 245
    : ballBehind
      ? isTeam1
        ? -160
        : 160
      : isTeam1
        ? -95
        : 95;
  const minX = isDeepPartner
    ? isTeam1
      ? 295
      : 620
    : world.config.teamFormat === '2v2'
      ? isTeam1
        ? 370
        : 290
      : 280;
  const maxX = isDeepPartner
    ? isTeam1
      ? 1300
      : 1625
    : world.config.teamFormat === '2v2'
      ? isTeam1
        ? 1630
        : 1550
      : 1640;
  const targetX = Math.max(minX, Math.min(maxX, predictedBallX + desiredOffset));

  player.facing = isTeam1 ? 1 : -1;

  const diffX = targetX - player.x;
  let positionBias = 0;
  if (isSmartBot) {
    const biasMax = 0.36;
    positionBias = Math.abs(diffX) > 20 ? Math.sign(diffX) * Math.min(biasMax, (Math.abs(diffX) / 200) * biasMax) : 0;
  } else {
    if (ballBehind || ballThreateningOwnGoal) {
      positionBias = isTeam1 ? -0.18 : 0.18;
    } else if (Math.abs(diffX) > 40) {
      positionBias = Math.sign(diffX) * Math.min(0.06, (Math.abs(diffX) / 300) * 0.06);
    }
  }

  // Ultra-snappy, balanced pendulum rock (~0.43s per half-cycle for instant attack & defense)
  const rockAmp = isSmartBot ? (world.config.difficulty === 'easy' ? 0.3 : 0.22) : 0.5;
  const rockFreq = isSmartBot ? 4.8 : 7.2;
  const phaseOffset = isDeepPartner ? Math.PI * 0.38 : 0;
  const rockPhase = world.time * rockFreq + (isTeam1 ? 0 : Math.PI * 0.65) + phaseOffset;
  const targetAngle = Math.max(-0.58, Math.min(0.58, positionBias + Math.sin(rockPhase) * rockAmp));

  const balanceTorque = (targetAngle - player.angle) * 76 - player.angVel * 9.5;
  player.angVel += balanceTorque * dt;

  const speedDelta = (player.stats.speed - 88) * 6.5;
  const maxDriveAccel = (1900 + player.stats.speed * 14 + speedDelta * 1.8) * aiFactor;
  const leanDrive = Math.sin(player.angle) * maxDriveAccel;
  player.vx += leanDrive * dt;

  const isIceFloor = world.activeModifier === 'ice_floor';
  const maxSpeed = (360 + player.stats.speed * 3.1 + speedDelta) * aiFactor * (isIceFloor ? 1.32 : 1.0);
  player.vx *= Math.pow(isIceFloor ? 0.88 : 0.16, dt);
  if (Math.abs(player.vx) > maxSpeed) {
    player.vx = Math.sign(player.vx) * maxSpeed;
  }

  if (Math.abs(player.vx) > 24) {
    player.walkPhase += Math.abs(player.vx) * dt * 0.03;
  }
}

function resolveCircleVsCircle(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): { hit: boolean; nx: number; ny: number; overlap: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const distSq = dx * dx + dy * dy;
  const minDist = ar + br;
  if (distSq >= minDist * minDist) {
    return { hit: false, nx: 0, ny: 0, overlap: 0 };
  }
  const dist = Math.sqrt(distSq) || 0.001;
  return {
    hit: true,
    nx: dx / dist,
    ny: dy / dist,
    overlap: minDist - dist,
  };
}

function transformLocal(pxX: number, pxY: number, angle: number, lx: number, ly: number) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return {
    x: pxX + lx * c - ly * s,
    y: pxY + lx * s + ly * c,
  };
}

function getPlayerParts(p: PlayerEntity, world: WorldState) {
  const keeperScale =
    world.activeModifier === 'small_goals' ? KEEPER_SMALL_VISUAL_SCALE : KEEPER_VISUAL_SCALE;
  const scale = p.role === 'keeper' ? keeperScale : PLAYER_VISUAL_SCALE;

  const body = transformLocal(p.x, p.y, p.angle, 0, -34 * scale);
  const head = transformLocal(p.x, p.y, p.angle, 0, -68 * scale);

  // Extended 90-degree straight kick hitbox in player's rotated space
  const kickProgress = p.kickTimer > 0 ? Math.sin((p.kickTimer / 0.34) * Math.PI) : 0;
  const footLocalX = p.facing * (14 + kickProgress * 28) * scale;
  const footLocalY = -(12 + kickProgress * 18) * scale;
  const foot = transformLocal(p.x, p.y, p.angle, footLocalX, footLocalY);

  return {
    bodyX: body.x,
    bodyY: body.y,
    headX: head.x,
    headY: head.y,
    footX: foot.x,
    footY: foot.y,
    kicking: p.kickTimer > 0,
  };
}

function handleBallPlayerCollision(world: WorldState, p: PlayerEntity, ball: BallEntity) {
  const parts = getPlayerParts(p, world);
  const isPowerTeam = p.team === 1 ? world.p1PowerActive : world.p2PowerActive;
  const footRadius =
    p.role === 'keeper'
      ? world.activeModifier === 'small_goals'
        ? KEEPER_SMALL_FOOT_RADIUS
        : KEEPER_FOOT_RADIUS
      : PLAYER_FOOT_RADIUS;

  const hitChecks: Array<{ x: number; y: number; r: number; kind: 'foot' | 'head' | 'body' }> = [];
  if (parts.kicking) {
    hitChecks.push({ x: parts.footX, y: parts.footY, r: footRadius, kind: 'foot' });
  }
  hitChecks.push({ x: parts.headX, y: parts.headY, r: p.headRadius, kind: 'head' });
  hitChecks.push({ x: parts.bodyX, y: parts.bodyY, r: p.radius, kind: 'body' });

  for (const part of hitChecks) {
    const res = resolveCircleVsCircle(part.x, part.y, part.r, ball.x, ball.y, ball.radius);
    if (!res.hit) continue;

    ball.x += res.nx * (res.overlap + 3);
    ball.y += res.ny * (res.overlap + 3);

    const relVx = ball.vx - p.vx;
    const relVy = ball.vy - p.vy;
    const sepVel = relVx * res.nx + relVy * res.ny;

    const goalDir = p.team === 1 ? 1 : -1;
    const powerStatFactor = 0.88 + (p.stats.power / 100) * 0.42;

    if (part.kind === 'foot') {
      // Crisp, driven Soccer Random shot aimed toward the goal instead of flying sky-high
      const isFireMod = world.activeModifier === 'fire_ball';
      const isFire = isPowerTeam || isFireMod;
      const ballKickBonus =
        world.config.ballStyle === 'fire'
          ? 1.07
          : world.config.ballStyle === 'bowling'
            ? 1.1
            : isFireMod
              ? 1.16
              : 1.0;
      const powerStatBoost = (p.stats.power - 88) * 6.5;
      const shotSpeed = (860 + p.stats.power * 3.1 + powerStatBoost) * (isPowerTeam ? 1.44 : 1.0) * ballKickBonus;
      const rawDirX = res.nx * 0.38 + goalDir * 0.92;
      const aimX = rawDirX * goalDir > 0.35 ? rawDirX : goalDir * 0.92;
      const isHighVolley = ball.y < GROUND_Y - 220;
      const isLowGround = ball.y > GROUND_Y - 120;
      const baseLiftY = isPowerTeam ? -0.24 : isHighVolley ? -0.18 : isLowGround ? -0.36 : -0.26;
      const normLen = Math.hypot(aimX, baseLiftY) || 1;

      ball.vx = (aimX / normLen) * shotSpeed + p.vx * 0.25;
      ball.vy = (baseLiftY / normLen) * shotSpeed + Math.min(0, p.vy * 0.08);
      ball.angVel = goalDir * (isFire ? 26 : 16);
      ball.lastTouchTeam = p.team;
      ball.lastTouchPart = 'foot';
      ball.lastTouchCharId = p.characterId;
      world.touchesByChar[p.characterId] = (world.touchesByChar[p.characterId] ?? 0) + 1;
      if (p.team === 1) world.lastTouchCharTeam1 = p.characterId;
      else world.lastTouchCharTeam2 = p.characterId;
      p.angVel -= goalDir * 0.85;

      if (isFire) {
        ball.isPowerShot = true;
        ball.powerOwnerTeam = p.team;
        ball.powerTrailTimer = 1.45;
        world.hitStopTimer = 0.04;
        world.screenShake = Math.max(world.screenShake, 15);
        world.crowdExcitement = Math.max(world.crowdExcitement, 0.55);
        if (isPowerTeam) {
          if (p.team === 1) world.powerShotsP1 += 1;
          else world.powerShotsP2 += 1;
        }

        soundEngine.playPowerShot();
        spawnComicPopup(
          world,
          p.chilenaTimer > 0 ? '¡CHILENA!' : '¡FUEGO!',
          ball.x,
          ball.y - 55,
          '#fb923c',
          1.32
        );
        spawnParticles(world, ball.x, ball.y, 1, ['#fde047'], 0, 0, 0, [52, 56], 'ring');
        spawnParticles(
          world,
          ball.x,
          ball.y,
          26,
          ['#facc15', '#f97316', '#ef4444', '#ffffff'],
          170,
          560,
          200,
          [6, 13],
          'star'
        );
      } else {
        ball.isPowerShot = false;
        ball.powerOwnerTeam = null;
        world.screenShake = Math.max(world.screenShake, 5.5);
        soundEngine.playKick(1.25);
        const kickWord = p.chilenaTimer > 0 ? '¡CHILENA!' : Math.random() < 0.5 ? '¡PUM!' : '¡ZAS!';
        spawnComicPopup(world, kickWord, ball.x, ball.y - 48, '#fde047', p.chilenaTimer > 0 ? 1.15 : 0.96);
        spawnParticles(world, ball.x, ball.y, 1, ['#ffffff'], 0, 0, 0, [34, 38], 'ring');
        spawnParticles(world, ball.x, ball.y, 11, ['#ffffff', '#cbd5e1', '#fde047'], 95, 270, 340, [4, 8]);
      }
    } else if (sepVel < 0) {
      const bounce = part.kind === 'head' ? 0.92 : 0.82;
      const impulse = -(1 + bounce) * sepVel;
      ball.vx += impulse * res.nx * powerStatFactor;
      ball.vy += impulse * res.ny * powerStatFactor;

      if (part.kind === 'head') {
        ball.vx += goalDir * (310 + p.stats.power * 1.9) * (isPowerTeam ? 1.32 : 1);
        ball.vy = Math.max(-440, Math.min(ball.vy, -250 - p.stats.jump * 0.9));
        p.angVel -= res.nx * 1.4;
      } else {
        ball.vx += p.vx * 0.55;
      }

      if ((isPowerTeam || world.activeModifier === 'fire_ball') && (Math.abs(p.vy) > 180 || Math.abs(p.vx) > 180)) {
        ball.isPowerShot = true;
        ball.powerOwnerTeam = p.team;
        ball.powerTrailTimer = 1.05;
        ball.vx *= 1.2;
        world.hitStopTimer = 0.04;
        world.screenShake = Math.max(world.screenShake, 14);
        soundEngine.playPowerShot();
        spawnComicPopup(world, '¡FUEGO!', ball.x, ball.y - 52, '#fb923c', 1.25);
        spawnParticles(world, ball.x, ball.y, 14, ['#facc15', '#f97316', '#ffffff'], 130, 410, 250, [5, 10]);
      } else {
        ball.isPowerShot = world.activeModifier === 'fire_ball';
        ball.powerOwnerTeam = null;
        soundEngine.playKick(0.85);
        if (part.kind === 'head' && Math.hypot(ball.vx, ball.vy) > 480) {
          spawnComicPopup(world, '¡CABEZAZO!', ball.x, ball.y - 48, '#38bdf8', 0.92);
        }
        spawnParticles(world, ball.x, ball.y, 6, ['#ffffff', '#e2e8f0'], 60, 180, 340, [4, 7]);
      }

      ball.angVel = ball.vx * 0.025 + (Math.random() - 0.5) * 6;
      ball.lastTouchTeam = p.team;
      ball.lastTouchPart = part.kind;
      ball.lastTouchCharId = p.characterId;
      world.touchesByChar[p.characterId] = (world.touchesByChar[p.characterId] ?? 0) + 1;
      if (p.team === 1) world.lastTouchCharTeam1 = p.characterId;
      else world.lastTouchCharTeam2 = p.characterId;
    }

    const maxBallSpeed = ball.isPowerShot ? 1620 : 1260;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > maxBallSpeed) {
      ball.vx = (ball.vx / speed) * maxBallSpeed;
      ball.vy = (ball.vy / speed) * maxBallSpeed;
    }

    break;
  }
}

function handlePlayerCollisions(world: WorldState) {
  const players = world.players;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];

      const aCenterY = a.y - (a.role === 'keeper' ? 62 : 92);
      const bCenterY = b.y - (b.role === 'keeper' ? 62 : 92);
      const res = resolveCircleVsCircle(a.x, aCenterY, a.radius + 6, b.x, bCenterY, b.radius + 6);
      if (!res.hit) continue;

      const push = res.overlap * 0.52;
      a.x -= res.nx * push;
      a.y -= res.ny * push * 0.45;
      b.x += res.nx * push;
      b.y += res.ny * push * 0.45;

      if (a.y > GROUND_Y) a.y = GROUND_Y;
      if (b.y > GROUND_Y) b.y = GROUND_Y;

      const relVx = b.vx - a.vx;
      const relVy = b.vy - a.vy;
      const impact = relVx * res.nx + relVy * res.ny;

      if (impact < 0) {
        const jImp = -0.85 * impact;
        a.vx -= jImp * res.nx;
        b.vx += jImp * res.nx;
        a.vy -= jImp * res.ny * 0.55;
        b.vy += jImp * res.ny * 0.55;

        const torqueImpulse = Math.min(2.4, Math.abs(impact) * 0.005);
        a.angVel -= Math.sign(res.nx || 1) * torqueImpulse;
        b.angVel += Math.sign(res.nx || 1) * torqueImpulse;

        if (Math.abs(impact) > 280) {
          a.knockdownTimer = Math.max(a.knockdownTimer, 0.22);
          b.knockdownTimer = Math.max(b.knockdownTimer, 0.22);
          world.screenShake = Math.max(world.screenShake, 5);
          soundEngine.playCollision();
          spawnParticles(
            world,
            (a.x + b.x) / 2,
            (a.y + b.y) / 2 - 90,
            8,
            ['#fde047', '#ffffff'],
            70,
            210,
            320,
            [4, 8]
          );
        }
      }
    }
  }
}

function resolveBallEnvironment(world: WorldState, ball: BallEntity, subDt: number) {
  const season = SEASONS[world.config.season];
  const goalTopY = GROUND_Y - world.currentGoalHeight;
  const isSuperBounce = world.activeModifier === 'super_bounce';
  const isLunar = world.activeModifier === 'lunar_gravity';
  const isBeach = world.activeModifier === 'beach_ball' || world.config.ballStyle === 'beach';
  const isBowling = world.config.ballStyle === 'bowling';
  const isIceFloor = world.activeModifier === 'ice_floor';
  const effectiveBounce = Math.min(0.98, season.bounceFactor + world.currentBounceBoost);

  // Gravity + Strong Wind + Magnus Curve Effect from spin
  const gravityAccel = isLunar ? 420 : isBeach ? 690 : isBowling ? 1160 : 980;
  ball.vy += gravityAccel * subDt;
  if (world.windForce !== 0) {
    ball.vx += world.windForce * subDt;
  }
  // Subtle Magnus spin curve
  ball.vy += ball.angVel * ball.vx * 0.00016 * subDt;
  ball.vx -= ball.angVel * ball.vy * 0.00008 * subDt;

  ball.vx *= Math.pow(isSuperBounce ? 0.998 : isBeach ? 0.994 : 0.9965, subDt * 60);
  ball.x += ball.vx * subDt;
  ball.y += ball.vy * subDt;
  ball.angle += ball.angVel * subDt;
  ball.angVel *= Math.pow(0.988, subDt * 60);

  if (ball.y + ball.radius > GROUND_Y) {
    ball.y = GROUND_Y - ball.radius;
    if (Math.abs(ball.vy) > (isSuperBounce ? 40 : 90)) {
      const impactSpeed = Math.abs(ball.vy);
      ball.vy = -Math.max(isSuperBounce ? 380 : 0, impactSpeed * effectiveBounce);
      soundEngine.playBounce();
      if (isSuperBounce) {
        spawnParticles(world, ball.x, GROUND_Y - 6, 7, ['#22d3ee', '#facc15'], 60, 170, 260, [4, 8]);
      } else if (impactSpeed > 260) {
        spawnParticles(world, ball.x, GROUND_Y - 4, 5, getSurfaceParticleColors(world), 45, 130, 300, [4, 7]);
      }
    } else {
      ball.vy = isSuperBounce ? -320 : 0;
    }
    ball.vx *= isIceFloor ? 0.999 : isSuperBounce ? 0.994 : season.friction;
    ball.angVel = ball.vx / ball.radius;
  }

  if (ball.y - ball.radius < CEILING_Y) {
    ball.y = CEILING_Y + ball.radius;
    ball.vy = Math.abs(ball.vy) * (isSuperBounce ? 0.95 : 0.75);
    soundEngine.playBounce();
  }

  const posts = [
    { x: LEFT_GOAL_LINE_X, y: goalTopY },
    { x: RIGHT_GOAL_LINE_X, y: goalTopY },
  ];

  for (const post of posts) {
    const res = resolveCircleVsCircle(post.x, post.y, POST_RADIUS, ball.x, ball.y, ball.radius);
    if (res.hit) {
      ball.x += res.nx * (res.overlap + 1.5);
      ball.y += res.ny * (res.overlap + 1.5);
      const vn = ball.vx * res.nx + ball.vy * res.ny;
      if (vn < 0) {
        const postRestitution = isSuperBounce ? 2.02 : 1.84;
        ball.vx -= postRestitution * vn * res.nx;
        ball.vy -= postRestitution * vn * res.ny;
        ball.angVel += (Math.random() - 0.5) * 16;
        world.screenShake = Math.max(world.screenShake, 13);
        world.hitStopTimer = 0.04;
        if (ball.lastTouchTeam === 1) world.postHitsP1 += 1;
        else if (ball.lastTouchTeam === 2) world.postHitsP2 += 1;
        soundEngine.playPostClang();
        spawnComicPopup(world, '¡CLANG!', post.x, post.y - 42, '#ffffff', 1.24);
        spawnParticles(world, post.x, post.y, 1, ['#ffffff'], 0, 0, 0, [48, 52], 'ring');
        spawnParticles(world, post.x, post.y, 16, ['#ffffff', '#facc15', '#38bdf8'], 110, 360, 380, [5, 9], 'star');
      }
    }
  }

  if (ball.x < LEFT_GOAL_LINE_X && ball.x > LEFT_GOAL_BACK_X - ball.radius) {
    if (ball.y <= goalTopY && ball.y + ball.radius > goalTopY - 8 && ball.vy > 0) {
      ball.y = goalTopY - 8 - ball.radius;
      ball.vy = -Math.abs(ball.vy) * (isSuperBounce ? 0.85 : 0.55);
      world.netRippleLeft = 1;
      world.netImpactYLeft = goalTopY + 20;
    } else if (ball.y > goalTopY && ball.y - ball.radius < goalTopY + 9 && ball.vy < 0) {
      ball.y = goalTopY + 9 + ball.radius;
      ball.vy = Math.abs(ball.vy) * 0.45;
      world.netRippleLeft = 1;
      world.netImpactYLeft = goalTopY + 20;
    }
  }

  if (ball.x > RIGHT_GOAL_LINE_X && ball.x < RIGHT_GOAL_BACK_X + ball.radius) {
    if (ball.y <= goalTopY && ball.y + ball.radius > goalTopY - 8 && ball.vy > 0) {
      ball.y = goalTopY - 8 - ball.radius;
      ball.vy = -Math.abs(ball.vy) * (isSuperBounce ? 0.85 : 0.55);
      world.netRippleRight = 1;
      world.netImpactYRight = goalTopY + 20;
    } else if (ball.y > goalTopY && ball.y - ball.radius < goalTopY + 9 && ball.vy < 0) {
      ball.y = goalTopY + 9 + ball.radius;
      ball.vy = Math.abs(ball.vy) * 0.45;
      world.netRippleRight = 1;
      world.netImpactYRight = goalTopY + 20;
    }
  }

  if (ball.y < goalTopY) {
    if (ball.x - ball.radius < LEFT_GOAL_BACK_X) {
      ball.x = LEFT_GOAL_BACK_X + ball.radius;
      ball.vx = Math.abs(ball.vx) * (isSuperBounce ? 0.96 : 0.82);
      soundEngine.playBounce();
    }
    if (ball.x + ball.radius > RIGHT_GOAL_BACK_X) {
      ball.x = RIGHT_GOAL_BACK_X - ball.radius;
      ball.vx = -Math.abs(ball.vx) * (isSuperBounce ? 0.96 : 0.82);
      soundEngine.playBounce();
    }
  } else {
    if (ball.x - ball.radius < LEFT_GOAL_BACK_X) {
      ball.x = LEFT_GOAL_BACK_X + ball.radius;
      ball.vx = Math.abs(ball.vx) * 0.25;
      world.netRippleLeft = 1.25;
      world.netImpactYLeft = ball.y;
    }
    if (ball.x + ball.radius > RIGHT_GOAL_BACK_X) {
      ball.x = RIGHT_GOAL_BACK_X - ball.radius;
      ball.vx = -Math.abs(ball.vx) * 0.25;
      world.netRippleRight = 1.25;
      world.netImpactYRight = ball.y;
    }
  }
}

function checkGoalScored(world: WorldState) {
  if (world.scoringTeam !== null) return;
  const goalTopY = GROUND_Y - world.currentGoalHeight;

  for (const ball of world.balls) {
    if (ball.x + ball.radius * 0.35 < LEFT_GOAL_LINE_X - POST_RADIUS && ball.y > goalTopY + 6 && ball.y < GROUND_Y + 12) {
      onGoalScored(world, 2, ball);
      return;
    }
    if (ball.x - ball.radius * 0.35 > RIGHT_GOAL_LINE_X + POST_RADIUS && ball.y > goalTopY + 6 && ball.y < GROUND_Y + 12) {
      onGoalScored(world, 1, ball);
      return;
    }
  }
}

function onGoalScored(world: WorldState, scoringTeam: 1 | 2, scoringBall: BallEntity) {
  world.scoringTeam = scoringTeam;
  world.goalCelebrationTimer = 2.35;
  world.hitStopTimer = 0.045;
  world.screenShake = 18;
  world.crowdExcitement = 1.0;

  if (world.replayBuffer.length > 8) {
    world.replayFrames = world.replayBuffer.slice(-52);
    world.replayCursor = 0;
    world.replayActive = true;
  }

  if (scoringTeam === 1) {
    if (world.p1PowerActive) world.comebackGoalsP1 += 1;
    if (scoringBall.lastTouchPart === 'head') world.headerGoalsP1 += 1;
    world.score1 += 1;
    world.netRippleRight = 1.7;
    world.netImpactYRight = scoringBall.y;
  } else {
    if (scoringBall.lastTouchPart === 'head') world.headerGoalsP2 += 1;
    world.score2 += 1;
    world.netRippleLeft = 1.7;
    world.netImpactYLeft = scoringBall.y;
  }

  const useTeams = world.config.selectionCategory !== 'players';
  const teamDef = useTeams
    ? getTeamById(scoringTeam === 1 ? world.config.p1TeamId : world.config.p2TeamId)
    : null;
  const teamLabel = teamDef ? teamDef.shortName : '';
  const lastTouchCharId =
    scoringBall.lastTouchTeam === scoringTeam
      ? scoringBall.lastTouchCharId ?? (scoringTeam === 1 ? world.lastTouchCharTeam1 : world.lastTouchCharTeam2)
      : scoringTeam === 1
        ? world.lastTouchCharTeam1
        : world.lastTouchCharTeam2;
  const fallbackId = teamDef
    ? teamDef.strikerCharacterId
    : scoringTeam === 1
      ? world.config.p1CharacterId
      : world.config.p2CharacterId;
  const scorerId = lastTouchCharId ?? fallbackId;
  world.goalsByChar[scorerId] = (world.goalsByChar[scorerId] ?? 0) + 1;

  const charName = getCharacterById(scorerId).name;
  const wasPower = scoringBall.isPowerShot && scoringBall.powerOwnerTeam === scoringTeam;
  const scorerDisplay = teamLabel ? `${charName} (${teamLabel})` : charName;
  world.goalBannerText = wasPower
    ? `¡GOLAZO POTENTE DE ${scorerDisplay}!`
    : scoringBall.lastTouchPart === 'head'
      ? `¡GOL DE CABEZA DE ${scorerDisplay}!`
      : `¡GOL DE ${scorerDisplay}!`;

  for (const p of world.players) {
    if (p.team === scoringTeam) {
      p.celebrateTimer = 1.85;
      p.vy = p.role === 'keeper' ? -320 : -520;
      p.grounded = false;
    }
  }

  const confettiColors = teamDef
    ? [teamDef.badgePrimary, teamDef.badgeSecondary, teamDef.badgeAccent, '#facc15', '#ffffff']
    : ['#facc15', '#38bdf8', '#f43f5e', '#4ade80', '#ffffff'];

  const goalX = scoringTeam === 1 ? RIGHT_GOAL_LINE_X : LEFT_GOAL_LINE_X;
  spawnComicPopup(
    world,
    '¡GOLAZO!',
    scoringTeam === 1 ? RIGHT_GOAL_LINE_X - 150 : LEFT_GOAL_LINE_X + 150,
    GROUND_Y - world.currentGoalHeight * 0.55,
    scoringTeam === 1 ? '#38bdf8' : '#fb7185',
    1.65
  );
  spawnParticles(world, goalX, scoringBall.y, 1, ['#facc15', '#ffffff'], 0, 0, 0, [74, 80], 'ring');
  spawnParticles(
    world,
    goalX,
    GROUND_Y - 170,
    82,
    confettiColors,
    180,
    660,
    400,
    [7, 14],
    'star'
  );
  spawnParticles(
    world,
    WORLD_WIDTH / 2,
    220,
    28,
    ['#facc15', '#38bdf8', '#f43f5e', '#4ade80', '#ffffff'],
    140,
    440,
    360,
    [6, 12],
    'square'
  );

  soundEngine.playGoal();
}

export function stepWorld(
  world: WorldState,
  dt: number,
  p1Pressed: boolean,
  p2Pressed: boolean,
  p3Pressed = false,
  p4Pressed = false
): { goalJustFinished: boolean; matchWinner: 1 | 2 | null } {
  const clampedDt = Math.min(dt, 0.04);
  world.time += clampedDt;

  for (const w of world.weather) {
    w.phase += clampedDt * 2.2;
    w.rot += w.rotSpeed * clampedDt;
    if (world.config.season === 'winter') {
      w.x += (w.vx + Math.sin(w.phase) * 24) * clampedDt;
      w.y += w.vy * clampedDt;
    } else if (world.config.season === 'autumn') {
      w.x += (w.vx + Math.sin(w.phase) * 35) * clampedDt;
      w.y += w.vy * clampedDt;
    } else if (world.config.season === 'spring') {
      w.x += w.vx * clampedDt;
      w.y += (w.vy + Math.sin(w.phase * 2) * 30) * clampedDt;
    } else {
      w.x += (w.vx + Math.cos(w.phase) * 14) * clampedDt;
      w.y += w.vy * clampedDt;
    }

    if (w.y > GROUND_Y + 15) {
      w.y = -15;
      w.x = Math.random() * WORLD_WIDTH;
    } else if (w.y < -20) {
      w.y = GROUND_Y;
      w.x = Math.random() * WORLD_WIDTH;
    }
    if (w.x > WORLD_WIDTH + 20) w.x = -15;
    if (w.x < -20) w.x = WORLD_WIDTH + 15;
  }

  world.screenShake = Math.max(0, world.screenShake - clampedDt * 38);
  world.crowdExcitement = Math.max(0.12, world.crowdExcitement - clampedDt * 0.45);
  world.netRippleLeft = Math.max(0, world.netRippleLeft - clampedDt * 2.6);
  world.netRippleRight = Math.max(0, world.netRippleRight - clampedDt * 2.6);
  if (world.comebackBannerTimer > 0) {
    world.comebackBannerTimer = Math.max(0, world.comebackBannerTimer - clampedDt);
  }
  if (world.modifierBannerTimer > 0) {
    world.modifierBannerTimer = Math.max(0, world.modifierBannerTimer - clampedDt);
  }

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life -= clampedDt;
    if (pt.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    pt.vy += pt.gravity * clampedDt;
    pt.x += pt.vx * clampedDt;
    pt.y += pt.vy * clampedDt;
    pt.alpha = Math.max(0, pt.life / pt.maxLife);
  }

  for (let i = world.comicPopups.length - 1; i >= 0; i--) {
    const pop = world.comicPopups[i];
    pop.life -= clampedDt;
    if (pop.life <= 0) {
      world.comicPopups.splice(i, 1);
      continue;
    }
    pop.x += pop.vx * clampedDt;
    pop.y += pop.vy * clampedDt;
    pop.vy *= Math.pow(0.22, clampedDt);
  }

  if (world.hitStopTimer > 0) {
    world.hitStopTimer = Math.max(0, world.hitStopTimer - clampedDt);
    return { goalJustFinished: false, matchWinner: null };
  }

  if (world.scoringTeam !== null) {
    world.goalCelebrationTimer -= clampedDt;
    if (world.replayActive && world.replayFrames.length > 0) {
      world.replayCursor = Math.min(
        world.replayFrames.length - 1,
        world.replayCursor + clampedDt * 24
      );
    }

    const slowScale = world.goalCelebrationTimer > 1.7 ? 0.38 : 1.0;
    const celebDt = clampedDt * slowScale;

    for (const p of world.players) {
      p.vy += 1350 * celebDt;
      p.x += p.vx * celebDt;
      p.y += p.vy * celebDt;
      if (p.y >= GROUND_Y) {
        p.y = GROUND_Y;
        p.vy = 0;
        p.grounded = true;
        if (p.team === world.scoringTeam && p.celebrateTimer > 0.35) {
          p.vy = -410;
          p.grounded = false;
        }
      }
      p.celebrateTimer = Math.max(0, p.celebrateTimer - clampedDt);
      p.vx *= Math.pow(0.2, celebDt);
      p.angle *= Math.pow(0.05, celebDt);
    }

    for (const b of world.balls) {
      resolveBallEnvironment(world, b, celebDt * 0.45);
    }

    if (world.goalCelebrationTimer <= 0) {
      world.replayActive = false;
      if (world.score1 >= world.config.targetGoals || world.score2 >= world.config.targetGoals) {
        world.winner = world.score1 >= world.config.targetGoals ? 1 : 2;
        soundEngine.playVictory();
        return { goalJustFinished: true, matchWinner: world.winner };
      }

      resetPositionsForKickoff(world);
      return { goalJustFinished: true, matchWinner: null };
    }

    return { goalJustFinished: false, matchWinner: null };
  }

  world.elapsedSeconds += clampedDt;

  // Multiball 8-second countdown
  if (world.activeModifier === 'multiball' && world.multiballTimer > 0) {
    world.multiballTimer = Math.max(0, world.multiballTimer - clampedDt);
    if (world.multiballTimer === 0 && world.balls.length > 1) {
      const removed = world.balls.pop();
      if (removed) {
        spawnParticles(world, removed.x, removed.y, 18, ['#fde047', '#ffffff', '#38bdf8'], 90, 280, 260, [5, 10], 'star');
      }
    }
  }

  const p2Action = world.config.mode === '1P' ? computeAiInput(world, clampedDt) : p2Pressed;
  const isFourPlayer = world.config.mode === '4P';
  const isLunar = world.activeModifier === 'lunar_gravity';
  const playerGravity = isLunar ? 860 : 1720;

  for (const p of world.players) {
    p.kickTimer = Math.max(0, p.kickTimer - clampedDt);
    p.kickCooldown = Math.max(0, p.kickCooldown - clampedDt);
    p.chilenaTimer = Math.max(0, p.chilenaTimer - clampedDt);
    p.knockdownTimer = Math.max(0, p.knockdownTimer - clampedDt);

    // Track nearest ball for each player when multiball is active
    let targetBall = world.ball;
    if (world.balls.length > 1) {
      let bestDist = Infinity;
      for (const b of world.balls) {
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < bestDist) {
          bestDist = d;
          targetBall = b;
        }
      }
    }

    if (p.role === 'keeper' && !isFourPlayer) {
      if (shouldAutoKeeperJump(p, targetBall, world)) {
        triggerJumpKick(p, targetBall, world);
      }
      updatePlayerPhysicalBalance(p, targetBall, world, clampedDt, false);
    } else {
      let wantsAction = false;
      if (isFourPlayer) {
        if (p.id === 'p1-striker') wantsAction = p1Pressed;
        else if (p.id === 'p1-keeper' || p.id === 'p1-support') wantsAction = p2Pressed; // Azul 2 (S)
        else if (p.id === 'p2-striker') wantsAction = p3Pressed; // Rojo 1 (ArrowUp)
        else if (p.id === 'p2-keeper' || p.id === 'p2-support') wantsAction = p4Pressed; // Rojo 2 (ArrowDown)
      } else {
        wantsAction = p.team === 1 ? p1Pressed : p2Action;
      }

      if (wantsAction) {
        triggerJumpKick(p, targetBall, world);
      }
      updatePlayerPhysicalBalance(p, targetBall, world, clampedDt, wantsAction);
    }
  }

  const SUBSTEPS = 3;
  const subDt = clampedDt / SUBSTEPS;

  for (let s = 0; s < SUBSTEPS; s++) {
    for (const p of world.players) {
      p.vy += playerGravity * subDt;
      p.x += p.vx * subDt;
      p.y += p.vy * subDt;
      p.angle += p.angVel * subDt;

      if (p.y >= GROUND_Y) {
        if (!p.grounded && Math.abs(p.angle) > 0.62 && p.chilenaTimer <= 0) {
          p.knockdownTimer = Math.max(p.knockdownTimer, 0.22);
        }
        p.y = GROUND_Y;
        p.vy = 0;
        p.grounded = true;
        p.chilenaTimer = 0;

        if (p.angle > 0.66) {
          p.angle = 0.66;
          p.angVel = Math.min(0, p.angVel * 0.25);
        } else if (p.angle < -0.66) {
          p.angle = -0.66;
          p.angVel = Math.max(0, p.angVel * 0.25);
        }
      } else {
        p.grounded = false;
        if (p.chilenaTimer <= 0) {
          if (p.angle > 0.72) {
            p.angle = 0.72;
            p.angVel = Math.min(0, p.angVel);
          } else if (p.angle < -0.72) {
            p.angle = -0.72;
            p.angVel = Math.max(0, p.angVel);
          }
          p.angVel *= Math.pow(0.65, subDt);
        }
      }

      const minPx =
        p.role === 'keeper' && !isFourPlayer ? LEFT_GOAL_BACK_X + p.radius + 18 : LEFT_GOAL_LINE_X + p.radius + 8;
      const maxPx =
        p.role === 'keeper' && !isFourPlayer ? RIGHT_GOAL_BACK_X - p.radius - 18 : RIGHT_GOAL_LINE_X - p.radius - 8;

      if (p.x < minPx) {
        p.x = minPx;
        p.vx = Math.max(0, p.vx);
      } else if (p.x > maxPx) {
        p.x = maxPx;
        p.vx = Math.min(0, p.vx);
      }

      const headClear = p.role === 'keeper' ? 178 : 196;
      if (p.y - headClear < CEILING_Y) {
        p.y = CEILING_Y + headClear;
        p.vy = Math.max(0, p.vy);
      }
    }

    handlePlayerCollisions(world);

    for (const b of world.balls) {
      resolveBallEnvironment(world, b, subDt);
      for (const p of world.players) {
        handleBallPlayerCollision(world, p, b);
      }
    }

    checkGoalScored(world);
    if (world.scoringTeam !== null) break;
  }

  for (const ball of world.balls) {
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const hasFireTrail =
      ball.isPowerShot ||
      world.activeModifier === 'fire_ball' ||
      ((world.config.ballStyle === 'fire' || world.config.ballStyle === 'rainbow') && ballSpeed > 260);

    if (ball.isPowerShot || ballSpeed > 280) {
      ball.trail.push({
        x: ball.x,
        y: ball.y,
        alpha: ball.isPowerShot ? 0.94 : 0.76,
        power: ball.isPowerShot || world.config.ballStyle === 'fire' || world.activeModifier === 'fire_ball',
      });
      if (ball.trail.length > 10) {
        ball.trail.shift();
      }
    }
    if (hasFireTrail) {
      const trailColors =
        world.config.ballStyle === 'rainbow'
          ? ['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#a855f7']
          : ['#fde047', '#f97316', '#ef4444'];
      spawnParticles(
        world,
        ball.x - Math.sign(ball.vx || 1) * 12,
        ball.y + (Math.random() - 0.5) * 18,
        ball.isPowerShot ? 2 : 1,
        trailColors,
        20,
        90,
        -60,
        [5, 9],
        'square'
      );
    }

    for (let i = ball.trail.length - 1; i >= 0; i--) {
      ball.trail[i].alpha -= clampedDt * 4.2;
      if (ball.trail[i].alpha <= 0) {
        ball.trail.splice(i, 1);
      }
    }

    if (ball.powerTrailTimer > 0) {
      ball.powerTrailTimer = Math.max(0, ball.powerTrailTimer - clampedDt);
      if (ball.powerTrailTimer === 0 && ballSpeed < 420 && world.activeModifier !== 'fire_ball') {
        ball.isPowerShot = false;
      }
    }

    if (ballSpeed < 35 && ball.y > GROUND_Y - 68) {
      const nearbyPlayers = world.players.filter(
        (p) => Math.abs(p.x - ball.x) < 110 && p.y > GROUND_Y - 50
      );
      if (nearbyPlayers.length >= 2) {
        world.pinchTimer += clampedDt;
        if (world.pinchTimer > 0.34) {
          ball.vy = -720;
          ball.vx = (Math.random() - 0.5) * 340;
          world.pinchTimer = 0;
          soundEngine.playBounce();
        }
      } else {
        world.pinchTimer = 0;
      }
    } else {
      world.pinchTimer = 0;
    }
  }

  // Record instant goal replay frame buffer (throttled for zero GC stutter)
  world.replaySampleTimer += clampedDt;
  if (world.replaySampleTimer >= 0.036) {
    world.replaySampleTimer = 0;
    world.replayBuffer.push({
      players: world.players.map((p) => ({
        x: p.x,
        y: p.y,
        angle: p.angle,
        facing: p.facing,
        kickTimer: p.kickTimer,
        chilenaTimer: p.chilenaTimer,
        walkPhase: p.walkPhase,
        grounded: p.grounded,
        role: p.role,
        team: p.team,
        heightScale: p.heightScale,
        buildScale: p.buildScale,
        jerseyNumber: p.jerseyNumber,
        palette: p.palette,
      })),
      balls: world.balls.map((b) => ({
        x: b.x,
        y: b.y,
        radius: b.radius,
        angle: b.angle,
        isPowerShot: b.isPowerShot,
      })),
    });
    if (world.replayBuffer.length > 56) {
      world.replayBuffer.shift();
    }
  }

  return { goalJustFinished: false, matchWinner: null };
}

export function computeMatchSummary(world: WorldState): {
  mvpName: string;
  mvpTeamLabel: string;
  mvpReason: string;
  banterLine: string;
} {
  const useTeams = world.config.selectionCategory !== 'players';
  const t1 = useTeams ? getTeamById(world.config.p1TeamId) : null;
  const t2 = useTeams ? getTeamById(world.config.p2TeamId) : null;

  const p1Name = world.config.p1LabelOverride || (t1 ? t1.name : getCharacterById(world.config.p1CharacterId).name);
  const p2Name = world.config.p2LabelOverride || (t2 ? t2.name : getCharacterById(world.config.p2CharacterId).name);

  let bestCharId = world.players[0]?.characterId ?? world.config.p1CharacterId;
  let bestScore = -1;
  let bestTeam: 1 | 2 = world.winner ?? 1;

  for (const p of world.players) {
    const goals = world.goalsByChar[p.characterId] ?? 0;
    const touches = world.touchesByChar[p.characterId] ?? 0;
    const winBonus = world.winner === p.team ? 3 : 0;
    const rating = goals * 10 + touches + winBonus;
    if (rating > bestScore) {
      bestScore = rating;
      bestCharId = p.characterId;
      bestTeam = p.team;
    }
  }

  const mvpGoals = world.goalsByChar[bestCharId] ?? 0;
  const mvpTouches = world.touchesByChar[bestCharId] ?? 0;
  const mvpChar = getCharacterById(bestCharId).name;
  const mvpTeamLabel = bestTeam === 1 ? p1Name : p2Name;
  const mvpReason =
    mvpGoals > 0
      ? `${mvpGoals} ${mvpGoals === 1 ? 'gol' : 'goles'} · ${mvpTouches} toques decisivos`
      : `${mvpTouches} intervenciones clave en el campo`;

  const diff = Math.abs(world.score1 - world.score2);
  const totalPosts = world.postHitsP1 + world.postHitsP2;
  const totalHeaders = world.headerGoalsP1 + world.headerGoalsP2;
  const winnerLabel = world.winner === 1 ? p1Name : p2Name;
  const loserLabel = world.winner === 1 ? p2Name : p1Name;

  let banterLine = `¡Partidazo épico ganado por ${winnerLabel}!`;
  if (diff >= 3) {
    banterLine = `¡Baño de ${winnerLabel} sobre ${loserLabel}! ¿Pide revancha ya?`;
  } else if (diff === 1) {
    banterLine = `¡Por un pelo! ${loserLabel} casi fuerza el empate.`;
  } else if (totalPosts >= 3) {
    banterLine = `¡Festival de palos (${totalPosts})! La madera salvó el marcador.`;
  } else if (totalHeaders >= 2) {
    banterLine = `¡Recital aéreo con ${totalHeaders} goles de cabeza!`;
  } else if (world.comebackGoalsP1 > 0 && world.winner === 1) {
    banterLine = `¡Remontada brutal de ${winnerLabel} con Tiro Potente!`;
  }

  return {
    mvpName: mvpChar,
    mvpTeamLabel,
    mvpReason,
    banterLine,
  };
}
