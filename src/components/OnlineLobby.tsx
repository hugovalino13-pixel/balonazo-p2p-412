import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Link2,
  Lock,
  Play,
  RefreshCw,
  Shield,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { CHARACTERS, getCharacterById } from '../data/characters';
import { SEASONS, SEASON_LIST } from '../data/seasons';
import { BALL_STYLE_INFO } from '../data/shop';
import { CLUB_TEAMS, getTeamById, NATIONAL_TEAMS, SPECIAL_TEAMS } from '../data/teams';
import {
  getPeerPhaseLabel,
  loadOnlineNickname,
  onlineClient,
  saveOnlineNickname,
  type PeerPhase,
} from '../online/onlineClient';
import type {
  BallStyle,
  CharacterPalette,
  MatchConfig,
  OnlineRoomView,
  PlayerProgress,
  RandomFrequency,
  SeasonId,
  SelectionCategory,
  TargetGoals,
  TeamDef,
  TeamFormat,
} from '../types/game';
import { PixelAvatar } from './PixelAvatar';
import { TeamCrest } from './TeamCrest';

interface OnlineLobbyProps {
  baseConfig: MatchConfig;
  progress: PlayerProgress;
  room: OnlineRoomView | null;
  yourSlot: 1 | 2 | null;
  phase: PeerPhase;
  errorMsg: string | null;
  initialJoinCode?: string;
  onClearError: () => void;
  onExitToMenu: () => void;
}

function buildKitPalette(charId: string, kit?: TeamDef['strikerKit']): CharacterPalette {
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

export const OnlineLobby: React.FC<OnlineLobbyProps> = ({
  baseConfig,
  progress,
  room,
  yourSlot,
  phase,
  errorMsg,
  initialJoinCode,
  onClearError,
  onExitToMenu,
}) => {
  const [nickname, setNickname] = useState<string>(() => loadOnlineNickname());
  const [joinCode, setJoinCode] = useState<string>(() => initialJoinCode?.toUpperCase() || '');
  const [pickCat, setPickCat] = useState<'nations' | 'clubs' | 'special'>(
    baseConfig.selectionCategory === 'players' ? 'nations' : baseConfig.selectionCategory
  );
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const autoJoinedRef = React.useRef(false);

  useEffect(() => {
    if (initialJoinCode && !autoJoinedRef.current && !room) {
      autoJoinedRef.current = true;
      onlineClient.joinRoom(nickname, initialJoinCode, baseConfig);
    }
  }, [baseConfig, initialJoinCode, nickname, room]);

  const mySlotObj = room && yourSlot ? room.slots[yourSlot] : null;
  const isHost = yourSlot === 1;
  const phaseLabel = getPeerPhaseLabel(phase, room?.status);

  const copyText = async (text: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      soundEngine.playClick();
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Fallback if clipboard blocked
    }
  };

  const renderPhaseBadge = () => {
    const isOk = phase === 'connected';
    const isBad = phase === 'disconnected';
    const isWait = phase === 'waiting_friend' || phase === 'creating_room' || phase === 'connecting' || phase === 'reconnecting';
    return (
      <span
        className={`px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border ${
          isOk
            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
            : isBad
              ? 'bg-rose-500/20 text-rose-300 border-rose-400/50'
              : isWait
                ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                : 'bg-slate-800 text-slate-300 border-slate-700'
        }`}
      >
        {isBad ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
        {phaseLabel}
      </span>
    );
  };

  const renderSlotCard = (slotNum: 1 | 2) => {
    if (!room) return null;
    const slot = room.slots[slotNum];
    const isMe = yourSlot === slotNum;
    const teamFormat = room.config.teamFormat;
    const isPlayersMode = room.config.selectionCategory === 'players';

    if (!slot) {
      return (
        <div className="bg-slate-950/70 border-2 border-dashed border-slate-700 rounded-2xl p-5 flex flex-col items-center justify-center text-center min-h-[172px]">
          <div className="w-11 h-11 rounded-full bg-slate-800/90 flex items-center justify-center mb-2.5 animate-pulse">
            <Users className="w-5 h-5 text-slate-400" />
          </div>
          <div className="pixel-font text-sm font-bold text-amber-300">
            {phase === 'creating_room' ? 'CREANDO SALA...' : 'ESPERANDO AMIGO...'}
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-[260px]">
            Pásale el código <strong className="text-white">{room.code}</strong> para que entre desde Unirse a sala.
          </p>
        </div>
      );
    }

    const team = getTeamById(slot.teamId);
    const strikerChar = getCharacterById(isPlayersMode ? slot.characterId : team.strikerCharacterId);
    const keeperChar = getCharacterById(isPlayersMode ? slot.characterId : team.keeperCharacterId);
    const strikerPalette = buildKitPalette(strikerChar.id, isPlayersMode ? undefined : team.strikerKit);
    const keeperPalette = buildKitPalette(
      keeperChar.id,
      isPlayersMode ? undefined : teamFormat === '2v2_no_gk' ? team.strikerKit : team.keeperKit
    );

    const accentBorder = slotNum === 1 ? 'border-sky-500/60' : 'border-rose-500/60';
    const badgeColor = slotNum === 1 ? 'text-sky-400' : 'text-rose-400';

    return (
      <div className={`bg-slate-950 border-2 ${accentBorder} rounded-2xl p-4 flex flex-col justify-between gap-3`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`text-[11px] font-black uppercase tracking-wide ${badgeColor}`}>
              {slotNum === 1 ? 'J1 · HOST' : 'J2 · INVITADO'}
            </span>
            {isMe && (
              <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">
                TÚ
              </span>
            )}
          </div>
          <span
            className={`px-2.5 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 ${
              slot.ready
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                : 'bg-slate-800 text-slate-300 border border-slate-700'
            }`}
          >
            {slot.ready ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                LISTO
              </>
            ) : (
              'ELIGIENDO...'
            )}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {!isPlayersMode && <TeamCrest team={team} size={48} />}
          <div className="flex items-end -space-x-2 shrink-0">
            <div className="w-14 h-14 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center">
              <PixelAvatar
                palette={strikerPalette}
                facing={slotNum === 1 ? 1 : -1}
                size={52}
                jerseyNumber={strikerChar.jerseyNumber}
              />
            </div>
            {teamFormat !== '1v1' && (
              <div className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center">
                <PixelAvatar
                  palette={keeperPalette}
                  facing={slotNum === 1 ? 1 : -1}
                  size={36}
                  jerseyNumber={
                    teamFormat === '2v2_no_gk'
                      ? keeperChar.jerseyNumber !== 1
                        ? keeperChar.jerseyNumber
                        : slotNum === 1
                          ? 7
                          : 8
                      : 1
                  }
                />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="pixel-font text-base font-black text-white truncate">{slot.name}</div>
            <div className="text-xs font-bold text-amber-300 truncate">
              {isPlayersMode ? strikerChar.name : `${team.name} (${team.ovr} OVR)`}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {teamFormat === '1v1'
                ? strikerChar.name
                : teamFormat === '2v2_no_gk'
                  ? `${strikerChar.name} + ${keeperChar.name} · Sin portero`
                  : `${strikerChar.name} + ${keeperChar.name}`}
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (room) {
    const activeTeams =
      pickCat === 'nations' ? NATIONAL_TEAMS : pickCat === 'clubs' ? CLUB_TEAMS : SPECIAL_TEAMS;
    const isPlayersMode = room.config.selectionCategory === 'players';
    const inviteUrl =
      typeof window !== 'undefined' && window.location.protocol.startsWith('http')
        ? `${window.location.origin}${window.location.pathname}?sala=${room.code}`
        : '';
    const bothConnected = Boolean(room.slots[1]?.connected && room.slots[2]?.connected);

    return (
      <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col items-center px-4 py-5 md:px-8">
        <div className="w-full max-w-[1280px] flex flex-col gap-5">
          {/* Room Header */}
          <header className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                <Globe className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="pixel-font text-lg md:text-xl font-black text-white">
                    SALA ONLINE
                  </h1>
                  <span className="px-2.5 py-0.5 rounded bg-amber-400 text-slate-950 pixel-font text-sm font-black tracking-widest">
                    {room.code}
                  </span>
                  {renderPhaseBadge()}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Comparte el código con tu amigo · Controles: W, ↑ o Espacio
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => copyText(room.code, 'code')}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                {copiedType === 'code' ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    ¡Código copiado!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-amber-300" />
                    Copiar código
                  </>
                )}
              </button>
              {inviteUrl && (
                <button
                  onClick={() => copyText(inviteUrl, 'link')}
                  className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 text-xs font-bold text-emerald-300 flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedType === 'link' ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-300" />
                      ¡Enlace copiado!
                    </>
                  ) : (
                    <>
                      <Link2 className="w-4 h-4" />
                      Copiar enlace
                    </>
                  )}
                </button>
              )}
              {(phase === 'disconnected' || phase === 'reconnecting') && (
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onClearError();
                    onlineClient.reconnect();
                  }}
                  className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Reconectar
                </button>
              )}
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onlineClient.leaveRoom();
                }}
                className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-xs font-bold text-rose-300 flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Salir de sala
              </button>
            </div>
          </header>

          {errorMsg && (
            <div className="bg-rose-500/15 border border-rose-400/50 text-rose-200 rounded-xl px-4 py-2.5 text-sm font-semibold flex flex-wrap items-center justify-between gap-2">
              <span>{errorMsg}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    onClearError();
                    onlineClient.reconnect();
                  }}
                  className="px-2.5 py-1 rounded bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Reconectar
                </button>
                <button onClick={onClearError} className="text-xs underline cursor-pointer">
                  Cerrar
                </button>
              </div>
            </div>
          )}

          {/* Countdown Banner */}
          {room.status === 'countdown' && (
            <div className="bg-gradient-to-r from-amber-500/25 via-emerald-500/25 to-amber-500/25 border-2 border-amber-400 rounded-2xl p-4 text-center animate-banner-pop">
              <div className="pixel-font text-xl md:text-2xl font-black text-amber-300">
                ¡AMBOS LISTOS! EL PARTIDO EMPIEZA EN {Math.max(1, room.countdownSeconds)}...
              </div>
            </div>
          )}

          {/* Two Player Slots */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {renderSlotCard(1)}
            {renderSlotCard(2)}
          </div>

          {/* Rules (Host editable, Guest read-only summary) + Team Selector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3.5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h2 className="pixel-font text-sm font-bold text-white">Reglas de la Sala</h2>
                <span className="text-[11px] font-bold text-amber-300">
                  {isHost ? 'Tú decides' : 'Controla el Host'}
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Formato</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: '2v2', label: 'Con Portero' },
                      { id: '2v2_no_gk', label: '2v2 Sin Portero' },
                      { id: '1v1', label: 'Solo 1v1' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      disabled={!isHost || room.status !== 'waiting'}
                      onClick={() => {
                        soundEngine.playClick();
                        onlineClient.updateConfig({ teamFormat: f.id as TeamFormat });
                      }}
                      className={`py-2 px-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                        room.config.teamFormat === f.id
                          ? 'bg-amber-400 border-amber-200 text-slate-950'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      } ${isHost && room.status === 'waiting' ? 'cursor-pointer hover:bg-slate-800' : 'opacity-80 cursor-default'}`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Goles para ganar</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([5, 10, 15] as TargetGoals[]).map((g) => (
                    <button
                      key={g}
                      disabled={!isHost || room.status !== 'waiting'}
                      onClick={() => {
                        soundEngine.playClick();
                        onlineClient.updateConfig({ targetGoals: g });
                      }}
                      className={`py-2 rounded-lg border text-xs font-bold ${
                        room.config.targetGoals === g
                          ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      } ${isHost && room.status === 'waiting' ? 'cursor-pointer' : 'opacity-80'}`}
                    >
                      {g} goles
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Estadio / Temporada</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {SEASON_LIST.map((s) => (
                    <button
                      key={s.id}
                      disabled={!isHost || room.status !== 'waiting'}
                      onClick={() => {
                        soundEngine.playClick();
                        onlineClient.updateConfig({ season: s.id as SeasonId });
                      }}
                      className={`py-2 px-2 rounded-lg border text-xs font-bold truncate ${
                        room.config.season === s.id
                          ? 'bg-sky-500 border-sky-300 text-slate-950'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      } ${isHost && room.status === 'waiting' ? 'cursor-pointer' : 'opacity-80'}`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Balón y Caos</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['classic', 'gold', 'fire', 'beach'] as BallStyle[]).map((bId) => (
                    <button
                      key={bId}
                      disabled={!isHost || room.status !== 'waiting'}
                      onClick={() => {
                        soundEngine.playClick();
                        onlineClient.updateConfig({ ballStyle: bId });
                      }}
                      className={`py-1.5 px-2 rounded-lg border text-[11px] font-bold ${
                        (room.config.ballStyle ?? 'classic') === bId
                          ? 'bg-slate-100 border-white text-slate-950'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      } ${isHost && room.status === 'waiting' ? 'cursor-pointer' : 'opacity-80'}`}
                    >
                      {BALL_STYLE_INFO[bId].label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-1.5 mt-2">
                  {(
                    [
                      { id: 'classic_mix', label: 'Mixto' },
                      { id: 'chaos', label: 'Caos' },
                      { id: 'pure_classic', label: 'Clásico' },
                    ] as Array<{ id: RandomFrequency; label: string }>
                  ).map((rf) => (
                    <button
                      key={rf.id}
                      disabled={!isHost || room.status !== 'waiting'}
                      onClick={() => {
                        soundEngine.playClick();
                        onlineClient.updateConfig({ randomFrequency: rf.id });
                      }}
                      className={`py-1.5 rounded-lg border text-[11px] font-bold ${
                        (room.config.randomFrequency ?? 'classic_mix') === rf.id
                          ? 'bg-purple-500 border-purple-300 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      } ${isHost && room.status === 'waiting' ? 'cursor-pointer' : 'opacity-80'}`}
                    >
                      {rf.label}
                    </button>
                  ))}
                </div>
              </div>

              {isHost && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Modo de Plantilla</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      disabled={room.status !== 'waiting'}
                      onClick={() => {
                        soundEngine.playClick();
                        onlineClient.updateConfig({ selectionCategory: 'nations' });
                      }}
                      className={`py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                        room.config.selectionCategory !== 'players'
                          ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      }`}
                    >
                      Equipos / Clubes
                    </button>
                    <button
                      disabled={room.status !== 'waiting'}
                      onClick={() => {
                        soundEngine.playClick();
                        onlineClient.updateConfig({ selectionCategory: 'players' });
                      }}
                      className={`py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                        room.config.selectionCategory === 'players'
                          ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      }`}
                    >
                      Cracks (Individual)
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Your Team Picker */}
            <section className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                  <div>
                    <h2 className="pixel-font text-sm font-bold text-white">Tu Equipo para este Partido</h2>
                    <p className="text-xs text-slate-400">Tu amigo ve tu elección al instante</p>
                  </div>

                  {!isPlayersMode && (
                    <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                      {(
                        [
                          { id: 'nations', label: 'Selecciones' },
                          { id: 'clubs', label: 'Clubes' },
                          { id: 'special', label: 'Especiales' },
                        ] as const
                      ).map((cat) => (
                        <button
                          key={cat.id}
                          onClick={() => {
                            soundEngine.playClick();
                            setPickCat(cat.id);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                            pickCat === cat.id
                              ? 'bg-amber-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {!isPlayersMode ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 max-h-[300px] overflow-y-auto pr-1">
                    {activeTeams.map((t) => {
                      const owned = !t.shopItemId || progress.unlockedShopIds.includes(t.shopItemId);
                      const selected = mySlotObj?.teamId === t.id;
                      return (
                        <button
                          key={t.id}
                          disabled={!owned || room.status !== 'waiting'}
                          onClick={() => {
                            if (!owned) return;
                            soundEngine.playClick();
                            onlineClient.updatePick(pickCat as SelectionCategory, t.id, t.strikerCharacterId);
                          }}
                          className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                            selected
                              ? 'bg-amber-500/20 border-amber-400 text-white'
                              : owned
                                ? 'bg-slate-950 border-slate-800 hover:bg-slate-800 text-slate-200 cursor-pointer'
                                : 'bg-slate-950/50 border-slate-900 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <TeamCrest team={t} size={32} />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold truncate flex items-center gap-1">
                              {t.name}
                              {!owned && <Lock className="w-3 h-3 shrink-0" />}
                            </div>
                            <div className="text-[10px] text-amber-300 font-bold">{t.ovr} OVR</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-3 max-h-[300px] overflow-y-auto pr-1">
                    {CHARACTERS.map((c) => {
                      const selected = mySlotObj?.characterId === c.id;
                      return (
                        <button
                          key={c.id}
                          disabled={room.status !== 'waiting'}
                          onClick={() => {
                            soundEngine.playClick();
                            onlineClient.updatePick('players', mySlotObj?.teamId || 'spain', c.id);
                          }}
                          className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                            selected
                              ? 'bg-amber-500/20 border-amber-400 text-white'
                              : 'bg-slate-950 border-slate-800 hover:bg-slate-800 text-slate-200'
                          }`}
                        >
                          <PixelAvatar palette={c.palette} facing={1} size={36} jerseyNumber={c.jerseyNumber} />
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{c.name}</div>
                            <div className="text-[10px] text-slate-400 truncate">{c.tagline}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Ready / Launch Bar */}
              <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-400">
                  {bothConnected
                    ? room.slots[1]?.ready && room.slots[2]?.ready
                      ? '¡Los dos jugadores están listos!'
                      : 'Cuando ambos pulsen ¡ESTOY LISTO! arrancará el partido.'
                    : 'Esperando a que tu amigo se conecte con el código...'}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                  <button
                    disabled={room.status !== 'waiting'}
                    onClick={() => {
                      soundEngine.playClick();
                      onlineClient.setReady(!mySlotObj?.ready);
                    }}
                    className={`flex-1 sm:flex-none py-3 px-6 rounded-xl pixel-font text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      mySlotObj?.ready
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg'
                        : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-lg'
                    }`}
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    {mySlotObj?.ready ? 'LISTO ✓ (CAMBIAR)' : '¡ESTOY LISTO!'}
                  </button>

                  {isHost && bothConnected && room.status === 'waiting' && (
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        onlineClient.startNow();
                      }}
                      className="py-3 px-5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 pixel-font text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      INICIAR YA
                    </button>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  // Create Room / Join Room Entry Screen
  const defaultTeam = getTeamById(baseConfig.p1TeamId);
  const season = SEASONS[baseConfig.season];

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col items-center px-4 py-6 md:px-8">
      <div className="w-full max-w-[920px] flex flex-col gap-5">
        <header className="bg-slate-900 border border-slate-800 rounded-2xl p-4 md:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <Wifi className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="pixel-font text-lg md:text-2xl font-black text-white">
                  ONLINE CON AMIGOS
                </h1>
                {phase !== 'idle' && renderPhaseBadge()}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Conexión directa P2P (WebRTC) sin servidores externos de pago · Modo local siempre disponible
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              soundEngine.playClick();
              onExitToMenu();
            }}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver al Menú
          </button>
        </header>

        {errorMsg && (
          <div className="bg-rose-500/15 border border-rose-400/50 text-rose-200 rounded-xl px-4 py-3 text-sm font-semibold flex flex-wrap items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <div className="flex items-center gap-2">
              {onlineClient.getRole() && (
                <button
                  onClick={() => {
                    onClearError();
                    onlineClient.reconnect();
                  }}
                  className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Reconectar
                </button>
              )}
              <button onClick={onClearError} className="text-xs underline cursor-pointer">
                Cerrar
              </button>
            </div>
          </div>
        )}

        {/* Profile & Active Config Summary */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <TeamCrest team={defaultTeam} size={48} />
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Tu Apodo
              </label>
              <input
                type="text"
                maxLength={16}
                value={nickname}
                onChange={(e) => {
                  setNickname(e.target.value);
                  saveOnlineNickname(e.target.value);
                }}
                placeholder="Tu apodo"
                className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-bold text-white focus:outline-none focus:border-amber-400 w-52"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 font-semibold">
              {season.name}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 font-semibold">
              {baseConfig.teamFormat === '2v2_no_gk'
                ? '2v2 Sin Portero'
                : baseConfig.teamFormat === '1v1'
                  ? 'Solo 1v1'
                  : 'Con Portero'}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 font-semibold">
              Meta {baseConfig.targetGoals} goles
            </span>
          </div>
        </section>

        {/* 2 Clear Options: Crear sala & Unirse a sala */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Create Room */}
          <div className="bg-slate-900 border border-amber-400/40 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="w-11 h-11 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center mb-3">
                <Shield className="w-6 h-6" />
              </div>
              <h2 className="pixel-font text-lg font-black text-white">CREAR SALA</h2>
              <p className="text-xs text-slate-400 mt-1.5">
                Genera un código corto para pasárselo a tu amigo. Tú serás el Host de la partida.
              </p>
            </div>
            <button
              disabled={phase === 'creating_room' || phase === 'connecting'}
              onClick={() => {
                soundEngine.playClick();
                onClearError();
                onlineClient.createRoom(nickname, baseConfig);
              }}
              className="w-full py-3.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 pixel-font text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Users className="w-4 h-4" />
              {phase === 'creating_room' ? 'CREANDO SALA...' : 'CREAR SALA'}
            </button>
          </div>

          {/* Join Room */}
          <div className="bg-slate-900 border border-sky-500/40 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="w-11 h-11 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center mb-3">
                <Link2 className="w-6 h-6" />
              </div>
              <h2 className="pixel-font text-lg font-black text-white">UNIRSE A SALA</h2>
              <p className="text-xs text-slate-400 mt-1.5">
                Pega aquí el código corto que creó tu amigo para conectar directamente con su sala.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                maxLength={8}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="CÓDIGO (EJ: AB12C)"
                className="flex-1 min-w-0 px-3.5 py-3 rounded-xl bg-slate-950 border border-slate-700 pixel-font text-sm font-black text-amber-300 tracking-widest uppercase text-center focus:outline-none focus:border-sky-400"
              />
              <button
                disabled={joinCode.trim().length < 3 || phase === 'connecting'}
                onClick={() => {
                  soundEngine.playClick();
                  onClearError();
                  onlineClient.joinRoom(nickname, joinCode, baseConfig);
                }}
                className="px-5 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 pixel-font text-sm font-black cursor-pointer transition-colors whitespace-nowrap"
              >
                {phase === 'connecting' ? 'CONECTANDO...' : 'CONECTAR'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
