import Peer, { type DataConnection } from 'peerjs';
import { soundEngine, type SoundEventType } from '../audio/soundEngine';
import type { WorldState } from '../engine/physics';
import type {
  MatchConfig,
  NetWorldSnapshot,
  OnlineRoomView,
  SelectionCategory,
} from '../types/game';

const PLAYER_ID_KEY = 'soccer_random_online_player_id';
const NICKNAME_KEY = 'soccer_random_online_nickname';
const PEER_PREFIX = 'srue26-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export type PeerPhase =
  | 'idle'
  | 'creating_room'
  | 'waiting_friend'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected';

export function getPeerPhaseLabel(phase: PeerPhase, roomStatus?: OnlineRoomView['status']): string {
  switch (phase) {
    case 'creating_room':
      return 'Creando sala...';
    case 'waiting_friend':
      return 'Esperando amigo...';
    case 'connecting':
      return 'Conectando...';
    case 'connected':
      return roomStatus === 'playing' || roomStatus === 'countdown' ? 'En partida' : 'Conectado';
    case 'reconnecting':
      return 'Reconectando...';
    case 'disconnected':
      return 'Desconectado';
    default:
      return 'Listo';
  }
}

export function getOrCreateOnlinePlayerId(): string {
  try {
    const existing = sessionStorage.getItem(PLAYER_ID_KEY);
    if (existing) return existing;
    const generated = `plr_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    sessionStorage.setItem(PLAYER_ID_KEY, generated);
    return generated;
  } catch {
    return `plr_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function loadOnlineNickname(): string {
  try {
    return localStorage.getItem(NICKNAME_KEY) || 'Crack';
  } catch {
    return 'Crack';
  }
}

export function saveOnlineNickname(name: string): void {
  try {
    localStorage.setItem(NICKNAME_KEY, name.trim().slice(0, 16) || 'Crack');
  } catch {
    // Ignore storage errors
  }
}

function generateShortCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().slice(0, 16);
  return cleaned || fallback;
}

type RoomListener = (room: OnlineRoomView | null, yourSlot: 1 | 2 | null) => void;
type WorldListener = (snapshot: NetWorldSnapshot) => void;
type ErrorListener = (message: string, fatal: boolean) => void;
type PhaseListener = (phase: PeerPhase) => void;

class PeerOnlineClient {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private phase: PeerPhase = 'idle';
  private role: 'host' | 'guest' | null = null;
  private room: OnlineRoomView | null = null;
  private yourSlot: 1 | 2 | null = null;
  private playerId = '';
  private playerName = 'Crack';
  private guestInput = false;
  private lastInputSent: boolean | null = null;
  private lastTickSeen = -1;
  private pendingSfx: string[] = [];
  private connectTimeout: ReturnType<typeof setTimeout> | null = null;
  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private lastJoinedCode = '';
  private lastConfig: MatchConfig | null = null;

  private roomListeners = new Set<RoomListener>();
  private worldListeners = new Set<WorldListener>();
  private errorListeners = new Set<ErrorListener>();
  private phaseListeners = new Set<PhaseListener>();

  public getPlayerId(): string {
    if (!this.playerId) {
      this.playerId = getOrCreateOnlinePlayerId();
    }
    return this.playerId;
  }

  public getPhase(): PeerPhase {
    return this.phase;
  }

  public getRole(): 'host' | 'guest' | null {
    return this.role;
  }

  public getRoom(): OnlineRoomView | null {
    return this.room;
  }

  public getYourSlot(): 1 | 2 | null {
    return this.yourSlot;
  }

  public getGuestInput(): boolean {
    return this.guestInput;
  }

  private setPhase(next: PeerPhase) {
    if (this.phase === next) return;
    this.phase = next;
    this.phaseListeners.forEach((cb) => cb(next));
  }

  private emitError(message: string, fatal = false) {
    this.errorListeners.forEach((cb) => cb(message, fatal));
  }

  private emitRoom() {
    this.roomListeners.forEach((cb) => cb(this.room, this.yourSlot));
  }

  private clearTimers() {
    if (this.connectTimeout) {
      clearTimeout(this.connectTimeout);
      this.connectTimeout = null;
    }
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  private destroyPeerInstance() {
    this.clearTimers();
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // Ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Ignore
      }
      this.peer = null;
    }
  }

  private sendConn(payload: unknown) {
    if (!this.conn || !this.conn.open) return false;
    try {
      this.conn.send(payload);
      return true;
    } catch {
      return false;
    }
  }

  private syncHostRoomToGuest() {
    if (this.role !== 'host' || !this.room) return;
    this.sendConn({ type: 'room_state', room: this.room });
    this.emitRoom();
  }

  private startHostCountdown() {
    if (this.role !== 'host' || !this.room || !this.room.slots[1] || !this.room.slots[2]) return;
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }

    const s1 = this.room.slots[1];
    const s2 = this.room.slots[2];
    this.room = {
      ...this.room,
      status: 'countdown',
      countdownSeconds: 2,
      config: {
        ...this.room.config,
        sport: 'soccer',
        mode: '2P',
        difficulty: 'normal',
        p1TeamId: s1.teamId,
        p2TeamId: s2.teamId,
        p1CharacterId: s1.characterId,
        p2CharacterId: s2.characterId,
        p1LabelOverride: s1.name,
        p2LabelOverride: s2.name,
      },
      slots: {
        1: { ...s1, rematchVote: false },
        2: { ...s2, rematchVote: false },
      },
    };
    this.guestInput = false;
    this.pendingSfx = [];
    this.syncHostRoomToGuest();

    let ticks = 2;
    this.countdownTimer = setInterval(() => {
      if (!this.room || this.role !== 'host') {
        if (this.countdownTimer) clearInterval(this.countdownTimer);
        return;
      }
      ticks -= 1;
      if (ticks <= 0) {
        if (this.countdownTimer) {
          clearInterval(this.countdownTimer);
          this.countdownTimer = null;
        }
        this.room = {
          ...this.room,
          status: 'playing',
          countdownSeconds: 0,
        };
        this.syncHostRoomToGuest();
      } else {
        this.room = {
          ...this.room,
          countdownSeconds: ticks,
        };
        this.syncHostRoomToGuest();
      }
    }, 800);
  }

  public createRoom(name: string, config: MatchConfig, forcedCode?: string) {
    this.destroyPeerInstance();
    this.playerName = sanitizeName(name, 'Anfitrión');
    saveOnlineNickname(this.playerName);
    this.lastConfig = config;
    this.role = 'host';
    this.yourSlot = 1;
    this.guestInput = false;
    this.lastTickSeen = -1;

    const code = (forcedCode || generateShortCode()).toUpperCase();
    this.lastJoinedCode = code;

    this.room = {
      code,
      isPublic: false,
      status: 'waiting',
      countdownSeconds: 0,
      config: {
        ...config,
        sport: 'soccer',
        mode: '2P',
        randomMode: 'auto',
      },
      slots: {
        1: {
          slot: 1,
          playerId: this.getPlayerId(),
          name: this.playerName,
          connected: true,
          ready: false,
          selectionCategory: config.selectionCategory,
          teamId: config.p1TeamId,
          characterId: config.p1CharacterId,
          rematchVote: false,
        },
        2: null,
      },
      opponentDisconnected: false,
    };
    this.setPhase(forcedCode ? 'reconnecting' : 'creating_room');
    this.emitRoom();

    try {
      const peer = new Peer(`${PEER_PREFIX}${code}`, {
        config: ICE_CONFIG,
      });
      this.peer = peer;

      this.connectTimeout = setTimeout(() => {
        if (this.phase === 'creating_room' || this.phase === 'reconnecting') {
          this.setPhase('disconnected');
          this.emitError('No se pudo abrir la sala online (la red puede estar bloqueando WebRTC/PeerJS). Puedes seguir jugando en modo local.', false);
        }
      }, 10000);

      peer.on('open', () => {
        if (this.connectTimeout) {
          clearTimeout(this.connectTimeout);
          this.connectTimeout = null;
        }
        this.setPhase(this.conn?.open ? 'connected' : 'waiting_friend');
        this.emitRoom();
      });

      peer.on('connection', (incoming) => {
        if (this.conn && this.conn.open && this.conn.peer !== incoming.peer) {
          try {
            incoming.close();
          } catch {
            // Ignore extra connection
          }
          return;
        }

        this.conn = incoming;

        incoming.on('data', (raw) => {
          const msg = raw as Record<string, unknown>;
          if (!msg || typeof msg.type !== 'string' || !this.room) return;

          if (msg.type === 'guest_hello') {
            this.room = {
              ...this.room,
              opponentDisconnected: false,
              slots: {
                ...this.room.slots,
                2: {
                  slot: 2,
                  playerId: typeof msg.playerId === 'string' ? msg.playerId : incoming.peer,
                  name: sanitizeName(msg.name, 'Amigo'),
                  connected: true,
                  ready: false,
                  selectionCategory:
                    msg.selectionCategory === 'clubs' ||
                    msg.selectionCategory === 'special' ||
                    msg.selectionCategory === 'players'
                      ? msg.selectionCategory
                      : 'nations',
                  teamId: typeof msg.teamId === 'string' ? msg.teamId : 'france',
                  characterId: typeof msg.characterId === 'string' ? msg.characterId : 'enzo',
                  rematchVote: false,
                },
              },
            };
            this.setPhase('connected');
            this.syncHostRoomToGuest();
          } else if (msg.type === 'update_pick' && this.room.status === 'waiting' && this.room.slots[2]) {
            this.room = {
              ...this.room,
              slots: {
                ...this.room.slots,
                2: {
                  ...this.room.slots[2],
                  teamId: typeof msg.teamId === 'string' ? msg.teamId : this.room.slots[2].teamId,
                  characterId:
                    typeof msg.characterId === 'string' ? msg.characterId : this.room.slots[2].characterId,
                  selectionCategory:
                    msg.selectionCategory === 'nations' ||
                    msg.selectionCategory === 'clubs' ||
                    msg.selectionCategory === 'special' ||
                    msg.selectionCategory === 'players'
                      ? msg.selectionCategory
                      : this.room.slots[2].selectionCategory,
                },
              },
            };
            this.syncHostRoomToGuest();
          } else if (msg.type === 'set_ready' && this.room.status === 'waiting' && this.room.slots[2]) {
            this.room = {
              ...this.room,
              slots: {
                ...this.room.slots,
                2: { ...this.room.slots[2], ready: Boolean(msg.ready) },
              },
            };
            this.syncHostRoomToGuest();
            if (this.room.slots[1]?.ready && this.room.slots[2]?.ready) {
              this.startHostCountdown();
            }
          } else if (msg.type === 'input') {
            this.guestInput = Boolean(msg.pressed);
          } else if (msg.type === 'vote_rematch' && this.room.status === 'finished' && this.room.slots[2]) {
            this.room = {
              ...this.room,
              slots: {
                ...this.room.slots,
                2: { ...this.room.slots[2], rematchVote: true },
              },
            };
            this.syncHostRoomToGuest();
            if (this.room.slots[1]?.rematchVote && this.room.slots[2]?.rematchVote) {
              this.startHostCountdown();
            }
          }
        });

        incoming.on('close', () => {
          if (this.conn === incoming) {
            this.conn = null;
          }
          this.guestInput = false;
          if (!this.room) return;
          if (this.room.status === 'waiting') {
            this.room = {
              ...this.room,
              opponentDisconnected: false,
              slots: { ...this.room.slots, 2: null },
            };
            this.setPhase('waiting_friend');
          } else {
            this.room = {
              ...this.room,
              opponentDisconnected: true,
              slots: {
                ...this.room.slots,
                2: this.room.slots[2] ? { ...this.room.slots[2], connected: false } : null,
              },
            };
            this.setPhase('reconnecting');
          }
          this.emitRoom();
        });

        incoming.on('error', () => {
          this.guestInput = false;
          this.setPhase('disconnected');
        });
      });

      peer.on('disconnected', () => {
        if (this.phase !== 'idle') {
          this.setPhase('reconnecting');
          try {
            peer.reconnect();
          } catch {
            this.setPhase('disconnected');
          }
        }
      });

      peer.on('error', (err) => {
        if (this.connectTimeout) {
          clearTimeout(this.connectTimeout);
          this.connectTimeout = null;
        }
        if (err?.type === 'unavailable-id' && !forcedCode) {
          // Retry once with a fresh code
          this.createRoom(name, config, generateShortCode());
          return;
        }
        this.setPhase('disconnected');
        this.emitError('Error de conexión online. Puedes pulsar Reconectar o seguir en modo local.', false);
      });
    } catch {
      this.setPhase('disconnected');
      this.emitError('WebRTC/PeerJS no disponible en esta red. El modo local sigue funcionando al 100%.', false);
    }
  }

  public joinRoom(name: string, code: string, config: MatchConfig) {
    const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanCode.length < 3) {
      this.emitError('Introduce un código de sala válido.', false);
      return;
    }

    this.destroyPeerInstance();
    this.playerName = sanitizeName(name, 'Amigo');
    saveOnlineNickname(this.playerName);
    this.lastConfig = config;
    this.role = 'guest';
    this.yourSlot = 2;
    this.lastJoinedCode = cleanCode;
    this.lastTickSeen = -1;
    this.lastInputSent = null;
    this.setPhase('connecting');

    try {
      const peer = new Peer({ config: ICE_CONFIG });
      this.peer = peer;

      this.connectTimeout = setTimeout(() => {
        if (this.phase === 'connecting' || this.phase === 'reconnecting') {
          this.setPhase('disconnected');
          this.emitError(`No se encontró la sala "${cleanCode}" o la red bloqueó WebRTC.`, false);
        }
      }, 11000);

      peer.on('open', () => {
        const conn = peer.connect(`${PEER_PREFIX}${cleanCode}`, {
          reliable: true,
        });
        this.conn = conn;

        conn.on('open', () => {
          if (this.connectTimeout) {
            clearTimeout(this.connectTimeout);
            this.connectTimeout = null;
          }
          this.setPhase('connected');
          conn.send({
            type: 'guest_hello',
            playerId: this.getPlayerId(),
            name: this.playerName,
            selectionCategory: config.selectionCategory,
            teamId: config.p2TeamId || config.p1TeamId,
            characterId: config.p2CharacterId || config.p1CharacterId,
          });
        });

        conn.on('data', (raw) => {
          const msg = raw as Record<string, unknown>;
          if (!msg || typeof msg.type !== 'string') return;

          if (msg.type === 'room_state' && msg.room) {
            const nextRoom = msg.room as OnlineRoomView;
            if (nextRoom.status === 'countdown') {
              this.lastTickSeen = -1;
              this.lastInputSent = null;
            }
            this.room = nextRoom;
            this.setPhase('connected');
            this.emitRoom();
          } else if (msg.type === 'world_state' && msg.state) {
            const snap = msg.state as NetWorldSnapshot;
            if (snap.tick < this.lastTickSeen) return;
            this.lastTickSeen = snap.tick;
            if (Array.isArray(snap.sfx)) {
              snap.sfx.forEach((evName) => soundEngine.playEvent(evName as SoundEventType));
            }
            this.worldListeners.forEach((cb) => cb(snap));
          } else if (msg.type === 'host_left') {
            this.leaveRoom();
            this.emitError('El anfitrión cerró la sala.', true);
          }
        });

        conn.on('close', () => {
          if (this.conn === conn) {
            this.conn = null;
          }
          if (this.role === 'guest') {
            this.setPhase('disconnected');
            if (this.room) {
              this.room = { ...this.room, opponentDisconnected: true };
              this.emitRoom();
            }
          }
        });

        conn.on('error', () => {
          this.setPhase('disconnected');
          this.emitError('Se perdió la conexión con el anfitrión.', false);
        });
      });

      peer.on('error', () => {
        if (this.connectTimeout) {
          clearTimeout(this.connectTimeout);
          this.connectTimeout = null;
        }
        this.setPhase('disconnected');
        this.emitError(`No se pudo conectar a la sala "${cleanCode}". Revisa el código o pulsa Reconectar.`, false);
      });
    } catch {
      this.setPhase('disconnected');
      this.emitError('WebRTC/PeerJS no disponible en esta red. Puedes jugar en modo local sin problemas.', false);
    }
  }

  public reconnect() {
    if (!this.lastConfig) return;
    this.setPhase('reconnecting');
    if (this.role === 'host' && this.lastJoinedCode) {
      this.createRoom(this.playerName, this.lastConfig, this.lastJoinedCode);
    } else if (this.role === 'guest' && this.lastJoinedCode) {
      this.joinRoom(this.playerName, this.lastJoinedCode, this.lastConfig);
    }
  }

  public updatePick(selectionCategory: SelectionCategory, teamId: string, characterId: string) {
    if (this.role === 'host' && this.room?.status === 'waiting' && this.room.slots[1]) {
      this.room = {
        ...this.room,
        slots: {
          ...this.room.slots,
          1: {
            ...this.room.slots[1],
            selectionCategory,
            teamId,
            characterId,
          },
        },
        config: {
          ...this.room.config,
          p1TeamId: teamId,
          p1CharacterId: characterId,
        },
      };
      this.syncHostRoomToGuest();
    } else if (this.role === 'guest') {
      this.sendConn({ type: 'update_pick', selectionCategory, teamId, characterId });
    }
  }

  public updateConfig(patch: Partial<MatchConfig>) {
    if (this.role !== 'host' || !this.room || this.room.status !== 'waiting') return;
    this.room = {
      ...this.room,
      config: { ...this.room.config, ...patch },
      slots: {
        1: this.room.slots[1] ? { ...this.room.slots[1], ready: false } : null,
        2: this.room.slots[2] ? { ...this.room.slots[2], ready: false } : null,
      },
    };
    this.syncHostRoomToGuest();
  }

  public setReady(ready: boolean) {
    if (this.role === 'host' && this.room?.status === 'waiting' && this.room.slots[1]) {
      this.room = {
        ...this.room,
        slots: {
          ...this.room.slots,
          1: { ...this.room.slots[1], ready },
        },
      };
      this.syncHostRoomToGuest();
      if (this.room.slots[1]?.ready && this.room.slots[2]?.ready) {
        this.startHostCountdown();
      }
    } else if (this.role === 'guest') {
      this.sendConn({ type: 'set_ready', ready });
    }
  }

  public startNow() {
    if (this.role === 'host' && this.room?.status === 'waiting' && this.room.slots[2]) {
      this.startHostCountdown();
    }
  }

  public sendInput(pressed: boolean, force = false) {
    if (this.role !== 'guest') return;
    if (!force && this.lastInputSent === pressed) return;
    this.lastInputSent = pressed;
    this.sendConn({ type: 'input', pressed });
  }

  public queueHostSfx(events: string[]) {
    if (events.length > 0) {
      this.pendingSfx.push(...events);
    }
  }

  public broadcastHostWorld(world: WorldState, tick: number) {
    if (this.role !== 'host') return;
    if (world.winner !== null && this.room && this.room.status === 'playing') {
      this.room = { ...this.room, status: 'finished' };
      this.syncHostRoomToGuest();
    }
    if (!this.conn || !this.conn.open) return;

    const snapshot: NetWorldSnapshot = {
      tick,
      players: world.players.map((p) => ({
        id: p.id,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        vx: Math.round(p.vx * 10) / 10,
        vy: Math.round(p.vy * 10) / 10,
        angle: Math.round(p.angle * 1000) / 1000,
        angVel: Math.round(p.angVel * 100) / 100,
        grounded: p.grounded,
        kickTimer: Math.round(p.kickTimer * 1000) / 1000,
        kickCooldown: Math.round(p.kickCooldown * 1000) / 1000,
        chilenaTimer: Math.round(p.chilenaTimer * 1000) / 1000,
        knockdownTimer: Math.round(p.knockdownTimer * 1000) / 1000,
        walkPhase: Math.round(p.walkPhase * 100) / 100,
        celebrateTimer: Math.round(p.celebrateTimer * 1000) / 1000,
      })),
      balls: world.balls.map((b) => ({
        x: Math.round(b.x * 10) / 10,
        y: Math.round(b.y * 10) / 10,
        vx: Math.round(b.vx * 10) / 10,
        vy: Math.round(b.vy * 10) / 10,
        radius: b.radius,
        angle: Math.round(b.angle * 100) / 100,
        angVel: Math.round(b.angVel * 100) / 100,
        isPowerShot: b.isPowerShot,
        powerOwnerTeam: b.powerOwnerTeam,
        powerTrailTimer: Math.round(b.powerTrailTimer * 100) / 100,
        lastTouchTeam: b.lastTouchTeam,
        trail: b.trail.slice(0, 8),
      })),
      particles: world.particles.slice(-60),
      comicPopups: world.comicPopups,
      crowdExcitement: world.crowdExcitement,
      windForce: world.windForce,
      score1: world.score1,
      score2: world.score2,
      p1PowerActive: world.p1PowerActive,
      p2PowerActive: world.p2PowerActive,
      goalCelebrationTimer: world.goalCelebrationTimer,
      scoringTeam: world.scoringTeam,
      goalBannerText: world.goalBannerText,
      comebackBannerTimer: world.comebackBannerTimer,
      comebackBannerTeam: world.comebackBannerTeam,
      comebackBannerText: world.comebackBannerText,
      activeModifier: world.activeModifier,
      activeModifierLabel: world.activeModifierLabel,
      modifierBannerTimer: world.modifierBannerTimer,
      multiballTimer: world.multiballTimer,
      replayActive: world.replayActive,
      currentGoalHeight: world.currentGoalHeight,
      currentBounceBoost: world.currentBounceBoost,
      screenShake: world.screenShake,
      hitStopTimer: world.hitStopTimer,
      netRippleLeft: world.netRippleLeft,
      netRippleRight: world.netRippleRight,
      netImpactYLeft: world.netImpactYLeft,
      netImpactYRight: world.netImpactYRight,
      elapsedSeconds: world.elapsedSeconds,
      powerShotsP1: world.powerShotsP1,
      powerShotsP2: world.powerShotsP2,
      headerGoalsP1: world.headerGoalsP1,
      headerGoalsP2: world.headerGoalsP2,
      postHitsP1: world.postHitsP1,
      postHitsP2: world.postHitsP2,
      goalsByChar: world.goalsByChar,
      touchesByChar: world.touchesByChar,
      comebackGoalsP1: world.comebackGoalsP1,
      winner: world.winner,
      time: world.time,
      sfx: this.pendingSfx.splice(0, this.pendingSfx.length),
    };

    this.sendConn({ type: 'world_state', state: snapshot });
  }

  public voteRematch() {
    if (this.role === 'host' && this.room?.status === 'finished' && this.room.slots[1]) {
      this.room = {
        ...this.room,
        slots: {
          ...this.room.slots,
          1: { ...this.room.slots[1], rematchVote: true },
        },
      };
      this.syncHostRoomToGuest();
      if (this.room.slots[1]?.rematchVote && this.room.slots[2]?.rematchVote) {
        this.startHostCountdown();
      }
    } else if (this.role === 'guest') {
      this.sendConn({ type: 'vote_rematch' });
    }
  }

  public leaveRoom() {
    if (this.role === 'host' && this.conn?.open) {
      this.sendConn({ type: 'host_left' });
    }
    this.destroyPeerInstance();
    this.room = null;
    this.yourSlot = null;
    this.role = null;
    this.guestInput = false;
    this.lastInputSent = null;
    this.lastTickSeen = -1;
    this.pendingSfx = [];
    this.setPhase('idle');
    this.emitRoom();
  }

  public onRoom(cb: RoomListener): () => void {
    this.roomListeners.add(cb);
    return () => this.roomListeners.delete(cb);
  }

  public onWorld(cb: WorldListener): () => void {
    this.worldListeners.add(cb);
    return () => this.worldListeners.delete(cb);
  }

  public onError(cb: ErrorListener): () => void {
    this.errorListeners.add(cb);
    return () => this.errorListeners.delete(cb);
  }

  public onPhase(cb: PhaseListener): () => void {
    this.phaseListeners.add(cb);
    return () => this.phaseListeners.delete(cb);
  }
}

export const onlineClient = new PeerOnlineClient();
