import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Home,
  Volume2,
  VolumeX,
  Music,
  Zap,
  Trophy,
  Flame,
  Wind,
  Globe,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { CHARACTERS, getCharacterById } from '../data/characters';
import { getTeamById } from '../data/teams';
import { SEASONS } from '../data/seasons';
import {
  computeMatchSummary,
  createWorldState,
  stepWorld,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  WorldState,
} from '../engine/physics';
import { renderWorld } from '../engine/renderer';
import { getPeerPhaseLabel, onlineClient, type PeerPhase } from '../online/onlineClient';
import {
  CharacterPalette,
  GameScreen,
  MatchConfig,
  MatchSnapshot,
  NetWorldSnapshot,
  OnlineRoomView,
  PlayerProgress,
  TeamDef,
} from '../types/game';
import { PixelAvatar } from './PixelAvatar';
import { TeamCrest } from './TeamCrest';

interface GameArenaProps {
  config: MatchConfig;
  progress: PlayerProgress;
  onUpdateProgress: (updater: (prev: PlayerProgress) => PlayerProgress) => string[];
  onMatchComplete?: (info: {
    winner: 1 | 2;
    score1: number;
    score2: number;
    powerShotsP1: number;
  }) => void;
  onExitToMenu: () => void;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  tournamentMatchLabel?: string;
  tournamentButtonLabel?: string;
  onTournamentMatchEnd?: (score1: number, score2: number) => void;
  streakWins?: number;
  onStreakContinue?: (winner: 1 | 2, score1: number, score2: number) => void;
  onlineRoom?: OnlineRoomView | null;
  onlineSlot?: 1 | 2 | null;
  onlinePhase?: PeerPhase;
}

function buildAvatarPalette(charId: string, kit?: TeamDef['strikerKit']): CharacterPalette {
  const base = getCharacterById(charId).palette;
  if (!kit) return base;
  return {
    ...base,
    skin: kit.skinOverride ?? base.skin,
    hair: kit.hairOverride ?? base.hair,
    jerseyPrimary: kit.jerseyPrimary,
    jerseySecondary: kit.jerseySecondary,
    jerseyPattern: kit.jerseyPattern ?? 'solid',
    shorts: kit.shorts,
    socks: kit.socks,
    boots: kit.boots ?? base.boots,
    accessory: kit.accessoryOverride ?? base.accessory,
    accessoryColor: kit.accessoryColorOverride ?? base.accessoryColor,
  };
}

function createInitialSnapshot(config: MatchConfig, world: WorldState): MatchSnapshot {
  return {
    score1: 0,
    score2: 0,
    targetScore: config.targetGoals,
    p1PowerActive: false,
    p2PowerActive: false,
    p1Hp: 100,
    p2Hp: 100,
    tennisPts1: 0,
    tennisPts2: 0,
    goalBannerTeam: null,
    goalBannerText: '',
    comebackBannerTeam: null,
    comebackBannerText: '',
    activeModifier: world.activeModifier,
    activeModifierLabel: world.activeModifierLabel,
    showModifierBanner: world.modifierBannerTimer > 0,
    multiballRemaining: world.multiballTimer,
    replayActive: world.replayActive,
    windForce: world.windForce,
    elapsedSeconds: 0,
    powerShotsP1: 0,
    powerShotsP2: 0,
    headerGoalsP1: 0,
    headerGoalsP2: 0,
    threePointersP1: 0,
    threePointersP2: 0,
    kosP1: 0,
    kosP2: 0,
    postHitsP1: 0,
    postHitsP2: 0,
    mvpName: '',
    mvpTeamLabel: '',
    mvpReason: '',
    banterLine: '',
    winner: null,
    newlyUnlockedIds: [],
  };
}

export const GameArena: React.FC<GameArenaProps> = ({
  config,
  onUpdateProgress,
  onMatchComplete,
  onExitToMenu,
  sfxEnabled,
  musicEnabled,
  onToggleSfx,
  onToggleMusic,
  tournamentMatchLabel,
  tournamentButtonLabel,
  onTournamentMatchEnd,
  streakWins,
  onStreakContinue,
  onlineRoom,
  onlineSlot,
  onlinePhase = 'idle',
}) => {
  const isOnline = Boolean(onlineRoom && onlineSlot);
  const isOnlineHost = isOnline && onlineSlot === 1;
  const isOnlineGuest = isOnline && onlineSlot === 2;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<WorldState>(createWorldState(config));
  const onlineStatusRef = useRef(onlineRoom?.status);
  onlineStatusRef.current = onlineRoom?.status;
  const hostNetTickRef = useRef<number>(0);
  const lastNetPacketTimeRef = useRef<number>(0);
  const lastReplaySampleNetRef = useRef<number>(0);
  const guestHasSnapshotRef = useRef<boolean>(false);
  const guestTargetPlayersRef = useRef<
    Map<string, { x: number; y: number; vx: number; vy: number; angle: number; angVel: number }>
  >(new Map());
  const guestTargetBallsRef = useRef<
    Array<{ x: number; y: number; vx: number; vy: number; angle: number; angVel: number }>
  >([]);
  const keysRef = useRef<{ p1: boolean; p2: boolean; p3: boolean; p4: boolean }>({
    p1: false,
    p2: false,
    p3: false,
    p4: false,
  });
  const touchHoldRef = useRef<{ p1: boolean; p2: boolean; p3: boolean; p4: boolean }>({
    p1: false,
    p2: false,
    p3: false,
    p4: false,
  });
  const screenRef = useRef<GameScreen>('PLAYING');
  const recordedGoalRef = useRef<number>(0);
  const recordedPowerShotsRef = useRef<number>(0);
  const matchCompletedRef = useRef<boolean>(false);
  const lastHudKeyRef = useRef<string>('');

  const [screen, setScreen] = useState<GameScreen>('PLAYING');
  const [snapshot, setSnapshot] = useState<MatchSnapshot>(() =>
    createInitialSnapshot(config, worldRef.current)
  );

  const useTeams = config.selectionCategory !== 'players';
  const p1Team = useTeams ? getTeamById(config.p1TeamId) : null;
  const p2Team = useTeams ? getTeamById(config.p2TeamId) : null;
  const p1Char = getCharacterById(p1Team ? p1Team.strikerCharacterId : config.p1CharacterId);
  const p2Char = getCharacterById(p2Team ? p2Team.strikerCharacterId : config.p2CharacterId);
  const p1Label = config.p1LabelOverride || (p1Team ? p1Team.name : p1Char.name);
  const p2Label = config.p2LabelOverride || (p2Team ? p2Team.name : p2Char.name);
  const p1AvatarPalette = buildAvatarPalette(p1Char.id, p1Team?.strikerKit);
  const p2AvatarPalette = buildAvatarPalette(p2Char.id, p2Team?.strikerKit);
  const season = SEASONS[config.season];

  const syncSnapshot = useCallback(
    (world: WorldState, newlyUnlockedIds: string[] = [], force = false) => {
      const hudKey = `${world.score1}|${world.score2}|${world.p1PowerActive ? 1 : 0}|${world.p2PowerActive ? 1 : 0}|${world.scoringTeam ?? 0}|${world.comebackBannerTimer > 0 ? world.comebackBannerTeam ?? 0 : 0}|${world.activeModifier}|${world.modifierBannerTimer > 0 ? 1 : 0}|${world.replayActive ? 1 : 0}|${world.windForce}|${Math.floor(world.elapsedSeconds)}|${Math.ceil(world.multiballTimer)}|${world.winner ?? 0}`;
      if (!force && newlyUnlockedIds.length === 0 && world.winner === null && hudKey === lastHudKeyRef.current) {
        return;
      }
      lastHudKeyRef.current = hudKey;
      const summary = world.winner !== null ? computeMatchSummary(world) : null;
      setSnapshot((prev) => ({
        score1: world.score1,
        score2: world.score2,
        targetScore: config.targetGoals,
        p1PowerActive: world.p1PowerActive,
        p2PowerActive: world.p2PowerActive,
        p1Hp: 100,
        p2Hp: 100,
        tennisPts1: 0,
        tennisPts2: 0,
        goalBannerTeam: world.scoringTeam,
        goalBannerText: world.goalBannerText,
        comebackBannerTeam: world.comebackBannerTimer > 0 ? world.comebackBannerTeam : null,
        comebackBannerText: world.comebackBannerTimer > 0 ? world.comebackBannerText : '',
        activeModifier: world.activeModifier,
        activeModifierLabel: world.activeModifierLabel,
        showModifierBanner: world.modifierBannerTimer > 0,
        multiballRemaining: world.multiballTimer,
        replayActive: world.replayActive,
        windForce: world.windForce,
        elapsedSeconds: world.elapsedSeconds,
        powerShotsP1: world.powerShotsP1,
        powerShotsP2: world.powerShotsP2,
        headerGoalsP1: world.headerGoalsP1,
        headerGoalsP2: world.headerGoalsP2,
        threePointersP1: 0,
        threePointersP2: 0,
        kosP1: 0,
        kosP2: 0,
        postHitsP1: world.postHitsP1,
        postHitsP2: world.postHitsP2,
        mvpName: summary?.mvpName ?? prev.mvpName,
        mvpTeamLabel: summary?.mvpTeamLabel ?? prev.mvpTeamLabel,
        mvpReason: summary?.mvpReason ?? prev.mvpReason,
        banterLine: summary?.banterLine ?? prev.banterLine,
        winner: world.winner,
        newlyUnlockedIds: newlyUnlockedIds.length > 0 ? newlyUnlockedIds : prev.newlyUnlockedIds,
      }));
    },
    [config.targetGoals]
  );

  const handleRestartMatch = useCallback(() => {
    soundEngine.playClick();
    soundEngine.playWhistle();
    const fresh = createWorldState(config);
    worldRef.current = fresh;
    recordedGoalRef.current = 0;
    recordedPowerShotsRef.current = 0;
    matchCompletedRef.current = false;
    lastHudKeyRef.current = '';
    screenRef.current = 'PLAYING';
    setScreen('PLAYING');
    setSnapshot(createInitialSnapshot(config, fresh));
  }, [config]);

  const togglePause = useCallback(() => {
    if (isOnline || screenRef.current === 'GAME_OVER') return;
    soundEngine.playClick();
    if (screenRef.current === 'PLAYING') {
      screenRef.current = 'PAUSED';
      setScreen('PAUSED');
    } else if (screenRef.current === 'PAUSED') {
      screenRef.current = 'PLAYING';
      setScreen('PLAYING');
    }
  }, [isOnline]);

  // Reset world smoothly when an online rematch transitions back from finished -> countdown/playing
  // and fire kickoff whistle when Host transitions from countdown -> playing
  const prevOnlineStatusRef = useRef(onlineRoom?.status);
  useEffect(() => {
    if (!onlineRoom) return;
    const prevStatus = prevOnlineStatusRef.current;
    prevOnlineStatusRef.current = onlineRoom.status;
    if (prevStatus === 'finished' && (onlineRoom.status === 'countdown' || onlineRoom.status === 'playing')) {
      const fresh = createWorldState(config);
      worldRef.current = fresh;
      hostNetTickRef.current = 0;
      guestHasSnapshotRef.current = false;
      guestTargetPlayersRef.current.clear();
      guestTargetBallsRef.current = [];
      recordedGoalRef.current = 0;
      recordedPowerShotsRef.current = 0;
      matchCompletedRef.current = false;
      lastHudKeyRef.current = '';
      screenRef.current = 'PLAYING';
      setScreen('PLAYING');
      setSnapshot(createInitialSnapshot(config, fresh));
    }
    if (isOnlineHost && prevStatus === 'countdown' && onlineRoom.status === 'playing') {
      soundEngine.playWhistle();
      onlineClient.queueHostSfx(['whistle']);
      onlineClient.broadcastHostWorld(worldRef.current, hostNetTickRef.current++);
    }
  }, [config, isOnlineHost, onlineRoom]);

  // Keyboard listener (W, S, ArrowUp, ArrowDown + Pause Escape/P + R Rematch)
  useEffect(() => {
    const isFourPlayer = !isOnline && config.mode === '4P';

    const syncOnlineInputNow = () => {
      if (!isOnlineGuest) return;
      const active = Boolean(keysRef.current.p1 || touchHoldRef.current.p1);
      onlineClient.sendInput(active);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isOnline) {
        if (
          e.code === 'KeyW' ||
          e.key === 'w' ||
          e.key === 'W' ||
          e.code === 'ArrowUp' ||
          e.key === 'ArrowUp' ||
          e.code === 'Space'
        ) {
          if (e.code === 'ArrowUp' || e.code === 'Space') e.preventDefault();
          keysRef.current.p1 = true;
          syncOnlineInputNow();
        }
        return;
      }

      if (e.code === 'KeyW' || e.key === 'w' || e.key === 'W') {
        keysRef.current.p1 = true;
      }
      if (e.code === 'KeyS' || e.key === 's' || e.key === 'S') {
        if (isFourPlayer) {
          keysRef.current.p2 = true;
        }
      }
      if (e.code === 'ArrowUp' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (isFourPlayer) {
          keysRef.current.p3 = true;
        } else {
          keysRef.current.p2 = true;
        }
      }
      if (e.code === 'ArrowDown' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (isFourPlayer) {
          keysRef.current.p4 = true;
        }
      }
      if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
        togglePause();
      }
      if ((e.code === 'KeyR' || e.key === 'r' || e.key === 'R') && !e.repeat) {
        if (screenRef.current === 'GAME_OVER' && !onTournamentMatchEnd && !onStreakContinue) {
          handleRestartMatch();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isOnline) {
        if (
          e.code === 'KeyW' ||
          e.key === 'w' ||
          e.key === 'W' ||
          e.code === 'ArrowUp' ||
          e.key === 'ArrowUp' ||
          e.code === 'Space'
        ) {
          keysRef.current.p1 = false;
          syncOnlineInputNow();
        }
        return;
      }

      if (e.code === 'KeyW' || e.key === 'w' || e.key === 'W') {
        keysRef.current.p1 = false;
      }
      if (e.code === 'KeyS' || e.key === 's' || e.key === 'S') {
        keysRef.current.p2 = false;
      }
      if (e.code === 'ArrowUp' || e.key === 'ArrowUp') {
        if (isFourPlayer) {
          keysRef.current.p3 = false;
        } else {
          keysRef.current.p2 = false;
        }
      }
      if (e.code === 'ArrowDown' || e.key === 'ArrowDown') {
        keysRef.current.p4 = false;
      }
    };

    const onBlur = () => {
      keysRef.current = { p1: false, p2: false, p3: false, p4: false };
      touchHoldRef.current = { p1: false, p2: false, p3: false, p4: false };
      if (isOnlineGuest) onlineClient.sendInput(false, true);
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      if (isOnlineGuest) onlineClient.sendInput(false, true);
    };
  }, [config.mode, handleRestartMatch, isOnline, isOnlineGuest, onStreakContinue, onTournamentMatchEnd, togglePause]);

  useEffect(() => {
    if (!isOnline) {
      soundEngine.playWhistle();
    }
  }, [isOnline]);

  useEffect(() => {
    const wrapper = canvasWrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const updateCanvasSize = () => {
      const rect = wrapper.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const targetW = Math.min(WORLD_WIDTH, Math.max(800, Math.round(rect.width * dpr)));
      const targetH = Math.min(WORLD_HEIGHT, Math.max(450, Math.round((targetW * WORLD_HEIGHT) / WORLD_WIDTH)));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    updateCanvasSize();
    const ro = new ResizeObserver(updateCanvasSize);
    ro.observe(wrapper);
    window.addEventListener('resize', updateCanvasSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateCanvasSize);
    };
  }, []);

  // Subscribe to Host WebRTC snapshots when playing Online as Guest
  useEffect(() => {
    if (!isOnlineGuest || !onlineSlot) return;

    const unsub = onlineClient.onWorld((net: NetWorldSnapshot) => {
      const world = worldRef.current;
      const prevScoring = world.scoringTeam;
      const isFirstSnap = !guestHasSnapshotRef.current;
      guestHasSnapshotRef.current = true;
      lastNetPacketTimeRef.current = performance.now();

      for (const np of net.players) {
        const target = world.players.find((p) => p.id === np.id);
        if (target) {
          const jumpDist = Math.hypot(np.x - target.x, np.y - target.y);
          if (isFirstSnap || jumpDist > 140) {
            target.x = np.x;
            target.y = np.y;
            target.angle = np.angle;
          }
          guestTargetPlayersRef.current.set(np.id, {
            x: np.x,
            y: np.y,
            vx: np.vx,
            vy: np.vy,
            angle: np.angle,
            angVel: np.angVel,
          });
          target.vx = np.vx;
          target.vy = np.vy;
          target.angVel = np.angVel;
          target.grounded = np.grounded;
          target.kickTimer = np.kickTimer;
          target.kickCooldown = np.kickCooldown;
          target.chilenaTimer = np.chilenaTimer;
          target.knockdownTimer = np.knockdownTimer;
          target.walkPhase = np.walkPhase;
          target.celebrateTimer = np.celebrateTimer;
        }
      }

      if (net.balls.length > 0) {
        while (world.balls.length < net.balls.length) {
          world.balls.push({ ...world.ball, trail: [] });
        }
        while (world.balls.length > net.balls.length) {
          world.balls.pop();
        }
        guestTargetBallsRef.current = net.balls.map((nb) => ({
          x: nb.x,
          y: nb.y,
          vx: nb.vx,
          vy: nb.vy,
          angle: nb.angle,
          angVel: nb.angVel,
        }));
        net.balls.forEach((nb, idx) => {
          const b = world.balls[idx];
          const jumpDist = Math.hypot(nb.x - b.x, nb.y - b.y);
          if (isFirstSnap || jumpDist > 150) {
            b.x = nb.x;
            b.y = nb.y;
            b.angle = nb.angle;
          }
          b.vx = nb.vx;
          b.vy = nb.vy;
          b.radius = nb.radius;
          b.angVel = nb.angVel;
          b.isPowerShot = nb.isPowerShot;
          b.powerOwnerTeam = nb.powerOwnerTeam;
          b.powerTrailTimer = nb.powerTrailTimer;
          b.lastTouchTeam = nb.lastTouchTeam;
          b.trail = nb.trail;
        });
        world.ball = world.balls[0];
      }

      world.particles = net.particles;
      world.comicPopups = net.comicPopups;
      world.crowdExcitement = net.crowdExcitement;
      world.windForce = net.windForce;
      world.score1 = net.score1;
      world.score2 = net.score2;
      world.p1PowerActive = net.p1PowerActive;
      world.p2PowerActive = net.p2PowerActive;
      world.goalCelebrationTimer = net.goalCelebrationTimer;
      world.scoringTeam = net.scoringTeam;
      world.goalBannerText = net.goalBannerText;
      world.comebackBannerTimer = net.comebackBannerTimer;
      world.comebackBannerTeam = net.comebackBannerTeam;
      world.comebackBannerText = net.comebackBannerText;
      world.activeModifier = net.activeModifier;
      world.activeModifierLabel = net.activeModifierLabel;
      world.modifierBannerTimer = net.modifierBannerTimer;
      world.multiballTimer = net.multiballTimer;
      world.replayActive = net.replayActive;
      world.currentGoalHeight = net.currentGoalHeight;
      world.currentBounceBoost = net.currentBounceBoost;
      world.screenShake = net.screenShake;
      world.hitStopTimer = net.hitStopTimer;
      world.netRippleLeft = net.netRippleLeft;
      world.netRippleRight = net.netRippleRight;
      world.netImpactYLeft = net.netImpactYLeft;
      world.netImpactYRight = net.netImpactYRight;
      world.elapsedSeconds = net.elapsedSeconds;
      world.powerShotsP1 = net.powerShotsP1;
      world.powerShotsP2 = net.powerShotsP2;
      world.headerGoalsP1 = net.headerGoalsP1;
      world.headerGoalsP2 = net.headerGoalsP2;
      world.postHitsP1 = net.postHitsP1;
      world.postHitsP2 = net.postHitsP2;
      world.goalsByChar = net.goalsByChar;
      world.touchesByChar = net.touchesByChar;
      world.comebackGoalsP1 = net.comebackGoalsP1;
      world.winner = net.winner;
      world.time = net.time;

      if (!net.replayActive && net.time - lastReplaySampleNetRef.current >= 0.036) {
        lastReplaySampleNetRef.current = net.time;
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
        if (world.replayBuffer.length > 56) world.replayBuffer.shift();
      }

      if (prevScoring === null && net.scoringTeam !== null) {
        world.replayFrames = world.replayBuffer.slice();
        world.replayCursor = 0;
        syncSnapshot(world, [], true);
      }

      const myGoals = world.score2;
      if (myGoals > recordedGoalRef.current) {
        const delta = myGoals - recordedGoalRef.current;
        recordedGoalRef.current = myGoals;
        onUpdateProgress((prev) => ({
          ...prev,
          totalGoals: prev.totalGoals + delta,
        }));
      }

      const myPowers = world.powerShotsP2;
      if (myPowers > recordedPowerShotsRef.current) {
        const delta = myPowers - recordedPowerShotsRef.current;
        recordedPowerShotsRef.current = myPowers;
        onUpdateProgress((prev) => ({
          ...prev,
          powerShotsHit: prev.powerShotsHit + delta,
        }));
      }

      if (net.winner !== null) {
        const userWon = net.winner === 2;
        let newlyUnlocked: string[] = [];
        if (!matchCompletedRef.current) {
          matchCompletedRef.current = true;
          if (userWon) {
            newlyUnlocked = onUpdateProgress((prev) => ({
              ...prev,
              matchesWon: prev.matchesWon + 1,
              summerWins: config.season === 'summer' ? prev.summerWins + 1 : prev.summerWins,
            }));
          }
          onMatchComplete?.({
            winner: userWon ? 1 : 2,
            score1: myGoals,
            score2: world.score1,
            powerShotsP1: myPowers,
          });
        }
        screenRef.current = 'GAME_OVER';
        setScreen('GAME_OVER');
        syncSnapshot(world, newlyUnlocked, true);
      } else {
        syncSnapshot(world);
      }
    });

    return unsub;
  }, [config.season, isOnlineGuest, onMatchComplete, onUpdateProgress, onlineSlot, syncSnapshot]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let hostBroadcastTimer = 0;

    const frame = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(frame);
        return;
      }

      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const world = worldRef.current;
      const canvas = canvasRef.current;

      if (isOnlineGuest) {
        // Lightweight weather & smooth inter-snapshot interpolation + convergence for 60fps+ displays
        for (const wp of world.weather) {
          wp.y += wp.vy * dt;
          wp.x += (wp.vx + world.windForce * 0.18) * dt;
          wp.rot += wp.rotSpeed * dt;
          if (wp.y > 905) {
            wp.y = 10;
            wp.x = Math.random() * WORLD_WIDTH;
          }
          if (wp.x < -10) wp.x = WORLD_WIDTH + 10;
          if (wp.x > WORLD_WIDTH + 10) wp.x = -10;
        }
        if (world.replayActive && world.replayFrames.length > 0) {
          world.replayCursor = Math.min(world.replayFrames.length - 1, world.replayCursor + dt * 20);
        } else if (screenRef.current === 'PLAYING' && world.hitStopTimer <= 0) {
          const sincePacket = now - lastNetPacketTimeRef.current;
          const extrapDt = sincePacket < 70 ? Math.min(0.025, dt) : 0;
          const pull = Math.min(1, dt * 24);

          for (const p of world.players) {
            const target = guestTargetPlayersRef.current.get(p.id);
            if (target) {
              target.x += target.vx * extrapDt;
              target.y = Math.min(915, target.y + target.vy * extrapDt);
              target.angle += target.angVel * extrapDt;
              p.x += (target.x - p.x) * pull;
              p.y += (target.y - p.y) * pull;
              p.angle += (target.angle - p.angle) * pull;
            }
          }
          world.balls.forEach((b, idx) => {
            const target = guestTargetBallsRef.current[idx];
            if (target) {
              target.x += target.vx * extrapDt;
              target.y += target.vy * extrapDt;
              target.angle += target.angVel * extrapDt;
              b.x += (target.x - b.x) * pull;
              b.y += (target.y - b.y) * pull;
              b.angle += (target.angle - b.angle) * pull;
            }
          });
        }
      } else if (isOnlineHost && onlineStatusRef.current !== 'playing') {
        // Keep weather moving smoothly behind online countdown overlay
        for (const wp of world.weather) {
          wp.y += wp.vy * dt;
          wp.x += (wp.vx + world.windForce * 0.18) * dt;
          wp.rot += wp.rotSpeed * dt;
          if (wp.y > 905) {
            wp.y = 10;
            wp.x = Math.random() * WORLD_WIDTH;
          }
          if (wp.x < -10) wp.x = WORLD_WIDTH + 10;
          if (wp.x > WORLD_WIDTH + 10) wp.x = -10;
        }
      } else if (screenRef.current === 'PLAYING') {
        const p1Input = keysRef.current.p1 || touchHoldRef.current.p1;
        const p2Input = isOnlineHost
          ? onlineClient.getGuestInput()
          : keysRef.current.p2 || touchHoldRef.current.p2;
        const p3Input = isOnlineHost ? false : keysRef.current.p3 || touchHoldRef.current.p3;
        const p4Input = isOnlineHost ? false : keysRef.current.p4 || touchHoldRef.current.p4;

        const prevScoring = world.scoringTeam;
        const prevModifier = world.activeModifier;
        if (isOnlineHost) {
          soundEngine.startCapture();
        }
        const result = stepWorld(world, dt, p1Input, p2Input, p3Input, p4Input);
        if (isOnlineHost) {
          onlineClient.queueHostSfx(soundEngine.stopCapture());
          hostBroadcastTimer += dt;
          const importantEvent =
            (prevScoring === null && world.scoringTeam !== null) ||
            result.goalJustFinished ||
            result.matchWinner !== null ||
            prevModifier !== world.activeModifier;
          if (importantEvent || hostBroadcastTimer >= 0.033) {
            hostBroadcastTimer = 0;
            onlineClient.broadcastHostWorld(world, hostNetTickRef.current++);
          }
        }

        const totalP1Goals = world.score1;
        if (totalP1Goals > recordedGoalRef.current) {
          const delta = totalP1Goals - recordedGoalRef.current;
          recordedGoalRef.current = totalP1Goals;
          const unlocked = onUpdateProgress((prev) => ({
            ...prev,
            totalGoals: prev.totalGoals + delta,
          }));
          if (unlocked.length > 0) soundEngine.playUnlock();
        }

        if (world.powerShotsP1 > recordedPowerShotsRef.current) {
          const delta = world.powerShotsP1 - recordedPowerShotsRef.current;
          recordedPowerShotsRef.current = world.powerShotsP1;
          const unlocked = onUpdateProgress((prev) => ({
            ...prev,
            powerShotsHit: prev.powerShotsHit + delta,
          }));
          if (unlocked.length > 0) soundEngine.playUnlock();
        }

        if (prevScoring === null && world.scoringTeam !== null) {
          syncSnapshot(world, [], true);
        }

        if (result.matchWinner !== null) {
          const winTeam = result.matchWinner;
          let newlyUnlocked: string[] = [];
          if (!matchCompletedRef.current) {
            matchCompletedRef.current = true;
            if (winTeam === 1) {
              newlyUnlocked = onUpdateProgress((prev) => ({
                ...prev,
                matchesWon: prev.matchesWon + 1,
                hardWins:
                  config.mode === '1P' && config.difficulty === 'hard'
                    ? prev.hardWins + 1
                    : prev.hardWins,
                summerWins: config.season === 'summer' ? prev.summerWins + 1 : prev.summerWins,
                comebackGoals: prev.comebackGoals + world.comebackGoalsP1,
              }));
              if (newlyUnlocked.length > 0) {
                soundEngine.playUnlock();
              }
            }
            onMatchComplete?.({
              winner: winTeam,
              score1: world.score1,
              score2: world.score2,
              powerShotsP1: world.powerShotsP1,
            });
          }
          screenRef.current = 'GAME_OVER';
          setScreen('GAME_OVER');
          syncSnapshot(world, newlyUnlocked, true);
        } else if (result.goalJustFinished) {
          syncSnapshot(world, [], true);
        } else {
          hudTimer += dt;
          if (hudTimer >= 0.16) {
            hudTimer = 0;
            syncSnapshot(world);
          }
        }
      }

      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderWorld(ctx, world);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [config, isOnlineGuest, isOnlineHost, onMatchComplete, onUpdateProgress, syncSnapshot]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col items-center justify-between px-2.5 py-2 md:px-5 md:py-2.5">
      {/* Top Scoreboard HUD */}
      <header className="w-full max-w-[1520px] bg-slate-900/95 border border-slate-700/80 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-3 shadow-xl">
        {/* Team 1 Score & Power Indicator */}
        <div className="flex items-center gap-3 min-w-[175px]">
          {p1Team ? (
            <TeamCrest team={p1Team} size={40} />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center overflow-hidden">
              <PixelAvatar
                palette={p1AvatarPalette}
                facing={1}
                size={40}
                jerseyNumber={p1Char.jerseyNumber}
              />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-sky-300 tracking-wide">
                {isOnline
                  ? onlineSlot === 1
                    ? `TÚ · ${p1Label}`
                    : `RIVAL · ${p1Label}`
                  : `${config.mode === '4P' ? 'AZUL' : 'J1'} · ${p1Label}`}
              </span>
              {snapshot.p1PowerActive && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-xs font-extrabold animate-comeback">
                  <Zap className="w-3.5 h-3.5" />
                  TIRO POTENTE
                </span>
              )}
            </div>
            <div className="text-xs text-slate-400">
              {isOnline
                ? onlineSlot === 1
                  ? 'W / ↑ / Espacio'
                  : 'En línea'
                : config.mode === '4P'
                  ? 'Teclas W + S'
                  : 'Tecla W'}
            </div>
          </div>
        </div>

        {/* Center Score & Match Info */}
        <div className="flex items-center gap-3 md:gap-7 bg-slate-950/65 border border-slate-800 rounded-xl px-4 py-1.5">
          <div className="pixel-font text-3xl md:text-5xl font-black text-sky-400 tabular-nums leading-none">
            {snapshot.score1}
          </div>
          <div className="text-center px-1.5">
            <div className="text-xs font-semibold text-slate-200 whitespace-nowrap flex items-center justify-center gap-1.5">
              {isOnline && (
                <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                  <Globe className="w-3.5 h-3.5" />
                  Sala {onlineRoom?.code} ·
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-black inline-flex items-center gap-1 ${
                      onlinePhase === 'disconnected'
                        ? 'bg-rose-500/20 text-rose-300'
                        : onlinePhase === 'reconnecting'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {onlinePhase === 'disconnected' ? (
                      <WifiOff className="w-3 h-3" />
                    ) : (
                      <Wifi className="w-3 h-3" />
                    )}
                    {getPeerPhaseLabel(onlinePhase, onlineRoom?.status)}
                  </span>
                </span>
              )}
              {streakWins !== undefined && (
                <span className="inline-flex items-center gap-1 text-orange-300 font-bold">
                  <Flame className="w-3.5 h-3.5" />
                  Racha {streakWins} ·
                </span>
              )}
              <span>
                {tournamentMatchLabel ? `${tournamentMatchLabel} · ` : ''}
                {season.name} · Meta {config.targetGoals}
              </span>
            </div>
            <div className="text-xs text-slate-400 tabular-nums mt-0.5 flex items-center justify-center gap-1.5">
              <span>
                {formatTime(snapshot.elapsedSeconds)} ·{' '}
                {isOnline
                  ? config.teamFormat === '2v2_no_gk'
                    ? 'Online 2v2 Sin Portero'
                    : config.teamFormat === '1v1'
                      ? 'Online 1v1'
                      : 'Online 2v2'
                  : config.mode === '1P'
                    ? `IA ${config.difficulty === 'easy' ? 'Fácil' : config.difficulty === 'normal' ? 'Normal' : 'Difícil'}`
                    : config.mode === '4P'
                      ? config.teamFormat === '2v2_no_gk'
                        ? '4J Sin Portero'
                        : '4J Caos Local'
                      : config.teamFormat === '2v2'
                        ? '2v2 Portero Auto'
                        : config.teamFormat === '2v2_no_gk'
                          ? '2v2 Sin Portero'
                          : '1v1 Local'}
              </span>
              {snapshot.activeModifier !== 'normal' && (
                <span className="text-amber-300 font-bold">· {snapshot.activeModifierLabel}</span>
              )}
              {snapshot.windForce !== 0 && (
                <span className="inline-flex items-center gap-0.5 text-cyan-300 font-bold">
                  <Wind className="w-3.5 h-3.5" />
                  {snapshot.windForce > 0 ? '→' : '←'}
                </span>
              )}
            </div>
          </div>
          <div className="pixel-font text-3xl md:text-5xl font-black text-rose-400 tabular-nums leading-none">
            {snapshot.score2}
          </div>
        </div>

        {/* Team 2 Score & Controls */}
        <div className="flex items-center gap-3 justify-end">
          <div className="text-right">
            <div className="flex items-center justify-end gap-2">
              {snapshot.p2PowerActive && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-xs font-extrabold animate-comeback">
                  <Zap className="w-3.5 h-3.5" />
                  TIRO POTENTE
                </span>
              )}
              <span className="text-sm font-bold text-rose-300 tracking-wide">
                {isOnline
                  ? onlineSlot === 2
                    ? `TÚ · ${p2Label}`
                    : `RIVAL · ${p2Label}`
                  : `${config.mode === '1P' ? 'IA' : config.mode === '4P' ? 'ROJO' : 'J2'} · ${p2Label}`}
              </span>
            </div>
            <div className="text-xs text-slate-400">
              {isOnline
                ? onlineSlot === 2
                  ? 'W / ↑ / Espacio'
                  : 'En línea'
                : config.mode === '1P'
                  ? 'Control CPU'
                  : config.mode === '4P'
                    ? 'Flechas ↑ + ↓'
                    : 'Flecha ↑'}
            </div>
          </div>
          {p2Team ? (
            <TeamCrest team={p2Team} size={40} />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center overflow-hidden">
              <PixelAvatar
                palette={p2AvatarPalette}
                facing={-1}
                size={40}
                jerseyNumber={p2Char.jerseyNumber}
              />
            </div>
          )}

          {/* Utility Buttons */}
          <div className="flex items-center gap-1.5 pl-2 border-l border-slate-800">
            <button
              onClick={onToggleSfx}
              title={sfxEnabled ? 'Silenciar efectos' : 'Activar efectos'}
              aria-label={sfxEnabled ? 'Silenciar efectos' : 'Activar efectos'}
              className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer active:scale-95"
            >
              {sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>
            <button
              onClick={onToggleMusic}
              title={musicEnabled ? 'Apagar música' : 'Activar música arcade'}
              aria-label={musicEnabled ? 'Apagar música' : 'Activar música arcade'}
              className={`p-2.5 rounded-lg transition-colors cursor-pointer active:scale-95 ${
                musicEnabled
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
              }`}
            >
              <Music className="w-4 h-4" />
            </button>
            {isOnline ? (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onExitToMenu();
                }}
                title="Salir de la sala online"
                aria-label="Salir de la sala online"
                className="p-2.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 transition-colors cursor-pointer active:scale-95"
              >
                <Home className="w-4 h-4" />
              </button>
            ) : (
              <>
                <button
                  onClick={togglePause}
                  title="Pausa (P / Esc)"
                  aria-label="Pausa"
                  className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer active:scale-95"
                >
                  {screen === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button
                  onClick={handleRestartMatch}
                  title="Reiniciar partido"
                  aria-label="Reiniciar partido"
                  className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Comeback Power Shot Status Strip */}
      {(snapshot.p1PowerActive || snapshot.p2PowerActive) && (
        <div className="w-full max-w-[1440px] mt-1.5 px-4 py-1 rounded-lg bg-amber-500/15 border border-amber-400/50 flex items-center justify-center gap-3 text-amber-300 text-xs sm:text-sm font-bold">
          <Zap className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            {snapshot.p1PowerActive
              ? `MODO REMONTADA J1 (${p1Label}): ¡Tiro Potente desbloqueado al ir -${snapshot.score2 - snapshot.score1} goles!`
              : `MODO REMONTADA ${config.mode === '1P' ? 'RIVAL' : 'J2'} (${p2Label}): ¡Tiro Potente desbloqueado al ir -${snapshot.score1 - snapshot.score2} goles!`}
          </span>
        </div>
      )}

      {/* Main 16:9 Arena Canvas Container */}
      <main className="relative w-full max-w-[1520px] my-1.5 flex-1 flex items-center justify-center">
        <div
          ref={canvasWrapperRef}
          className="relative aspect-video w-full max-w-[min(1480px,calc(80vh*16/9))] rounded-xl overflow-hidden border-2 border-slate-700/80 bg-slate-900 shadow-2xl"
        >
          <canvas
            ref={canvasRef}
            width={WORLD_WIDTH}
            height={WORLD_HEIGHT}
            className="w-full h-full block pixel-canvas"
          />

          {/* Goal Celebration Banner (positioned clear of top-right PiP replay box) */}
          {snapshot.goalBannerTeam !== null && screen === 'PLAYING' && (
            <div
              className={`pointer-events-none absolute top-4 md:top-5 inset-x-0 flex flex-col items-center justify-center ${
                snapshot.replayActive ? 'pr-[28%]' : ''
              }`}
            >
              <div
                className={`animate-banner-pop px-5 md:px-7 py-2 md:py-2.5 rounded-xl border-2 shadow-2xl pixel-font text-lg sm:text-xl md:text-3xl font-black tracking-wider flex items-center gap-3 ${
                  snapshot.goalBannerTeam === 1
                    ? 'bg-sky-600/95 border-sky-200 text-white'
                    : 'bg-rose-600/95 border-rose-200 text-white'
                }`}
              >
                <Trophy className="w-5 h-5 md:w-6 md:h-6 text-amber-300 shrink-0" />
                <span>{snapshot.goalBannerText}</span>
              </div>
            </div>
          )}

          {/* Comeback Activation Toast */}
          {snapshot.comebackBannerTeam !== null && snapshot.goalBannerTeam === null && screen === 'PLAYING' && (
            <div className="pointer-events-none absolute inset-x-0 top-5 flex justify-center">
              <div className="animate-banner-pop px-6 py-2.5 rounded-lg bg-amber-400 text-slate-950 border-2 border-white shadow-xl pixel-font text-sm md:text-lg font-black animate-comeback flex items-center gap-2">
                <Zap className="w-5 h-5" />
                {snapshot.comebackBannerText}
              </div>
            </div>
          )}

          {/* Random Modifier Banner */}
          {snapshot.showModifierBanner &&
            snapshot.goalBannerTeam === null &&
            snapshot.comebackBannerTeam === null &&
            screen === 'PLAYING' && (
              <div className="pointer-events-none absolute inset-x-0 top-5 flex justify-center">
                <div className="animate-banner-pop px-5 py-2 rounded-lg bg-slate-950/92 text-amber-300 border-2 border-amber-400 shadow-xl pixel-font text-xs md:text-base font-black tracking-wide">
                  ¡MOMENTO RANDOM! {snapshot.activeModifierLabel}
                </div>
              </div>
            )}

          {/* Active Multiball Countdown Strip */}
          {snapshot.multiballRemaining > 0 &&
            !snapshot.showModifierBanner &&
            snapshot.goalBannerTeam === null &&
            screen === 'PLAYING' && (
              <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center">
                <div className="px-4 py-1.5 rounded-lg bg-amber-400/95 text-slate-950 border-2 border-slate-950 shadow-lg pixel-font text-xs font-black tabular-nums">
                  MULTIBALÓN · {Math.ceil(snapshot.multiballRemaining)}s
                </div>
              </div>
            )}

          {/* Online Countdown Overlay */}
          {isOnline && onlineRoom?.status === 'countdown' && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
              <div className="animate-banner-pop px-8 py-4 rounded-2xl bg-slate-950/90 border-2 border-amber-400 text-center shadow-2xl">
                <div className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                  Partido Online · Sala {onlineRoom.code}
                </div>
                <div className="pixel-font text-3xl md:text-4xl font-black text-amber-300 mt-1">
                  {onlineRoom.countdownSeconds > 0 ? onlineRoom.countdownSeconds : '¡YA!'}
                </div>
              </div>
            </div>
          )}

          {/* Online Disconnect / Reconnect Banner */}
          {isOnline &&
            (onlineRoom?.opponentDisconnected ||
              onlinePhase === 'disconnected' ||
              onlinePhase === 'reconnecting') && (
              <div className="absolute inset-x-0 bottom-4 flex justify-center px-3 z-20">
                <div className="px-4 py-2.5 rounded-xl bg-slate-950/95 border border-rose-400/70 text-white text-xs font-bold shadow-2xl flex flex-wrap items-center justify-center gap-3">
                  <span className="flex items-center gap-1.5 text-rose-200">
                    <WifiOff className="w-4 h-4 text-rose-400 shrink-0" />
                    {onlinePhase === 'reconnecting'
                      ? 'Reconectando con la sala...'
                      : onlinePhase === 'disconnected'
                        ? 'Conexión perdida (Desconectado).'
                        : 'El rival se ha desconectado · esperando reconexión...'}
                  </span>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onlineClient.reconnect();
                    }}
                    className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Reconectar
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onExitToMenu();
                    }}
                    className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer"
                  >
                    Volver a local
                  </button>
                </div>
              </div>
            )}

          {/* Pause Overlay */}
          {screen === 'PAUSED' && (
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-20">
              <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-6 text-center shadow-2xl">
                <h2 className="pixel-font text-2xl font-black text-white">PARTIDO EN PAUSA</h2>
                <p className="text-sm text-slate-400 mt-1">
                  {p1Label} {snapshot.score1} - {snapshot.score2} {p2Label}
                </p>

                <div className="mt-6 flex flex-col gap-3">
                  <button
                    onClick={togglePause}
                    className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Play className="w-5 h-5" />
                    Reanudar partido
                  </button>
                  <button
                    onClick={handleRestartMatch}
                    className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reiniciar marcador
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onExitToMenu();
                    }}
                    className="w-full py-3 px-4 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-300 font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Home className="w-4 h-4" />
                    Volver al menú principal
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Victory / Banter & Instant Rematch Modal */}
          {screen === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 z-30">
              <div className="w-full max-w-xl bg-slate-900 border-2 border-amber-400/60 rounded-2xl p-5 md:p-6 text-center shadow-2xl">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-400/20 text-amber-400 mb-2">
                  <Trophy className="w-7 h-7" />
                </div>

                <h2 className="pixel-font text-xl md:text-2xl font-black text-white">
                  {snapshot.winner === 1
                    ? `¡VICTORIA DE ${p1Label.toUpperCase()}!`
                    : config.mode === '1P'
                      ? `¡VICTORIA DE LA IA (${p2Label.toUpperCase()})!`
                      : `¡VICTORIA DE ${p2Label.toUpperCase()}!`}
                </h2>
                <p className="text-sm font-semibold text-amber-300 mt-1">
                  {snapshot.banterLine || `Partido a ${config.targetGoals} goles · ${season.name}`}
                </p>

                {/* Final Score Row */}
                <div className="mt-4 flex items-center justify-center gap-6 bg-slate-950/70 border border-slate-800 rounded-xl py-3 px-5">
                  <div className="flex flex-col items-center">
                    <PixelAvatar
                      palette={p1AvatarPalette}
                      facing={1}
                      size={54}
                      jerseyNumber={p1Char.jerseyNumber}
                    />
                    <span className="text-xs font-bold text-sky-400 mt-1">{p1Label}</span>
                  </div>
                  <div className="pixel-font text-4xl font-black text-white tabular-nums">
                    {snapshot.score1} - {snapshot.score2}
                  </div>
                  <div className="flex flex-col items-center">
                    <PixelAvatar
                      palette={p2AvatarPalette}
                      facing={-1}
                      size={54}
                      jerseyNumber={p2Char.jerseyNumber}
                    />
                    <span className="text-xs font-bold text-rose-400 mt-1">{p2Label}</span>
                  </div>
                </div>

                {/* Match MVP Card */}
                {snapshot.mvpName && (
                  <div className="mt-3 bg-amber-500/10 border border-amber-400/40 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-left">
                    <div>
                      <div className="text-[11px] font-bold text-amber-300 uppercase tracking-wide">
                        MVP del Partido · {snapshot.mvpTeamLabel}
                      </div>
                      <div className="pixel-font text-sm font-black text-white">{snapshot.mvpName}</div>
                    </div>
                    <div className="text-xs text-slate-300 font-semibold text-right">
                      {snapshot.mvpReason}
                    </div>
                  </div>
                )}

                {/* Post-Match Stats */}
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-slate-800/70 rounded-lg py-2 px-2.5">
                    <div className="text-slate-400">De cabeza</div>
                    <div className="font-bold text-sky-300 tabular-nums mt-0.5">
                      {snapshot.headerGoalsP1} - {snapshot.headerGoalsP2}
                    </div>
                  </div>
                  <div className="bg-slate-800/70 rounded-lg py-2 px-2.5">
                    <div className="text-slate-400">Al palo</div>
                    <div className="font-bold text-rose-300 tabular-nums mt-0.5">
                      {snapshot.postHitsP1} - {snapshot.postHitsP2}
                    </div>
                  </div>
                  <div className="bg-slate-800/70 rounded-lg py-2 px-2.5">
                    <div className="text-slate-400">Remates Fuego</div>
                    <div className="font-bold text-amber-300 tabular-nums mt-0.5">
                      {snapshot.powerShotsP1} - {snapshot.powerShotsP2}
                    </div>
                  </div>
                  <div className="bg-slate-800/70 rounded-lg py-2 px-2.5">
                    <div className="text-slate-400">Recompensa</div>
                    <div className="font-bold text-emerald-300 tabular-nums mt-0.5">
                      +{(!isOnline && snapshot.winner === 1) || (isOnline && snapshot.winner === onlineSlot) ? 35 : 15} monedas
                    </div>
                  </div>
                </div>

                {snapshot.newlyUnlockedIds.length > 0 && (
                  <div className="mt-3 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-left">
                    <div className="text-xs font-bold text-emerald-300">
                      ¡Nuevo personaje desbloqueado!
                    </div>
                    <div className="mt-1 flex flex-wrap gap-3">
                      {snapshot.newlyUnlockedIds.map((id) => {
                        const c = CHARACTERS.find((item) => item.id === id);
                        if (!c) return null;
                        return (
                          <div key={id} className="flex items-center gap-2 text-sm font-bold text-white">
                            <PixelAvatar palette={c.palette} facing={1} size={34} />
                            <span>{c.name}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="mt-5 flex flex-col sm:flex-row gap-3">
                  {isOnline && onlineRoom && onlineSlot ? (
                    (() => {
                      const votes =
                        (onlineRoom.slots[1]?.rematchVote ? 1 : 0) +
                        (onlineRoom.slots[2]?.rematchVote ? 1 : 0);
                      const iVoted = Boolean(onlineRoom.slots[onlineSlot]?.rematchVote);
                      return (
                        <button
                          disabled={iVoted}
                          onClick={() => {
                            soundEngine.playClick();
                            onlineClient.voteRematch();
                          }}
                          className={`flex-1 py-3 px-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors ${
                            iVoted
                              ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 cursor-default'
                              : 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                          }`}
                        >
                          <RotateCcw className="w-4 h-4" />
                          {iVoted ? `Esperando al rival (${votes}/2)` : `Revancha Online (${votes}/2)`}
                        </button>
                      );
                    })()
                  ) : onTournamentMatchEnd ? (
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        onTournamentMatchEnd(snapshot.score1, snapshot.score2);
                      }}
                      className="flex-1 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Trophy className="w-4 h-4" />
                      {tournamentButtonLabel || 'Continuar Torneo'}
                    </button>
                  ) : onStreakContinue && snapshot.winner ? (
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        onStreakContinue(snapshot.winner!, snapshot.score1, snapshot.score2);
                      }}
                      className="flex-1 py-3 px-4 rounded-xl bg-orange-400 hover:bg-orange-300 text-slate-950 font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Flame className="w-4 h-4" />
                      {snapshot.winner === 1 ? 'Siguiente Rival (Racha)' : 'Ver Resultado de Racha'}
                    </button>
                  ) : (
                    <button
                      onClick={handleRestartMatch}
                      className="flex-1 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Revancha rápida (R)
                    </button>
                  )}
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onExitToMenu();
                    }}
                    className="flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Home className="w-4 h-4" />
                    Menú principal
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Touch / Mouse Arcade Action Strip (min 44px touch targets) */}
      {isOnline ? (
        <footer className="w-full max-w-[1520px] flex items-center justify-between gap-3 pt-1">
          <button
            onPointerDown={() => {
              touchHoldRef.current.p1 = true;
              if (isOnlineGuest) onlineClient.sendInput(true);
            }}
            onPointerUp={() => {
              touchHoldRef.current.p1 = false;
              if (isOnlineGuest) onlineClient.sendInput(Boolean(keysRef.current.p1));
            }}
            onPointerLeave={() => {
              touchHoldRef.current.p1 = false;
              if (isOnlineGuest) onlineClient.sendInput(Boolean(keysRef.current.p1));
            }}
            onPointerCancel={() => {
              touchHoldRef.current.p1 = false;
              if (isOnlineGuest) onlineClient.sendInput(Boolean(keysRef.current.p1));
            }}
            className={`min-h-[44px] flex-1 sm:flex-none sm:min-w-[260px] px-6 py-2.5 rounded-xl font-bold text-sm border transition-colors cursor-pointer select-none touch-none ${
              onlineSlot === 2
                ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400/50'
                : 'bg-sky-600 hover:bg-sky-500 text-white border-sky-400/50'
            }`}
          >
            SALTAR / CHUTAR [W / ↑ / ESPACIO]
          </button>

          <div className="text-xs text-slate-400 hidden md:block">
            Controlas al {onlineSlot === 1 ? 'Equipo Azul (Izquierda)' : 'Equipo Rojo (Derecha)'} · Sala {onlineRoom?.code}
          </div>

          <button
            onClick={() => {
              soundEngine.playClick();
              onExitToMenu();
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Salir
          </button>
        </footer>
      ) : (
        <footer className="w-full max-w-[1520px] flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <button
              onPointerDown={() => {
                touchHoldRef.current.p1 = true;
              }}
              onPointerUp={() => {
                touchHoldRef.current.p1 = false;
              }}
              onPointerLeave={() => {
                touchHoldRef.current.p1 = false;
              }}
              onPointerCancel={() => {
                touchHoldRef.current.p1 = false;
              }}
              className={`min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm border transition-colors cursor-pointer select-none touch-none ${
                snapshot.p1PowerActive
                  ? 'bg-amber-400 text-slate-950 border-white shadow-lg'
                  : 'bg-sky-600 hover:bg-sky-500 text-white border-sky-400/50'
              }`}
            >
              {config.mode === '4P' ? 'AZUL 1 [W]' : 'SALTAR / CHUTAR J1 [W]'}
            </button>

            {config.mode === '4P' && (
              <button
                onPointerDown={() => {
                  touchHoldRef.current.p2 = true;
                }}
                onPointerUp={() => {
                  touchHoldRef.current.p2 = false;
                }}
                onPointerLeave={() => {
                  touchHoldRef.current.p2 = false;
                }}
                onPointerCancel={() => {
                  touchHoldRef.current.p2 = false;
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm border bg-sky-800 hover:bg-sky-700 text-white border-sky-400/40 transition-colors cursor-pointer select-none touch-none"
              >
                AZUL 2 [S]
              </button>
            )}
          </div>

          <div className="text-xs text-slate-400 text-center hidden xl:block">
            {config.mode === '4P' ? (
              <>
                <span>Azul: W + S</span>
                <span className="mx-2">·</span>
                <span>Rojo: Flecha ↑ + ↓</span>
              </>
            ) : (
              <>
                <span>J1: Tecla W</span>
                <span className="mx-2">·</span>
                <span>{config.mode === '1P' ? 'Rival: IA automática' : 'J2: Flecha Arriba (↑)'}</span>
              </>
            )}
            <span className="mx-2">·</span>
            <span>Pausa: Esc / P</span>
            <span className="mx-2">·</span>
            <span>Revancha: R</span>
          </div>

          {config.mode === '4P' ? (
            <div className="flex items-center gap-2">
              <button
                onPointerDown={() => {
                  touchHoldRef.current.p3 = true;
                }}
                onPointerUp={() => {
                  touchHoldRef.current.p3 = false;
                }}
                onPointerLeave={() => {
                  touchHoldRef.current.p3 = false;
                }}
                onPointerCancel={() => {
                  touchHoldRef.current.p3 = false;
                }}
                className={`min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm border transition-colors cursor-pointer select-none touch-none ${
                  snapshot.p2PowerActive
                    ? 'bg-amber-400 text-slate-950 border-white shadow-lg'
                    : 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400/50'
                }`}
              >
                ROJO 1 [↑]
              </button>
              <button
                onPointerDown={() => {
                  touchHoldRef.current.p4 = true;
                }}
                onPointerUp={() => {
                  touchHoldRef.current.p4 = false;
                }}
                onPointerLeave={() => {
                  touchHoldRef.current.p4 = false;
                }}
                onPointerCancel={() => {
                  touchHoldRef.current.p4 = false;
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm border bg-rose-800 hover:bg-rose-700 text-white border-rose-400/40 transition-colors cursor-pointer select-none touch-none"
              >
                ROJO 2 [↓]
              </button>
            </div>
          ) : config.mode === '2P' ? (
            <button
              onPointerDown={() => {
                touchHoldRef.current.p2 = true;
              }}
              onPointerUp={() => {
                touchHoldRef.current.p2 = false;
              }}
              onPointerLeave={() => {
                touchHoldRef.current.p2 = false;
              }}
              onPointerCancel={() => {
                touchHoldRef.current.p2 = false;
              }}
              className={`min-h-[44px] px-5 py-2.5 rounded-xl font-bold text-sm border transition-colors cursor-pointer select-none touch-none ${
                snapshot.p2PowerActive
                  ? 'bg-amber-400 text-slate-950 border-white shadow-lg'
                  : 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400/50'
              }`}
            >
              SALTAR / CHUTAR J2 [↑]
            </button>
          ) : (
            <button
              onClick={() => {
                soundEngine.playClick();
                onExitToMenu();
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Menú
            </button>
          )}
        </footer>
      )}
    </div>
  );
};
