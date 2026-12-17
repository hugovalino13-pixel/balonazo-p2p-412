import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Users,
  Bot,
  Volume2,
  VolumeX,
  Music,
  Sparkles,
  Snowflake,
  Sun,
  Flower2,
  Leaf,
  Zap,
  Shield,
  Flag,
  UserCheck,
  ArrowLeftRight,
  Shuffle,
  SlidersHorizontal,
  Trophy,
  Flame,
  Coins,
  ShoppingBag,
  Target,
  Award,
  X,
  CheckCircle2,
  Dices,
  Lock,
  Globe,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { CHARACTERS, getCharacterById } from '../data/characters';
import {
  BALL_STYLE_INFO,
  ROULETTE_COST,
  SHOP_ITEMS,
  TOURNAMENT_CUPS,
} from '../data/shop';
import {
  CLUB_TEAMS,
  getTeamById,
  NATIONAL_TEAMS,
  SPECIAL_TEAMS,
  TEAMS,
} from '../data/teams';
import { SEASONS, SEASON_LIST } from '../data/seasons';
import { drawCharacterPixelModel } from '../engine/renderer';
import {
  BallStyle,
  CharacterPalette,
  Difficulty,
  MatchConfig,
  PlayerProgress,
  RandomFrequency,
  SeasonId,
  SelectionCategory,
  TargetGoals,
  TeamDef,
  TeamFormat,
  TournamentPlayer,
} from '../types/game';
import { PixelAvatar } from './PixelAvatar';
import { TeamCrest } from './TeamCrest';

interface MainMenuProps {
  initialConfig: MatchConfig;
  progress: PlayerProgress;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  onUpdateProgress: (updater: (prev: PlayerProgress) => PlayerProgress) => string[];
  onStartMatch: (config: MatchConfig) => void;
  onStartFriendsCup: (players: TournamentPlayer[], baseConfig: MatchConfig) => void;
  onStartCup8: (cupId: string, userTeamId: string, baseConfig: MatchConfig) => void;
  onStartStreak: (baseConfig: MatchConfig) => void;
  onOpenOnline: (baseConfig: MatchConfig) => void;
}

type MenuPlayPreset =
  | '1p'
  | '1v1_local'
  | '2v2_auto'
  | '2v2_no_gk'
  | '4p_chaos'
  | 'copa'
  | 'torneo8'
  | 'racha';

type ActiveModal = 'none' | 'shop' | 'trophies' | 'missions';

function buildPreviewPalette(charId: string, kit?: TeamDef['strikerKit']): CharacterPalette {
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

const LiveHeroBannerCanvas: React.FC<{
  seasonId: SeasonId;
  p1Palette: CharacterPalette;
  p2Palette: CharacterPalette;
  p1Num: number;
  p2Num: number;
}> = ({ seasonId, p1Palette, p2Palette, p1Num, p2Num }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const loop = (now: number) => {
      const t = (now - start) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      const season = SEASONS[seasonId];

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;

      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
      skyGrad.addColorStop(0, season.skyTop);
      skyGrad.addColorStop(1, season.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h * 0.72);

      // Subtle pixel stars or clouds
      if (seasonId === 'winter') {
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 18; i++) {
          const sx = (i * 53) % w;
          const sy = 10 + ((i * 23) % 55);
          ctx.fillRect(sx, sy, 2, 2);
        }
      }

      // Turf stripes
      const turfY = Math.round(h * 0.72);
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = i % 2 === 0 ? season.turfLight : season.turfDark;
        ctx.fillRect((i * w) / 12, turfY, w / 12 + 1, h - turfY);
      }
      ctx.fillStyle = season.lineColor;
      ctx.fillRect(0, turfY + 6, w, 2);

      // Bouncing soccer ball trajectory between two voxel players
      const cycle = t * 1.9;
      const ballX = w * 0.5 + Math.sin(cycle) * 145;
      const ballY = turfY - 22 - Math.abs(Math.cos(cycle * 2)) * 58;

      const p1Jump = Math.max(0, Math.sin(cycle - 0.3)) * 14;
      const p2Jump = Math.max(0, -Math.sin(cycle + 0.3)) * 14;

      ctx.save();
      ctx.translate(w * 0.28, turfY + 6 - p1Jump);
      ctx.rotate(Math.sin(t * 5) * 0.14);
      ctx.scale(0.86, 0.86);
      drawCharacterPixelModel(
        ctx,
        p1Palette,
        1,
        Math.max(0, Math.sin(cycle * 2)),
        t * 5,
        'striker',
        40,
        -10,
        false,
        t,
        p1Jump > 4,
        false,
        seasonId === 'winter',
        false,
        p1Num
      );
      ctx.restore();

      ctx.save();
      ctx.translate(w * 0.72, turfY + 6 - p2Jump);
      ctx.rotate(Math.cos(t * 5) * 0.14);
      ctx.scale(0.86, 0.86);
      drawCharacterPixelModel(
        ctx,
        p2Palette,
        -1,
        Math.max(0, -Math.sin(cycle * 2)),
        t * 5,
        'striker',
        40,
        -10,
        false,
        t,
        p2Jump > 4,
        false,
        seasonId === 'winter',
        false,
        p2Num
      );
      ctx.restore();

      // Voxel Ball
      ctx.save();
      ctx.translate(ballX, ballY);
      ctx.rotate(t * 6);
      ctx.fillStyle = season.ballPrimary;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = season.ballSecondary;
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [seasonId, p1Palette, p2Palette, p1Num, p2Num]);

  return (
    <canvas
      ref={canvasRef}
      width={720}
      height={144}
      className="w-full h-24 md:h-28 rounded-xl border border-slate-700/80 block pixel-canvas"
    />
  );
};

const SeasonMiniPreview: React.FC<{ seasonId: SeasonId }> = ({ seasonId }) => {
  if (seasonId === 'winter') {
    return (
      <svg viewBox="0 0 120 44" className="w-full h-10 rounded-md border border-slate-700/80" aria-hidden="true">
        <rect width="120" height="30" fill="#0f2354" />
        <circle cx="102" cy="10" r="5" fill="#fef08a" />
        <circle cx="22" cy="8" r="1.2" fill="#ffffff" />
        <circle cx="58" cy="6" r="1.2" fill="#ffffff" />
        <rect x="0" y="25" width="120" height="6" fill="#475569" />
        <polygon points="34,26 24,26 29,12" fill="#15803d" />
        <rect x="20" y="26" width="4" height="3" fill="#dc2626" />
        <rect x="0" y="30" width="120" height="14" fill="#dbeafe" />
        <rect x="16" y="30" width="14" height="14" fill="#bfdbfe" />
        <rect x="56" y="30" width="14" height="14" fill="#bfdbfe" />
      </svg>
    );
  }
  if (seasonId === 'summer') {
    return (
      <svg viewBox="0 0 120 44" className="w-full h-10 rounded-md border border-slate-700/80" aria-hidden="true">
        <rect width="120" height="30" fill="#0ea5e9" />
        <circle cx="100" cy="11" r="6" fill="#fde047" />
        <rect x="0" y="25" width="120" height="6" fill="#92400e" />
        <rect x="24" y="15" width="3" height="13" fill="#78350f" />
        <rect x="16" y="13" width="18" height="3" fill="#16a34a" />
        <rect x="0" y="30" width="120" height="14" fill="#22c55e" />
        <rect x="20" y="30" width="16" height="14" fill="#16a34a" />
        <rect x="70" y="30" width="16" height="14" fill="#16a34a" />
      </svg>
    );
  }
  if (seasonId === 'spring') {
    return (
      <svg viewBox="0 0 120 44" className="w-full h-10 rounded-md border border-slate-700/80" aria-hidden="true">
        <rect width="120" height="30" fill="#38bdf8" />
        <rect x="18" y="8" width="18" height="5" fill="#ffffff" rx="2" />
        <rect x="76" y="11" width="22" height="5" fill="#ffffff" rx="2" />
        <rect x="0" y="25" width="120" height="6" fill="#854d27" />
        <circle cx="30" cy="21" r="6" fill="#16a34a" />
        <rect x="0" y="30" width="120" height="14" fill="#34d399" />
        <rect x="20" y="30" width="16" height="14" fill="#10b981" />
        <circle cx="44" cy="36" r="1.5" fill="#f472b6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 44" className="w-full h-10 rounded-md border border-slate-700/80" aria-hidden="true">
      <rect width="120" height="30" fill="#c2410c" />
      <circle cx="98" cy="13" r="6" fill="#fb923c" />
      <rect x="0" y="25" width="120" height="6" fill="#7c2d12" />
      <circle cx="28" cy="20" r="6" fill="#ea580c" />
      <rect x="0" y="30" width="120" height="14" fill="#65a30d" />
      <rect x="20" y="30" width="16" height="14" fill="#4d7c0f" />
    </svg>
  );
};

const BallMiniIcon: React.FC<{ styleId: BallStyle }> = ({ styleId }) => {
  const fill =
    styleId === 'gold'
      ? '#fde047'
      : styleId === 'beach'
        ? '#ffffff'
        : styleId === 'fire'
          ? '#fb923c'
          : styleId === 'bowling'
            ? '#6d28d9'
            : styleId === 'rainbow'
              ? '#f472b6'
              : '#f8fafc';
  const patch =
    styleId === 'gold'
      ? '#b45309'
      : styleId === 'beach'
        ? '#ef4444'
        : styleId === 'fire'
          ? '#b91c1c'
          : styleId === 'bowling'
            ? '#09090b'
            : styleId === 'rainbow'
              ? '#38bdf8'
              : '#0f172a';
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" className="shrink-0" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" fill={fill} stroke="#0f172a" strokeWidth="1.4" />
      <rect x="6.5" y="6.5" width="3" height="3" fill={patch} />
      {styleId === 'beach' && <rect x="10.5" y="6.5" width="2.5" height="3" fill="#2563eb" />}
    </svg>
  );
};

export const MainMenu: React.FC<MainMenuProps> = ({
  initialConfig,
  progress,
  sfxEnabled,
  musicEnabled,
  onToggleSfx,
  onToggleMusic,
  onUpdateProgress,
  onStartMatch,
  onStartFriendsCup,
  onStartCup8,
  onStartStreak,
  onOpenOnline,
}) => {
  const [config, setConfig] = useState<MatchConfig>({
    ...initialConfig,
    sport: 'soccer',
    randomFrequency: initialConfig.randomFrequency ?? 'classic_mix',
    ballStyle: initialConfig.ballStyle ?? 'classic',
    comebackEnabled: initialConfig.comebackEnabled ?? true,
  });
  const [menuPreset, setMenuPreset] = useState<MenuPlayPreset>(() => {
    if (initialConfig.mode === '4P') return '4p_chaos';
    if (initialConfig.mode === '2P') {
      if (initialConfig.teamFormat === '1v1') return '1v1_local';
      if (initialConfig.teamFormat === '2v2_no_gk') return '2v2_no_gk';
      return '2v2_auto';
    }
    return '1p';
  });
  const [copaSize, setCopaSize] = useState<3 | 4>(4);
  const [copaPlayers, setCopaPlayers] = useState<TournamentPlayer[]>([
    { id: 'tp-1', name: 'Amigo 1', teamId: 'spain' },
    { id: 'tp-2', name: 'Amigo 2', teamId: 'france' },
    { id: 'tp-3', name: 'Amigo 3', teamId: 'brazil' },
    { id: 'tp-4', name: 'Amigo 4', teamId: 'argentina' },
  ]);
  const [selectedCupId, setSelectedCupId] = useState<string>('world_cup');
  const [editingSlot, setEditingSlot] = useState<1 | 2>(1);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [rouletteResult, setRouletteResult] = useState<string>('');

  const soccerCups = TOURNAMENT_CUPS.filter((c) => c.sport === 'soccer');
  const unclaimedMissions = progress.dailyMissions.filter(
    (m) => m.progress >= m.target && !m.claimed
  ).length;

  const isTeamMode = config.selectionCategory !== 'players';
  const p1Team = getTeamById(config.p1TeamId);
  const p2Team = getTeamById(config.p2TeamId);

  const p1StrikerChar = getCharacterById(isTeamMode ? p1Team.strikerCharacterId : config.p1CharacterId);
  const p1KeeperChar = getCharacterById(isTeamMode ? p1Team.keeperCharacterId : config.p1CharacterId);
  const p2StrikerChar = getCharacterById(isTeamMode ? p2Team.strikerCharacterId : config.p2CharacterId);
  const p2KeeperChar = getCharacterById(isTeamMode ? p2Team.keeperCharacterId : config.p2CharacterId);

  const p1StrikerPalette = buildPreviewPalette(p1StrikerChar.id, isTeamMode ? p1Team.strikerKit : undefined);
  const p1KeeperPalette = buildPreviewPalette(
    p1KeeperChar.id,
    isTeamMode
      ? config.teamFormat === '2v2_no_gk'
        ? p1Team.strikerKit
        : p1Team.keeperKit
      : undefined
  );
  const p2StrikerPalette = buildPreviewPalette(p2StrikerChar.id, isTeamMode ? p2Team.strikerKit : undefined);
  const p2KeeperPalette = buildPreviewPalette(
    p2KeeperChar.id,
    isTeamMode
      ? config.teamFormat === '2v2_no_gk'
        ? p2Team.strikerKit
        : p2Team.keeperKit
      : undefined
  );

  const p1Stats = isTeamMode ? p1Team.stats : p1StrikerChar.stats;
  const p2Stats = isTeamMode ? p2Team.stats : p2StrikerChar.stats;

  const isShopItemUnlocked = (shopItemId?: string) =>
    !shopItemId || progress.unlockedShopIds.includes(shopItemId);

  const buyShopItem = (itemId: string, price: number, label: string) => {
    if (progress.unlockedShopIds.includes(itemId) || progress.coins < price) return;
    soundEngine.playUnlock();
    onUpdateProgress((prev) => ({
      ...prev,
      coins: prev.coins - price,
      unlockedShopIds: [...prev.unlockedShopIds, itemId],
    }));
    setRouletteResult(`¡Desbloqueado ${label}!`);
  };

  const spinRoulette = () => {
    if (progress.coins < ROULETTE_COST) return;
    const lockedItems = SHOP_ITEMS.filter((it) => !progress.unlockedShopIds.includes(it.id));
    if (lockedItems.length > 0 && Math.random() < 0.72) {
      const won = lockedItems[Math.floor(Math.random() * lockedItems.length)];
      soundEngine.playUnlock();
      onUpdateProgress((prev) => ({
        ...prev,
        coins: prev.coins - ROULETTE_COST,
        unlockedShopIds: [...prev.unlockedShopIds, won.id],
      }));
      setRouletteResult(`¡PREMIO GORDO! Has desbloqueado: ${won.title}`);
    } else {
      const coinBonus = [40, 100, 120, 150][Math.floor(Math.random() * 4)];
      soundEngine.playClick();
      onUpdateProgress((prev) => ({
        ...prev,
        coins: prev.coins - ROULETTE_COST + coinBonus,
      }));
      setRouletteResult(`¡Cofre de monedas! Ganaste +${coinBonus} monedas`);
    }
  };

  const claimMission = (missionId: string) => {
    const m = progress.dailyMissions.find((item) => item.id === missionId);
    if (!m || m.claimed || m.progress < m.target) return;
    soundEngine.playUnlock();
    onUpdateProgress((prev) => ({
      ...prev,
      coins: prev.coins + m.rewardCoins,
      dailyMissions: prev.dailyMissions.map((item) =>
        item.id === missionId ? { ...item, claimed: true } : item
      ),
    }));
  };

  const seasonIcon = (id: SeasonId) => {
    switch (id) {
      case 'winter':
        return <Snowflake className="w-4 h-4 text-sky-300 shrink-0" />;
      case 'summer':
        return <Sun className="w-4 h-4 text-amber-300 shrink-0" />;
      case 'spring':
        return <Flower2 className="w-4 h-4 text-emerald-300 shrink-0" />;
      case 'autumn':
        return <Leaf className="w-4 h-4 text-orange-300 shrink-0" />;
    }
  };

  const handleCategoryChange = (cat: SelectionCategory) => {
    soundEngine.playClick();
    if (cat === 'nations') {
      setConfig((prev) => ({
        ...prev,
        selectionCategory: 'nations',
        p1TeamId: NATIONAL_TEAMS.some((t) => t.id === prev.p1TeamId) ? prev.p1TeamId : 'spain',
        p2TeamId: NATIONAL_TEAMS.some((t) => t.id === prev.p2TeamId) ? prev.p2TeamId : 'france',
      }));
    } else if (cat === 'clubs') {
      setConfig((prev) => ({
        ...prev,
        selectionCategory: 'clubs',
        p1TeamId: CLUB_TEAMS.some((t) => t.id === prev.p1TeamId) ? prev.p1TeamId : 'barca_blaugrana',
        p2TeamId: CLUB_TEAMS.some((t) => t.id === prev.p2TeamId) ? prev.p2TeamId : 'atleti_rojiblanco',
      }));
    } else if (cat === 'special') {
      const unlockedSpecial = SPECIAL_TEAMS.filter((t) => isShopItemUnlocked(t.shopItemId));
      setConfig((prev) => ({
        ...prev,
        selectionCategory: 'special',
        p1TeamId: unlockedSpecial[0]?.id ?? prev.p1TeamId,
        p2TeamId: unlockedSpecial[1]?.id ?? unlockedSpecial[0]?.id ?? prev.p2TeamId,
      }));
    } else {
      setConfig((prev) => ({ ...prev, selectionCategory: 'players' }));
    }
  };

  const handleSelectTeam = (team: TeamDef) => {
    if (!isShopItemUnlocked(team.shopItemId)) {
      soundEngine.playClick();
      setActiveModal('shop');
      return;
    }
    soundEngine.playClick();
    setConfig((prev) => ({
      ...prev,
      p1TeamId: editingSlot === 1 ? team.id : prev.p1TeamId,
      p2TeamId: editingSlot === 2 ? team.id : prev.p2TeamId,
    }));
  };

  const handleSelectCharacter = (charId: string) => {
    soundEngine.playClick();
    setConfig((prev) => ({
      ...prev,
      p1CharacterId: editingSlot === 1 ? charId : prev.p1CharacterId,
      p2CharacterId: editingSlot === 2 ? charId : prev.p2CharacterId,
    }));
  };

  const handleSwapSides = () => {
    soundEngine.playClick();
    setConfig((prev) => ({
      ...prev,
      p1TeamId: prev.p2TeamId,
      p2TeamId: prev.p1TeamId,
      p1CharacterId: prev.p2CharacterId,
      p2CharacterId: prev.p1CharacterId,
    }));
  };

  const handleRandomMatchup = () => {
    soundEngine.playClick();
    if (isTeamMode) {
      const pool =
        config.selectionCategory === 'nations'
          ? NATIONAL_TEAMS
          : config.selectionCategory === 'clubs'
            ? CLUB_TEAMS
            : SPECIAL_TEAMS.filter((t) => isShopItemUnlocked(t.shopItemId));
      const safePool = pool.length >= 2 ? pool : NATIONAL_TEAMS;
      const t1 = safePool[Math.floor(Math.random() * safePool.length)];
      const rem = safePool.filter((t) => t.id !== t1.id);
      const t2 = rem[Math.floor(Math.random() * rem.length)] ?? t1;
      setConfig((prev) => ({ ...prev, p1TeamId: t1.id, p2TeamId: t2.id }));
    } else {
      const c1 = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
      const rem = CHARACTERS.filter((c) => c.id !== c1.id);
      const c2 = rem[Math.floor(Math.random() * rem.length)] ?? c1;
      setConfig((prev) => ({ ...prev, p1CharacterId: c1.id, p2CharacterId: c2.id }));
    }
  };

  const selectPreset = (preset: MenuPlayPreset) => {
    soundEngine.playClick();
    setMenuPreset(preset);
    if (preset === '1p' || preset === 'racha') {
      setConfig((prev) => ({ ...prev, mode: '1P' }));
    } else if (preset === '1v1_local') {
      setConfig((prev) => ({ ...prev, mode: '2P', teamFormat: '1v1' }));
    } else if (preset === '2v2_auto') {
      setConfig((prev) => ({ ...prev, mode: '2P', teamFormat: '2v2' }));
    } else if (preset === '2v2_no_gk') {
      setConfig((prev) => ({ ...prev, mode: '2P', teamFormat: '2v2_no_gk' }));
    } else if (preset === '4p_chaos') {
      setConfig((prev) => ({
        ...prev,
        mode: '4P',
        teamFormat: prev.teamFormat === '2v2_no_gk' ? '2v2_no_gk' : '2v2',
      }));
    } else if (preset === 'copa' || preset === 'torneo8') {
      setConfig((prev) => ({
        ...prev,
        mode: preset === 'copa' ? '2P' : '1P',
        selectionCategory: prev.selectionCategory === 'players' ? 'nations' : prev.selectionCategory,
      }));
    }
  };

  const handleSelectTeamFormat = (format: TeamFormat) => {
    soundEngine.playClick();
    setConfig((prev) => ({ ...prev, teamFormat: format }));
    if (menuPreset === '1v1_local' || menuPreset === '2v2_auto' || menuPreset === '2v2_no_gk') {
      setMenuPreset(format === '1v1' ? '1v1_local' : format === '2v2_no_gk' ? '2v2_no_gk' : '2v2_auto');
    }
  };

  const updateCopaPlayer = (idx: number, patch: Partial<TournamentPlayer>) => {
    setCopaPlayers((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const activeTeamsList =
    config.selectionCategory === 'nations'
      ? NATIONAL_TEAMS
      : config.selectionCategory === 'clubs'
        ? CLUB_TEAMS
        : SPECIAL_TEAMS;
  const inspectedTeam = editingSlot === 1 ? p1Team : p2Team;
  const inspectedChar = editingSlot === 1 ? p1StrikerChar : p2StrikerChar;

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col items-center px-4 py-4 md:px-8 md:py-5">
      <div className="w-full max-w-[1400px] flex flex-col gap-4">
        {/* Top Bar (Clean 3-Zone Header) */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-800/90">
          <div className="pixel-font text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            SOCCER RANDOM <span className="text-amber-400">ULTIMATE EDITION</span>
          </div>

          <div className="flex items-center gap-4 text-xs font-bold tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <Coins className="w-4 h-4 text-amber-400" />
              {progress.coins} monedas
            </span>
            <span aria-hidden="true" className="text-slate-700">·</span>
            <span className="inline-flex items-center gap-1.5 text-orange-300">
              <Flame className="w-4 h-4 text-orange-400" />
              Récord racha: {progress.bestStreak}
            </span>
            <span aria-hidden="true" className="text-slate-700 hidden sm:inline">·</span>
            <span className="text-slate-400 hidden sm:inline">Goles: {progress.totalGoals}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => {
                soundEngine.playClick();
                setRouletteResult('');
                setActiveModal('shop');
              }}
              className="px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-400/50 hover:bg-amber-500/25 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              Tienda
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveModal('trophies');
              }}
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700/80 hover:bg-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Award className="w-4 h-4 text-amber-400" />
              Trofeos ({progress.trophies.length})
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveModal('missions');
              }}
              className="relative px-3 py-2 rounded-lg bg-slate-900 border border-slate-700/80 hover:bg-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Target className="w-4 h-4 text-emerald-400" />
              Misiones
              {unclaimedMissions > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 text-[10px] font-black leading-none">
                  {unclaimedMissions}
                </span>
              )}
            </button>
            <button
              onClick={onToggleSfx}
              title="Activar/silenciar efectos"
              aria-label="Activar/silenciar efectos"
              className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700/80 hover:bg-slate-800 text-xs font-semibold flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
            >
              {sfxEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>
            <button
              onClick={onToggleMusic}
              title="Activar/silenciar música"
              aria-label="Activar/silenciar música"
              className={`px-2.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1 transition-all active:scale-95 cursor-pointer ${
                musicEnabled
                  ? 'bg-amber-500/15 border-amber-400/50 text-amber-300'
                  : 'bg-slate-900 border-slate-700/80 hover:bg-slate-800 text-slate-300'
              }`}
            >
              <Music className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Live 3D Voxel Stadium Hero Strip + Partido Rápido */}
        <div className="bg-slate-900/95 border border-slate-700/80 rounded-2xl p-3 md:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center shadow-xl">
          <div className="lg:col-span-8">
            <LiveHeroBannerCanvas
              seasonId={config.season}
              p1Palette={p1StrikerPalette}
              p2Palette={p2StrikerPalette}
              p1Num={p1StrikerChar.jerseyNumber}
              p2Num={p2StrikerChar.jerseyNumber}
            />
          </div>
          <div className="lg:col-span-4 flex flex-col gap-2.5">
            <div className="text-xs font-medium text-slate-300">
              Estadio 3D Voxel · Grada animada · Repetición en vivo · Física realista
            </div>
            <button
              onClick={() => {
                soundEngine.playClick();
                onStartMatch({ ...config, sport: 'soccer', randomMode: 'auto' });
              }}
              className="w-full py-3.5 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 pixel-font text-base font-black tracking-wide flex items-center justify-center gap-2.5 shadow-lg transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-current" />
              PARTIDO RÁPIDO
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenOnline({ ...config, sport: 'soccer', mode: '2P', randomMode: 'auto' });
              }}
              className="w-full py-2.5 px-5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/60 text-emerald-300 pixel-font text-sm font-black tracking-wide flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-4 h-4" />
              MODO ONLINE
            </button>
          </div>
        </div>

        {/* Main 2-Column Kickoff Studio */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Column: Rules, Mode, Ball, Randomizer & Stadium Seasons */}
          <section className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3.5">
              <div className="pb-2 border-b border-slate-800/80">
                <h1 className="pixel-font text-lg font-bold text-white flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-amber-400" />
                  Configuración del Partido
                </h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  Elige modo, torneo, balón, intensidad random y estadio
                </p>
              </div>

              {/* Game Modes */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
                  Modo de Juego
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { id: '1p', label: '1P vs IA', icon: <Bot className="w-3.5 h-3.5 shrink-0" />, active: 'bg-sky-600 border-sky-400 text-white' },
                      { id: '1v1_local', label: '1v1 Local', icon: <Users className="w-3.5 h-3.5 shrink-0" />, active: 'bg-rose-600 border-rose-400 text-white' },
                      { id: '2v2_auto', label: '2v2 Portero', icon: <Shield className="w-3.5 h-3.5 shrink-0" />, active: 'bg-indigo-600 border-indigo-400 text-white' },
                      { id: '2v2_no_gk', label: '2v2 Sin Portero', icon: <Users className="w-3.5 h-3.5 shrink-0" />, active: 'bg-teal-500 border-teal-300 text-slate-950' },
                      { id: '4p_chaos', label: '2v2 Caos (4J)', icon: <Flame className="w-3.5 h-3.5 shrink-0" />, active: 'bg-orange-500 border-orange-300 text-slate-950' },
                      { id: 'copa', label: 'Copa Amigos', icon: <Trophy className="w-3.5 h-3.5 shrink-0" />, active: 'bg-amber-400 border-amber-200 text-slate-950' },
                      { id: 'torneo8', label: 'Torneo 8 Eq.', icon: <Award className="w-3.5 h-3.5 shrink-0" />, active: 'bg-emerald-500 border-emerald-300 text-slate-950' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      onClick={() => selectPreset(m.id)}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        menuPreset === m.id
                          ? m.active
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {m.icon}
                      {m.label}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onOpenOnline({ ...config, sport: 'soccer', mode: '2P', randomMode: 'auto' });
                    }}
                    className="py-2 px-2.5 rounded-xl border bg-emerald-500/15 border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/25 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    Online VS
                  </button>
                  <button
                    onClick={() => selectPreset('racha')}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      menuPreset === 'racha'
                        ? 'bg-gradient-to-r from-orange-500 to-rose-500 border-orange-300 text-white'
                        : 'bg-slate-950 border-slate-800 text-orange-300 hover:bg-slate-800'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5 shrink-0" />
                    Modo Racha
                  </button>
                </div>
              </div>

              {(menuPreset === '1p' || menuPreset === 'torneo8') && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
                    Nivel de la IA
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'easy', label: 'Fácil' },
                        { id: 'normal', label: 'Normal' },
                        { id: 'hard', label: 'Difícil' },
                      ] as const
                    ).map((d) => (
                      <button
                        key={d.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setConfig((prev) => ({ ...prev, difficulty: d.id as Difficulty }));
                        }}
                        className={`py-2 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          config.difficulty === d.id
                            ? 'bg-amber-400 border-amber-300 text-slate-950'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Goals & Format */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
                    Goles para ganar
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([5, 10, 15] as const).map((g) => (
                      <button
                        key={g}
                        onClick={() => {
                          soundEngine.playClick();
                          setConfig((prev) => ({ ...prev, targetGoals: g as TargetGoals }));
                        }}
                        className={`py-2 px-2 rounded-lg border text-xs font-bold mono-num transition-colors cursor-pointer whitespace-nowrap ${
                          config.targetGoals === g
                            ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
                    Portería y jugadores
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      onClick={() => handleSelectTeamFormat('2v2')}
                      className={`py-2 px-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        config.teamFormat === '2v2'
                          ? 'bg-slate-100 border-white text-slate-950'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      Con Portero
                    </button>
                    <button
                      onClick={() => handleSelectTeamFormat('2v2_no_gk')}
                      className={`py-2 px-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        config.teamFormat === '2v2_no_gk'
                          ? 'bg-teal-400 border-teal-200 text-slate-950'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      2v2 Sin Portero
                    </button>
                    <button
                      onClick={() => handleSelectTeamFormat('1v1')}
                      disabled={menuPreset === '4p_chaos'}
                      className={`py-2 px-1.5 rounded-lg border text-[11px] font-bold transition-colors whitespace-nowrap ${
                        menuPreset === '4p_chaos'
                          ? 'bg-slate-950 border-slate-900 text-slate-600 cursor-not-allowed'
                          : config.teamFormat === '1v1'
                            ? 'bg-slate-100 border-white text-slate-950 cursor-pointer'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800 cursor-pointer'
                      }`}
                    >
                      Solo 1v1
                    </button>
                  </div>
                </div>
              </div>

              {/* Ball Style (including shop unlockables) */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
                  Tipo de balón
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['classic', 'gold', 'fire', 'beach', 'bowling', 'rainbow'] as BallStyle[]).map((bId) => {
                    const info = BALL_STYLE_INFO[bId];
                    const owned = isShopItemUnlocked(info.shopItemId);
                    return (
                      <button
                        key={bId}
                        onClick={() => {
                          if (!owned) {
                            soundEngine.playClick();
                            setActiveModal('shop');
                            return;
                          }
                          soundEngine.playClick();
                          setConfig((prev) => ({ ...prev, ballStyle: bId }));
                        }}
                        className={`py-2 px-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          (config.ballStyle ?? 'classic') === bId
                            ? 'bg-slate-800 border-amber-400 text-white'
                            : owned
                              ? 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                              : 'bg-slate-950/60 border-slate-800/80 text-slate-500 hover:border-amber-500/40'
                        }`}
                      >
                        <BallMiniIcon styleId={bId} />
                        <span>{info.label}</span>
                        {!owned && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Automatic Random Frequency + Comeback */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 border-t border-slate-800/80">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
                    Momentos Random Automáticos
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'classic_mix', label: 'Mix (2-3)' },
                        { id: 'chaos', label: 'Caos' },
                        { id: 'pure_classic', label: 'Clásico' },
                      ] as const
                    ).map((rf) => (
                      <button
                        key={rf.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setConfig((prev) => ({
                            ...prev,
                            randomFrequency: rf.id as RandomFrequency,
                          }));
                        }}
                        className={`py-2 px-2 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          (config.randomFrequency ?? 'classic_mix') === rf.id
                            ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {rf.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
                    Remontada (-2)
                  </label>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setConfig((prev) => ({
                        ...prev,
                        comebackEnabled: !(prev.comebackEnabled ?? true),
                      }));
                    }}
                    className={`w-full py-2 px-2.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      config.comebackEnabled !== false
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                    {config.comebackEnabled !== false ? 'Activada' : 'Apagada'}
                  </button>
                </div>
              </div>

              {/* Season Stadiums */}
              <div className="pt-1 border-t border-slate-800/80">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[11px] font-semibold text-slate-400">
                    Temporada y Estadio 3D Voxel
                  </label>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setConfig((prev) => ({ ...prev, season: p1StrikerChar.favoriteSeason }));
                    }}
                    className="text-xs text-amber-300 hover:text-amber-200 font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Favorito de {p1StrikerChar.name}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {SEASON_LIST.map((s) => {
                    const active = config.season === s.id;
                    return (
                      <button
                        key={s.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setConfig((prev) => ({ ...prev, season: s.id }));
                        }}
                        className={`p-2 rounded-xl border text-left transition-colors cursor-pointer flex flex-col gap-1.5 ${
                          active
                            ? 'bg-slate-800 border-amber-400'
                            : 'bg-slate-950 border-slate-800 hover:bg-slate-800/70'
                        }`}
                      >
                        <SeasonMiniPreview seasonId={s.id} />
                        <div className="flex items-center gap-1.5 pt-0.5">
                          {seasonIcon(s.id)}
                          <span className="text-xs font-bold text-white truncate">{s.name}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Primary CTA per preset */}
            {menuPreset === 'copa' ? (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  const activeFriends = copaPlayers.slice(0, copaSize).map((p, i) => ({
                    ...p,
                    name: p.name.trim() || `Amigo ${i + 1}`,
                  }));
                  onStartFriendsCup(activeFriends, {
                    ...config,
                    sport: 'soccer',
                    mode: '2P',
                    selectionCategory: config.selectionCategory === 'players' ? 'nations' : config.selectionCategory,
                    randomMode: 'auto',
                  });
                }}
                className="w-full py-3.5 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 pixel-font text-base font-bold tracking-wide flex items-center justify-center gap-3 shadow-lg transition-transform active:scale-[0.99] cursor-pointer whitespace-nowrap"
              >
                <Trophy className="w-5 h-5" />
                INICIAR COPA DE AMIGOS ({copaSize}J)
              </button>
            ) : menuPreset === 'torneo8' ? (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  const cup = soccerCups.find((c) => c.id === selectedCupId) ?? soccerCups[0];
                  const pool = cup.category === 'nations' ? NATIONAL_TEAMS : CLUB_TEAMS;
                  const userTeamId = pool.some((t) => t.id === config.p1TeamId) ? config.p1TeamId : pool[0].id;
                  onStartCup8(cup.id, userTeamId, {
                    ...config,
                    sport: 'soccer',
                    mode: '1P',
                    selectionCategory: cup.category,
                    randomMode: 'auto',
                  });
                }}
                className="w-full py-3.5 px-6 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 pixel-font text-base font-bold tracking-wide flex items-center justify-center gap-3 shadow-lg transition-transform active:scale-[0.99] cursor-pointer whitespace-nowrap"
              >
                <Award className="w-5 h-5" />
                INICIAR TORNEO (8 EQUIPOS)
              </button>
            ) : menuPreset === 'racha' ? (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onStartStreak({
                    ...config,
                    sport: 'soccer',
                    mode: '1P',
                    randomMode: 'auto',
                  });
                }}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-400 hover:to-rose-400 text-white pixel-font text-base font-bold tracking-wide flex items-center justify-center gap-3 shadow-lg transition-transform active:scale-[0.99] cursor-pointer whitespace-nowrap"
              >
                <Flame className="w-5 h-5" />
                EMPEZAR MODO RACHA
              </button>
            ) : (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onStartMatch({ ...config, sport: 'soccer', randomMode: 'auto' });
                }}
                className="w-full py-3.5 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 pixel-font text-lg font-bold tracking-wide flex items-center justify-center gap-3 shadow-lg transition-transform active:scale-[0.99] cursor-pointer whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-current" />
                {menuPreset === '4p_chaos' ? 'JUGAR CAOS 2v2 (4J)' : 'JUGAR PARTIDO'}
              </button>
            )}
          </section>

          {/* Right Column: Copa de Amigos / Torneo 8 / Racha / Squad & Cracks Selector */}
          {menuPreset === 'copa' ? (
            <section className="lg:col-span-7 bg-slate-900 border border-amber-400/40 rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <h2 className="pixel-font text-lg font-bold text-amber-300 flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-amber-400" />
                    Copa de Amigos · Eliminatoria Directa
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Elige 3 o 4 jugadores, ponles nombre y asigna su selección, club o equipo especial.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setCopaSize(3);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      copaSize === 3 ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    3 Amigos
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setCopaSize(4);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      copaSize === 4 ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    4 Amigos
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                {copaPlayers.slice(0, copaSize).map((player, idx) => {
                  const chosenTeam = getTeamById(player.teamId);
                  const striker = getCharacterById(chosenTeam.strikerCharacterId);
                  const palette = buildPreviewPalette(striker.id, chosenTeam.strikerKit);
                  const availableSpecial = SPECIAL_TEAMS.filter((t) => isShopItemUnlocked(t.shopItemId));
                  return (
                    <div
                      key={player.id}
                      className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <TeamCrest team={chosenTeam} size={38} />
                          <PixelAvatar
                            palette={palette}
                            facing={1}
                            size={40}
                            jerseyNumber={striker.jerseyNumber}
                          />
                        </div>
                        <span className="pixel-font text-xs font-bold text-amber-400">
                          PARTICIPANTE #{idx + 1}
                        </span>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          Nombre del jugador
                        </label>
                        <input
                          type="text"
                          maxLength={16}
                          value={player.name}
                          onChange={(e) => updateCopaPlayer(idx, { name: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          Equipo
                        </label>
                        <select
                          value={player.teamId}
                          onChange={(e) => {
                            soundEngine.playClick();
                            updateCopaPlayer(idx, { teamId: e.target.value });
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-slate-100 focus:outline-none focus:border-amber-400 cursor-pointer"
                        >
                          <optgroup label="Selecciones">
                            {NATIONAL_TEAMS.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name} ({t.ovr} OVR)
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Clubes">
                            {CLUB_TEAMS.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name} ({t.ovr} OVR)
                              </option>
                            ))}
                          </optgroup>
                          {availableSpecial.length > 0 && (
                            <optgroup label="Especiales Desbloqueados">
                              {availableSpecial.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name} ({t.ovr} OVR)
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
                <div>
                  <strong className="text-amber-300">Formato:</strong>{' '}
                  {copaSize === 3
                    ? 'Partido 1 (Amigo 1 vs Amigo 2) → Gran Final (Ganador vs Amigo 3)'
                    : 'Semifinal 1 (1 vs 2) · Semifinal 2 (3 vs 4) → Gran Final por el Trofeo'}
                </div>
                <span className="text-slate-400">{TEAMS.length} equipos en total</span>
              </div>
            </section>
          ) : menuPreset === 'torneo8' ? (
            <section className="lg:col-span-7 bg-slate-900 border border-emerald-400/40 rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div className="pb-3 border-b border-slate-800">
                <h2 className="pixel-font text-lg font-bold text-emerald-300 flex items-center gap-2">
                  <Award className="w-5 h-5 text-emerald-400" />
                  Torneos Oficiales (8 Equipos)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Cuartos, Semifinales y Gran Final con cuadro eliminatorio y trofeo para tu vitrina.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {soccerCups.map((cup) => (
                  <button
                    key={cup.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedCupId(cup.id);
                      const pool = cup.category === 'nations' ? NATIONAL_TEAMS : CLUB_TEAMS;
                      setConfig((prev) => ({
                        ...prev,
                        selectionCategory: cup.category,
                        p1TeamId: pool.some((t) => t.id === prev.p1TeamId) ? prev.p1TeamId : pool[0].id,
                      }));
                    }}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer flex flex-col gap-2 ${
                      selectedCupId === cup.id
                        ? 'bg-emerald-950/50 border-emerald-400'
                        : 'bg-slate-950 border-slate-800 hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="pixel-font text-sm font-bold text-white">{cup.title}</span>
                      <span className="text-xs font-bold text-amber-300 tabular-nums">
                        +{cup.rewardCoins} monedas
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{cup.subtitle}</p>
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-2">
                  Elige tu equipo para la copa
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(selectedCupId === 'club_cup' ? CLUB_TEAMS : NATIONAL_TEAMS).map((team) => {
                    const selected = config.p1TeamId === team.id;
                    return (
                      <button
                        key={team.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setConfig((prev) => ({
                            ...prev,
                            selectionCategory: team.category,
                            p1TeamId: team.id,
                          }));
                        }}
                        className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-sky-950/60 border-sky-400'
                            : 'bg-slate-950 border-slate-800 hover:bg-slate-800/70'
                        }`}
                      >
                        <TeamCrest team={team} size={30} />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{team.name}</div>
                          <div className="text-[10px] text-amber-400 font-bold tabular-nums">{team.ovr} OVR</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong className="text-emerald-300">Formato:</strong> 3 rondas eliminatorias (Cuartos → Semis → Final)
                </span>
                <span className="text-amber-300 font-bold">Trofeo dorado al campeón</span>
              </div>
            </section>
          ) : menuPreset === 'racha' ? (
            <section className="lg:col-span-7 bg-slate-900 border border-orange-400/40 rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div className="pb-3 border-b border-slate-800">
                <h2 className="pixel-font text-lg font-bold text-orange-300 flex items-center gap-2">
                  <Flame className="w-5 h-5 text-orange-400" />
                  Modo Racha / Supervivencia
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Encadena victorias seguidas contra rivales cada vez más duros. Si pierdes un partido, termina la racha.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Tu Récord Actual</div>
                  <div className="pixel-font text-2xl font-black text-orange-400 tabular-nums mt-1">
                    {progress.bestStreak} victorias
                  </div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Dificultad Progresiva</div>
                  <div className="text-sm font-bold text-white mt-1">Fácil → Normal → Difícil</div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Recompensa Extra</div>
                  <div className="text-sm font-bold text-amber-300 mt-1">+25 monedas por ronda</div>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <TeamCrest team={p1Team} size={48} />
                  <PixelAvatar
                    palette={p1StrikerPalette}
                    facing={1}
                    size={54}
                    jerseyNumber={p1StrikerChar.jerseyNumber}
                  />
                  <div>
                    <div className="text-xs text-sky-400 font-bold">TU EQUIPO EN RACHA</div>
                    <div className="pixel-font text-base font-bold text-white">
                      {isTeamMode ? p1Team.name : p1StrikerChar.name}
                    </div>
                    <div className="text-xs text-slate-400">
                      {p1StrikerChar.name} + {p1KeeperChar.name}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => selectPreset('1p')}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  Cambiar equipo
                </button>
              </div>
            </section>
          ) : (
            <section className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
              {/* Category Tabs + Slot Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                  <button
                    onClick={() => handleCategoryChange('nations')}
                    className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      config.selectionCategory === 'nations'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Selecciones ({NATIONAL_TEAMS.length})
                  </button>
                  <button
                    onClick={() => handleCategoryChange('clubs')}
                    className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      config.selectionCategory === 'clubs'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Clubes ({CLUB_TEAMS.length})
                  </button>
                  <button
                    onClick={() => handleCategoryChange('special')}
                    className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      config.selectionCategory === 'special'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Especiales ({SPECIAL_TEAMS.length})
                  </button>
                  <button
                    onClick={() => handleCategoryChange('players')}
                    className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      config.selectionCategory === 'players'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Cracks ({CHARACTERS.length})
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSwapSides}
                    title="Intercambiar Local y Visitante"
                    className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400" />
                    Cambiar
                  </button>
                  <button
                    onClick={handleRandomMatchup}
                    title="Duelo aleatorio"
                    className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-amber-400" />
                    Aleatorio
                  </button>

                  <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        setEditingSlot(1);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        editingSlot === 1 ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      J1
                    </button>
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        setEditingSlot(2);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        editingSlot === 2 ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {config.mode === '1P' ? 'IA' : 'J2'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Broadcast VS Card */}
              <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center bg-slate-950 border border-slate-800 rounded-xl p-4">
                <div className="md:col-span-4 flex items-center gap-3">
                  {isTeamMode && <TeamCrest team={p1Team} size={46} />}
                  <div className="flex items-end -space-x-2 shrink-0">
                    <div className="w-14 h-14 rounded-xl bg-sky-950/60 border border-sky-500/40 flex items-center justify-center">
                      <PixelAvatar
                        palette={p1StrikerPalette}
                        facing={1}
                        size={52}
                        jerseyNumber={p1StrikerChar.jerseyNumber}
                      />
                    </div>
                    {config.teamFormat !== '1v1' && (
                      <div className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center">
                        <PixelAvatar
                          palette={p1KeeperPalette}
                          facing={1}
                          size={36}
                          jerseyNumber={
                            config.teamFormat === '2v2_no_gk'
                              ? p1KeeperChar.jerseyNumber !== 1
                                ? p1KeeperChar.jerseyNumber
                                : 7
                              : 1
                          }
                        />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-sky-400">
                      {config.mode === '4P' ? 'EQUIPO AZUL (W + S)' : 'LOCAL · J1 (W)'}
                    </div>
                    <div className="pixel-font text-base font-bold text-white truncate">
                      {isTeamMode ? p1Team.name : p1StrikerChar.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {isTeamMode
                        ? config.teamFormat === '2v2'
                          ? `${p1StrikerChar.name} + ${p1KeeperChar.name} · ${p1Team.ovr} OVR`
                          : config.teamFormat === '2v2_no_gk'
                            ? `${p1StrikerChar.name} + ${p1KeeperChar.name} · Sin portero`
                            : `${p1StrikerChar.name} · ${p1Team.ovr} OVR`
                        : config.teamFormat === '2v2_no_gk'
                          ? `${p1StrikerChar.name} ×2 · Sin portero`
                          : p1StrikerChar.tagline}
                    </div>
                  </div>
                </div>

                {/* Head-to-Head Bars */}
                <div className="md:col-span-3 flex flex-col items-center gap-1 px-1">
                  <div className="pixel-font text-xl font-bold text-amber-400">VS</div>
                  <div className="w-full space-y-1 text-[10px] mono-num">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sky-400 w-5 text-right">{p1Stats.speed}</span>
                      <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden flex">
                        <div className="bg-sky-400 h-full" style={{ width: `${(p1Stats.speed / (p1Stats.speed + p2Stats.speed)) * 100}%` }} />
                        <div className="bg-rose-400 h-full flex-1" />
                      </div>
                      <span className="text-rose-400 w-5">{p2Stats.speed}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sky-400 w-5 text-right">{p1Stats.jump}</span>
                      <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden flex">
                        <div className="bg-sky-400 h-full" style={{ width: `${(p1Stats.jump / (p1Stats.jump + p2Stats.jump)) * 100}%` }} />
                        <div className="bg-rose-400 h-full flex-1" />
                      </div>
                      <span className="text-rose-400 w-5">{p2Stats.jump}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sky-400 w-5 text-right">{p1Stats.power}</span>
                      <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden flex">
                        <div className="bg-sky-400 h-full" style={{ width: `${(p1Stats.power / (p1Stats.power + p2Stats.power)) * 100}%` }} />
                        <div className="bg-rose-400 h-full flex-1" />
                      </div>
                      <span className="text-rose-400 w-5">{p2Stats.power}</span>
                    </div>
                  </div>
                </div>

                {/* Team 2 Side */}
                <div className="md:col-span-4 flex items-center justify-end gap-3 text-right">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-rose-400">
                      {config.mode === '1P' ? 'RIVAL · IA' : config.mode === '4P' ? 'EQUIPO ROJO (↑ + ↓)' : 'VISITANTE · J2 (↑)'}
                    </div>
                    <div className="pixel-font text-base font-bold text-white truncate">
                      {isTeamMode ? p2Team.name : p2StrikerChar.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {isTeamMode
                        ? config.teamFormat === '2v2'
                          ? `${p2StrikerChar.name} + ${p2KeeperChar.name} · ${p2Team.ovr} OVR`
                          : config.teamFormat === '2v2_no_gk'
                            ? `${p2StrikerChar.name} + ${p2KeeperChar.name} · Sin portero`
                            : `${p2StrikerChar.name} · ${p2Team.ovr} OVR`
                        : config.teamFormat === '2v2_no_gk'
                          ? `${p2StrikerChar.name} ×2 · Sin portero`
                          : p2StrikerChar.tagline}
                    </div>
                  </div>
                  <div className="flex items-end -space-x-2 shrink-0">
                    {config.teamFormat !== '1v1' && (
                      <div className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center">
                        <PixelAvatar
                          palette={p2KeeperPalette}
                          facing={-1}
                          size={36}
                          jerseyNumber={
                            config.teamFormat === '2v2_no_gk'
                              ? p2KeeperChar.jerseyNumber !== 1
                                ? p2KeeperChar.jerseyNumber
                                : 8
                              : 1
                          }
                        />
                      </div>
                    )}
                    <div className="w-14 h-14 rounded-xl bg-rose-950/60 border border-rose-500/40 flex items-center justify-center">
                      <PixelAvatar
                        palette={p2StrikerPalette}
                        facing={-1}
                        size={52}
                        jerseyNumber={p2StrikerChar.jerseyNumber}
                      />
                    </div>
                  </div>
                  {isTeamMode && <TeamCrest team={p2Team} size={46} />}
                </div>
              </div>

              {/* Detailed Squad / Crack Grid */}
              {isTeamMode ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {activeTeamsList.map((team) => {
                    const owned = isShopItemUnlocked(team.shopItemId);
                    const isP1 = config.p1TeamId === team.id;
                    const isP2 = config.p2TeamId === team.id;
                    const selectedForCurrent = (editingSlot === 1 && isP1) || (editingSlot === 2 && isP2);
                    const striker = getCharacterById(team.strikerCharacterId);
                    const keeper = getCharacterById(team.keeperCharacterId);
                    const cardPalette = buildPreviewPalette(striker.id, team.strikerKit);

                    return (
                      <button
                        key={team.id}
                        onClick={() => handleSelectTeam(team)}
                        className={`p-2.5 rounded-xl border text-left transition-colors flex flex-col gap-2 cursor-pointer ${
                          !owned
                            ? 'bg-slate-950/60 border-slate-800/80 opacity-80 hover:border-amber-400/50'
                            : selectedForCurrent
                              ? editingSlot === 1
                                ? 'bg-sky-950/55 border-sky-400'
                                : 'bg-rose-950/55 border-rose-400'
                              : isP1 || isP2
                                ? 'bg-slate-900 border-slate-600 hover:bg-slate-800/80'
                                : 'bg-slate-950 border-slate-800 hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <TeamCrest team={team} size={34} />
                          <PixelAvatar
                            palette={cardPalette}
                            facing={-1}
                            size={36}
                            jerseyNumber={striker.jerseyNumber}
                          />
                          {!owned ? (
                            <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                          ) : (
                            <span className="pixel-font text-sm font-bold text-amber-400 mono-num">
                              {team.ovr}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="pixel-font text-xs font-bold text-white truncate">
                              {team.name}
                            </span>
                            {(isP1 || isP2) && owned && (
                              <span className={`text-[10px] font-bold ${isP1 ? 'text-sky-400' : 'text-rose-400'}`}>
                                {isP1 && isP2 ? 'J1/J2' : isP1 ? 'J1' : config.mode === '1P' ? 'IA' : 'J2'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {owned ? `${striker.name} + ${keeper.name}` : 'Desbloquear en Tienda'}
                          </div>
                        </div>

                        <div className="h-1.5 w-full rounded-full overflow-hidden flex border border-slate-800">
                          <div className="flex-1" style={{ backgroundColor: team.strikerKit.jerseyPrimary }} />
                          <div className="w-1/3" style={{ backgroundColor: team.strikerKit.jerseySecondary }} />
                          <div className="w-1/4" style={{ backgroundColor: team.strikerKit.shorts }} />
                        </div>

                        <div className="grid grid-cols-3 gap-1 text-[10px] text-slate-300 mono-num pt-1 border-t border-slate-800/80">
                          <div>
                            <span className="text-slate-500">V </span>
                            <span className="font-bold text-amber-300">{team.stats.speed}</span>
                          </div>
                          <div>
                            <span className="text-slate-500">S </span>
                            <span className="font-bold text-sky-300">{team.stats.jump}</span>
                          </div>
                          <div>
                            <span className="text-slate-500">F </span>
                            <span className="font-bold text-rose-300">{team.stats.power}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {CHARACTERS.map((char) => {
                    const isP1 = config.p1CharacterId === char.id;
                    const isP2 = config.p2CharacterId === char.id;
                    const selectedForCurrent = (editingSlot === 1 && isP1) || (editingSlot === 2 && isP2);

                    return (
                      <button
                        key={char.id}
                        onClick={() => handleSelectCharacter(char.id)}
                        className={`p-2.5 rounded-xl border text-left transition-colors flex flex-col gap-2 cursor-pointer ${
                          selectedForCurrent
                            ? editingSlot === 1
                              ? 'bg-sky-950/55 border-sky-400'
                              : 'bg-rose-950/55 border-rose-400'
                            : 'bg-slate-950 border-slate-800 hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="w-11 h-11 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center overflow-hidden">
                            <PixelAvatar
                              palette={char.palette}
                              facing={1}
                              size={42}
                              jerseyNumber={char.jerseyNumber}
                            />
                          </div>
                          <span className="text-[10px] font-bold text-slate-400">
                            {isP1 && isP2
                              ? 'J1/J2'
                              : isP1
                                ? 'J1'
                                : isP2
                                  ? config.mode === '1P'
                                    ? 'IA'
                                    : 'J2'
                                  : `#${char.jerseyNumber}`}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <div className="pixel-font text-sm font-bold text-white truncate">
                            {char.name}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">{char.tagline}</div>
                        </div>

                        <div className="grid grid-cols-3 gap-1 text-[10px] text-slate-300 mono-num pt-1 border-t border-slate-800/80">
                          <div>
                            <span className="text-slate-500">V </span>
                            <span className="font-bold text-amber-300">{char.stats.speed}</span>
                          </div>
                          <div>
                            <span className="text-slate-500">S </span>
                            <span className="font-bold text-sky-300">{char.stats.jump}</span>
                          </div>
                          <div>
                            <span className="text-slate-500">F </span>
                            <span className="font-bold text-rose-300">{char.stats.power}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Inspected Detail Panel */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-4">
                {isTeamMode ? (
                  <>
                    <div className="flex items-center gap-3 max-w-md">
                      <div className="flex -space-x-2 shrink-0">
                        <PixelAvatar
                          palette={buildPreviewPalette(inspectedTeam.strikerCharacterId, inspectedTeam.strikerKit)}
                          facing={1}
                          size={44}
                        />
                        <PixelAvatar
                          palette={buildPreviewPalette(inspectedTeam.keeperCharacterId, inspectedTeam.keeperKit)}
                          facing={1}
                          size={44}
                          jerseyNumber={1}
                        />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">
                          {inspectedTeam.name} · {inspectedTeam.ovr} OVR · Editando{' '}
                          {editingSlot === 1 ? 'Local (J1)' : config.mode === '1P' ? 'Rival (IA)' : 'Visitante (J2)'}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{inspectedTeam.tagline}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-xs mono-num">
                      <div>
                        <div className="text-slate-400">Ritmo {inspectedTeam.stats.speed}</div>
                        <div className="w-20 h-2 bg-slate-800 rounded-full overflow-hidden mt-1">
                          <div className="h-full bg-amber-400" style={{ width: `${inspectedTeam.stats.speed}%` }} />
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Salto {inspectedTeam.stats.jump}</div>
                        <div className="w-20 h-2 bg-slate-800 rounded-full overflow-hidden mt-1">
                          <div className="h-full bg-sky-400" style={{ width: `${inspectedTeam.stats.jump}%` }} />
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Potencia {inspectedTeam.stats.power}</div>
                        <div className="w-20 h-2 bg-slate-800 rounded-full overflow-hidden mt-1">
                          <div className="h-full bg-rose-400" style={{ width: `${inspectedTeam.stats.power}%` }} />
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="max-w-md">
                      <div className="text-xs font-bold text-white">
                        {inspectedChar.name} (#{inspectedChar.jerseyNumber}) · {inspectedChar.celebrationLabel}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{inspectedChar.description}</p>
                    </div>
                    <div className="flex items-center gap-4 text-xs mono-num">
                      <div>
                        <div className="text-slate-400">Velocidad {inspectedChar.stats.speed}</div>
                        <div className="w-20 h-2 bg-slate-800 rounded-full overflow-hidden mt-1">
                          <div className="h-full bg-amber-400" style={{ width: `${inspectedChar.stats.speed}%` }} />
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Salto {inspectedChar.stats.jump}</div>
                        <div className="w-20 h-2 bg-slate-800 rounded-full overflow-hidden mt-1">
                          <div className="h-full bg-sky-400" style={{ width: `${inspectedChar.stats.jump}%` }} />
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Fuerza {inspectedChar.stats.power}</div>
                        <div className="w-20 h-2 bg-slate-800 rounded-full overflow-hidden mt-1">
                          <div className="h-full bg-rose-400" style={{ width: `${inspectedChar.stats.power}%` }} />
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Clean Controls Footer */}
        <footer className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-4">
            <span>
              <strong className="text-sky-400">{config.mode === '4P' ? 'Equipo Azul:' : 'Jugador 1:'}</strong>{' '}
              {config.mode === '4P' ? 'Teclas W y S' : 'Tecla W (saltar y chutar)'}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>
              <strong className="text-rose-400">{config.mode === '4P' ? 'Equipo Rojo:' : 'Jugador 2:'}</strong>{' '}
              {config.mode === '4P' ? 'Flechas Arriba ↑ y Abajo ↓' : 'Flecha Arriba ↑ (saltar y chutar)'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-amber-300 font-semibold">
            <Zap className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              ¡CHILENA!, ¡FUEGO!, Viento Fuerte, Multibalón, Gravedad Lunar e Hielo · Revancha rápida con R.
            </span>
          </div>
        </footer>
      </div>

      {/* Modal: Tienda y Ruleta */}
      {activeModal === 'shop' && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-slate-900 border border-amber-400/50 rounded-2xl p-5 md:p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-amber-400" />
                <h2 className="pixel-font text-lg font-bold text-white">Tienda & Ruleta Ultimate</h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-300 tabular-nums">
                  <Coins className="w-4 h-4" />
                  {progress.coins}
                </span>
                <button
                  onClick={() => setActiveModal('none')}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Prize Roulette */}
            <div className="mt-4 bg-gradient-to-r from-amber-500/15 to-orange-500/10 border border-amber-400/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="pixel-font text-sm font-bold text-amber-300 flex items-center gap-2">
                  <Dices className="w-4 h-4" />
                  Ruleta de Premios
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Prueba suerte para desbloquear equipos especiales, balones o monedas extra.
                </p>
                {rouletteResult && (
                  <div className="text-xs font-bold text-emerald-300 mt-1.5">{rouletteResult}</div>
                )}
              </div>
              <button
                onClick={spinRoulette}
                disabled={progress.coins < ROULETTE_COST}
                className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 whitespace-nowrap ${
                  progress.coins >= ROULETTE_COST
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Dices className="w-4 h-4" />
                Girar ({ROULETTE_COST} monedas)
              </button>
            </div>

            {/* Shop Items Grid */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SHOP_ITEMS.map((item) => {
                const owned = progress.unlockedShopIds.includes(item.id);
                const canAfford = progress.coins >= item.price;
                return (
                  <div
                    key={item.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-sm shrink-0"
                          style={{ backgroundColor: item.accentColor }}
                        />
                        <span className="pixel-font text-xs font-bold text-white truncate">
                          {item.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">{item.subtitle}</p>
                    </div>
                    {owned ? (
                      <span className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-bold flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Tuyo
                      </span>
                    ) : (
                      <button
                        onClick={() => buyShopItem(item.id, item.price, item.title)}
                        disabled={!canAfford}
                        className={`px-3 py-2 rounded-lg text-xs font-bold shrink-0 tabular-nums ${
                          canAfford
                            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {item.price} mon.
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Vitrina de Trofeos */}
      {activeModal === 'trophies' && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-slate-900 border border-amber-400/50 rounded-2xl p-5 md:p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-5 h-5 text-amber-400" />
                <h2 className="pixel-font text-lg font-bold text-white">Vitrina de Trofeos</h2>
              </div>
              <button
                onClick={() => setActiveModal('none')}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <div className="text-[11px] text-slate-400">Victorias</div>
                <div className="pixel-font text-lg font-black text-sky-400 tabular-nums mt-0.5">
                  {progress.matchesWon}
                </div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <div className="text-[11px] text-slate-400">Goles Totales</div>
                <div className="pixel-font text-lg font-black text-emerald-400 tabular-nums mt-0.5">
                  {progress.totalGoals}
                </div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <div className="text-[11px] text-slate-400">Mejor Racha</div>
                <div className="pixel-font text-lg font-black text-orange-400 tabular-nums mt-0.5">
                  {progress.bestStreak}
                </div>
              </div>
            </div>

            <div className="mt-4">
              {progress.trophies.length === 0 ? (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 text-center text-sm text-slate-400">
                  Aún no has ganado ninguna copa. Juega un <strong>Torneo de 8 Equipos</strong> o una{' '}
                  <strong>Copa de Amigos</strong> para llenar tu vitrina.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {progress.trophies.map((t) => (
                    <div
                      key={t.id}
                      className="bg-slate-950 border border-amber-400/30 rounded-xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-amber-400/15 text-amber-400 flex items-center justify-center shrink-0">
                          <Trophy className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="pixel-font text-xs font-bold text-white">{t.title}</div>
                          <div className="text-[11px] text-slate-400">Campeón: {t.teamName}</div>
                        </div>
                      </div>
                      <span className="pixel-font text-sm font-black text-amber-300 tabular-nums">
                        x{t.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Misiones del Día */}
      {activeModal === 'missions' && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-slate-900 border border-emerald-400/50 rounded-2xl p-5 md:p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <Target className="w-5 h-5 text-emerald-400" />
                <h2 className="pixel-font text-lg font-bold text-white">Misiones del Día</h2>
              </div>
              <button
                onClick={() => setActiveModal('none')}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              {progress.dailyMissions.map((m) => {
                const done = m.progress >= m.target;
                return (
                  <div
                    key={m.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-white">{m.title}</div>
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-400"
                            style={{ width: `${Math.min(100, (m.progress / m.target) * 100)}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-300 tabular-nums">
                          {Math.min(m.progress, m.target)}/{m.target}
                        </span>
                      </div>
                    </div>
                    {m.claimed ? (
                      <span className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 text-xs font-bold shrink-0">
                        Reclamada
                      </span>
                    ) : done ? (
                      <button
                        onClick={() => claimMission(m.id)}
                        className="px-3 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer shrink-0 tabular-nums"
                      >
                        +{m.rewardCoins} mon.
                      </button>
                    ) : (
                      <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-amber-300 text-xs font-bold shrink-0 tabular-nums">
                        +{m.rewardCoins}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
