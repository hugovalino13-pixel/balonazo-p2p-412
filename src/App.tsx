import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { GameArena } from './components/GameArena';
import { MainMenu } from './components/MainMenu';
import { OnlineLobby } from './components/OnlineLobby';
import { PixelAvatar } from './components/PixelAvatar';
import { TeamCrest } from './components/TeamCrest';
import { CHARACTERS, getCharacterById } from './data/characters';
import { TOURNAMENT_CUPS } from './data/shop';
import { CLUB_TEAMS, getTeamById, NATIONAL_TEAMS, TEAMS } from './data/teams';
import { onlineClient, type PeerPhase } from './online/onlineClient';
import {
  MatchConfig,
  OnlineRoomView,
  PlayerProgress,
  StreakRunState,
  TournamentMatch,
  TournamentPlayer,
  TournamentState,
} from './types/game';
import { loadProgress, saveProgress } from './utils/storage';

const DEFAULT_CONFIG: MatchConfig = {
  sport: 'soccer',
  mode: '1P',
  difficulty: 'normal',
  targetGoals: 5,
  teamFormat: '2v2',
  randomMode: 'auto',
  randomFrequency: 'classic_mix',
  ballStyle: 'classic',
  comebackEnabled: true,
  season: 'winter',
  selectionCategory: 'nations',
  p1TeamId: 'spain',
  p2TeamId: 'france',
  p1CharacterId: 'hugo',
  p2CharacterId: 'enzo',
};

function createFriendsTournamentState(
  players: TournamentPlayer[],
  baseConfig: MatchConfig
): TournamentState {
  const matches: TournamentMatch[] =
    players.length === 3
      ? [
          {
            id: 'semi-1',
            roundLabel: 'Semifinal Única',
            sport: 'soccer',
            player1Id: players[0].id,
            player2Id: players[1].id,
            score1: null,
            score2: null,
            winnerId: null,
          },
          {
            id: 'final',
            roundLabel: 'Gran Final',
            sport: 'soccer',
            player1Id: null,
            player2Id: players[2].id,
            score1: null,
            score2: null,
            winnerId: null,
          },
        ]
      : [
          {
            id: 'semi-1',
            roundLabel: 'Semifinal 1',
            sport: 'soccer',
            player1Id: players[0].id,
            player2Id: players[1].id,
            score1: null,
            score2: null,
            winnerId: null,
          },
          {
            id: 'semi-2',
            roundLabel: 'Semifinal 2',
            sport: 'soccer',
            player1Id: players[2].id,
            player2Id: players[3].id,
            score1: null,
            score2: null,
            winnerId: null,
          },
          {
            id: 'final',
            roundLabel: 'Gran Final',
            sport: 'soccer',
            player1Id: null,
            player2Id: null,
            score1: null,
            score2: null,
            winnerId: null,
          },
        ];

  return {
    kind: 'friends',
    cupId: 'friends_cup',
    title: 'Copa de Amigos',
    sport: 'soccer',
    rotateSports: false,
    players,
    humanPlayerIds: players.map((p) => p.id),
    matches,
    currentMatchIndex: 0,
    championId: null,
    baseConfig,
  };
}

function createCup8TournamentState(
  cupId: string,
  userTeamId: string,
  baseConfig: MatchConfig
): TournamentState {
  const cup = TOURNAMENT_CUPS.find((c) => c.id === cupId) ?? TOURNAMENT_CUPS[0];
  const pool = cup.category === 'nations' ? NATIONAL_TEAMS : CLUB_TEAMS;
  const userTeam = pool.find((t) => t.id === userTeamId) ?? pool[0];
  const others = pool.filter((t) => t.id !== userTeam.id).slice(0, 7);

  const players: TournamentPlayer[] = [
    { id: 'cup-user', name: 'Tú', teamId: userTeam.id },
    ...others.map((t, i) => ({ id: `cup-ai-${i + 1}`, name: t.name, teamId: t.id })),
  ];

  const matches: TournamentMatch[] = [
    { id: 'qf-1', roundLabel: 'Cuartos 1', sport: 'soccer', player1Id: players[0].id, player2Id: players[1].id, score1: null, score2: null, winnerId: null },
    { id: 'qf-2', roundLabel: 'Cuartos 2', sport: 'soccer', player1Id: players[2].id, player2Id: players[3].id, score1: null, score2: null, winnerId: null },
    { id: 'qf-3', roundLabel: 'Cuartos 3', sport: 'soccer', player1Id: players[4].id, player2Id: players[5].id, score1: null, score2: null, winnerId: null },
    { id: 'qf-4', roundLabel: 'Cuartos 4', sport: 'soccer', player1Id: players[6].id, player2Id: players[7].id, score1: null, score2: null, winnerId: null },
    { id: 'sf-1', roundLabel: 'Semifinal 1', sport: 'soccer', player1Id: null, player2Id: null, score1: null, score2: null, winnerId: null },
    { id: 'sf-2', roundLabel: 'Semifinal 2', sport: 'soccer', player1Id: null, player2Id: null, score1: null, score2: null, winnerId: null },
    { id: 'final', roundLabel: 'Gran Final', sport: 'soccer', player1Id: null, player2Id: null, score1: null, score2: null, winnerId: null },
  ];

  return {
    kind: 'cup8',
    cupId: cup.id,
    title: cup.title,
    sport: 'soccer',
    rotateSports: false,
    players,
    humanPlayerIds: ['cup-user'],
    matches,
    currentMatchIndex: 0,
    championId: null,
    baseConfig,
  };
}

function simulateAiMatch(
  p1Id: string,
  p2Id: string,
  players: TournamentPlayer[],
  targetGoals: number
): { score1: number; score2: number; winnerId: string } {
  const t1 = getTeamById(players.find((p) => p.id === p1Id)?.teamId ?? 'spain');
  const t2 = getTeamById(players.find((p) => p.id === p2Id)?.teamId ?? 'france');
  const p1Chance = 0.5 + (t1.ovr - t2.ovr) * 0.025;
  const p1Wins = Math.random() < p1Chance;
  const loserScore = Math.floor(Math.random() * targetGoals);
  return {
    score1: p1Wins ? targetGoals : loserScore,
    score2: p1Wins ? loserScore : targetGoals,
    winnerId: p1Wins ? p1Id : p2Id,
  };
}

function pickStreakOpponent(wins: number, userTeamId: string) {
  const candidates = [...NATIONAL_TEAMS, ...CLUB_TEAMS].filter((t) => t.id !== userTeamId);
  const idx = (wins * 3 + Math.floor(Math.random() * 2)) % candidates.length;
  return candidates[idx] ?? TEAMS[1];
}

export default function App() {
  const [initialInviteCode] = useState<string | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    const param = new URLSearchParams(window.location.search).get('sala');
    return param ? param.trim().toUpperCase() : undefined;
  });
  const [onlineOpen, setOnlineOpen] = useState<boolean>(() => Boolean(initialInviteCode));
  const [onlineBaseConfig, setOnlineBaseConfig] = useState<MatchConfig>(DEFAULT_CONFIG);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomView | null>(() => onlineClient.getRoom());
  const [onlineSlot, setOnlineSlot] = useState<1 | 2 | null>(() => onlineClient.getYourSlot());
  const [onlinePhase, setOnlinePhase] = useState<PeerPhase>(() => onlineClient.getPhase());
  const [onlineError, setOnlineError] = useState<string | null>(null);

  const [inMatch, setInMatch] = useState(false);
  const [matchKey, setMatchKey] = useState(0);
  const [matchConfig, setMatchConfig] = useState<MatchConfig>(DEFAULT_CONFIG);
  const [tournament, setTournament] = useState<TournamentState | null>(null);
  const [streakRun, setStreakRun] = useState<StreakRunState | null>(null);
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const progressRef = useRef<PlayerProgress>(progress);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => soundEngine.isSfxEnabled());
  const [musicEnabled, setMusicEnabled] = useState<boolean>(() => soundEngine.isMusicEnabled());

  useEffect(() => {
    const unsubRoom = onlineClient.onRoom((room, slot) => {
      setOnlineRoom(room);
      setOnlineSlot(slot);
      if (room && room.status === 'countdown') {
        setMatchKey((k) => k + 1);
      }
    });
    const unsubPhase = onlineClient.onPhase((phase) => {
      setOnlinePhase(phase);
    });
    const unsubErr = onlineClient.onError((msg) => {
      setOnlineError(msg);
    });
    return () => {
      unsubRoom();
      unsubPhase();
      unsubErr();
    };
  }, []);

  const handleUpdateProgress = useCallback(
    (updater: (prev: PlayerProgress) => PlayerProgress): string[] => {
      const prev = progressRef.current;
      const next = updater(prev);
      const newlyUnlocked = CHARACTERS.filter(
        (c) => !c.unlockedByDefault && !c.unlockCheck(prev) && c.unlockCheck(next)
      ).map((c) => c.id);
      progressRef.current = next;
      saveProgress(next);
      setProgress(next);
      return newlyUnlocked;
    },
    []
  );

  const handleMatchComplete = useCallback(
    (info: { winner: 1 | 2; score1: number; score2: number; powerShotsP1: number }) => {
      const coinsEarned = info.winner === 1 ? 35 : 15;
      handleUpdateProgress((prev) => {
        const nextSports = prev.sportsPlayedToday.includes('soccer')
          ? prev.sportsPlayedToday
          : [...prev.sportsPlayedToday, 'soccer' as const];

        return {
          ...prev,
          coins: prev.coins + coinsEarned,
          sportsPlayedToday: nextSports,
          dailyMissions: prev.dailyMissions.map((m) => {
            if (m.type === 'goals') {
              return { ...m, progress: Math.min(m.target, m.progress + info.score1) };
            }
            if (m.type === 'wins' && info.winner === 1) {
              return { ...m, progress: Math.min(m.target, m.progress + 1) };
            }
            if (m.type === 'power_or_ko') {
              return { ...m, progress: Math.min(m.target, m.progress + info.powerShotsP1) };
            }
            if (m.type === 'multi_sport') {
              return { ...m, progress: Math.min(m.target, nextSports.length) };
            }
            return m;
          }),
        };
      });
    },
    [handleUpdateProgress]
  );

  const handleToggleSfx = useCallback(() => {
    setSfxEnabled((prev) => {
      const next = !prev;
      soundEngine.setSfxEnabled(next);
      if (next) soundEngine.playClick();
      return next;
    });
  }, []);

  const handleToggleMusic = useCallback(() => {
    setMusicEnabled((prev) => {
      const next = !prev;
      soundEngine.setMusicEnabled(next);
      return next;
    });
  }, []);

  const handleStartMatch = useCallback((config: MatchConfig) => {
    setTournament(null);
    setStreakRun(null);
    setMatchConfig(config);
    setMatchKey((k) => k + 1);
    setInMatch(true);
  }, []);

  const handleStartFriendsCup = useCallback(
    (players: TournamentPlayer[], baseConfig: MatchConfig) => {
      setStreakRun(null);
      setTournament(createFriendsTournamentState(players, baseConfig));
      setInMatch(false);
    },
    []
  );

  const handleStartCup8 = useCallback(
    (cupId: string, userTeamId: string, baseConfig: MatchConfig) => {
      setStreakRun(null);
      setTournament(createCup8TournamentState(cupId, userTeamId, baseConfig));
      setInMatch(false);
    },
    []
  );

  const handleStartStreak = useCallback((baseConfig: MatchConfig) => {
    setTournament(null);
    const opponent = pickStreakOpponent(0, baseConfig.p1TeamId);
    setStreakRun({
      active: true,
      wins: 0,
      lost: false,
      lastOpponentName: opponent.name,
      lastCoinsEarned: 0,
      baseConfig,
    });
    setMatchConfig({
      ...baseConfig,
      mode: '1P',
      difficulty: 'easy',
      selectionCategory: baseConfig.selectionCategory === 'players' ? 'nations' : baseConfig.selectionCategory,
      p2TeamId: opponent.id,
    });
    setMatchKey((k) => k + 1);
    setInMatch(true);
  }, []);

  const handleStreakContinue = useCallback(
    (winner: 1 | 2) => {
      if (!streakRun) return;
      if (winner === 1) {
        const nextWins = streakRun.wins + 1;
        const bonusCoins = 25;
        const nextOpponent = pickStreakOpponent(nextWins, streakRun.baseConfig.p1TeamId);
        const nextDifficulty = nextWins >= 4 ? 'hard' : nextWins >= 2 ? 'normal' : 'easy';

        handleUpdateProgress((prev) => {
          const nextBest = Math.max(prev.bestStreak, nextWins);
          return {
            ...prev,
            coins: prev.coins + bonusCoins,
            bestStreak: nextBest,
            dailyMissions: prev.dailyMissions.map((m) =>
              m.type === 'streak' ? { ...m, progress: Math.min(m.target, nextBest) } : m
            ),
          };
        });

        setStreakRun({
          ...streakRun,
          wins: nextWins,
          lastOpponentName: nextOpponent.name,
          lastCoinsEarned: streakRun.lastCoinsEarned + bonusCoins,
        });
        setMatchConfig({
          ...streakRun.baseConfig,
          mode: '1P',
          difficulty: nextDifficulty,
          p2TeamId: nextOpponent.id,
        });
        setMatchKey((k) => k + 1);
        setInMatch(true);
      } else {
        setStreakRun({ ...streakRun, active: false, lost: true });
        setInMatch(false);
      }
    },
    [handleUpdateProgress, streakRun]
  );

  const awardTournamentTrophy = useCallback(
    (cupId: string, title: string, teamId: string, rewardCoins: number) => {
      const team = getTeamById(teamId);
      handleUpdateProgress((prev) => {
        const existing = prev.trophies.find((t) => t.cupId === cupId && t.teamId === teamId);
        const nextTrophies = existing
          ? prev.trophies.map((t) =>
              t.id === existing.id ? { ...t, count: t.count + 1, wonAt: new Date().toISOString() } : t
            )
          : [
              ...prev.trophies,
              {
                id: `${cupId}_${teamId}_${Date.now()}`,
                cupId,
                title,
                sport: 'soccer' as const,
                teamId,
                teamName: team.name,
                wonAt: new Date().toISOString(),
                count: 1,
              },
            ];
        return {
          ...prev,
          coins: prev.coins + rewardCoins,
          trophies: nextTrophies,
        };
      });
    },
    [handleUpdateProgress]
  );

  const handleLaunchTournamentMatch = useCallback(() => {
    if (!tournament) return;
    const current = tournament.matches[tournament.currentMatchIndex];
    if (!current || !current.player1Id || !current.player2Id) return;

    const p1 = tournament.players.find((p) => p.id === current.player1Id);
    const p2 = tournament.players.find((p) => p.id === current.player2Id);
    if (!p1 || !p2) return;

    const t1 = getTeamById(p1.teamId);
    const t2 = getTeamById(p2.teamId);

    soundEngine.playClick();
    setMatchConfig({
      ...tournament.baseConfig,
      sport: 'soccer',
      mode: tournament.kind === 'cup8' ? '1P' : '2P',
      selectionCategory: t1.category,
      p1TeamId: t1.id,
      p2TeamId: t2.id,
      p1LabelOverride: tournament.kind === 'cup8' ? t1.name : `${p1.name} (${t1.shortName})`,
      p2LabelOverride: tournament.kind === 'cup8' ? t2.name : `${p2.name} (${t2.shortName})`,
    });
    setMatchKey((k) => k + 1);
    setInMatch(true);
  }, [tournament]);

  const handleTournamentMatchEnd = useCallback(
    (score1: number, score2: number) => {
      if (!tournament) return;

      const idx = tournament.currentMatchIndex;
      const current = tournament.matches[idx];
      if (!current || !current.player1Id || !current.player2Id) return;

      const winnerId = score1 >= score2 ? current.player1Id : current.player2Id;
      const updatedMatches = tournament.matches.map((m, i) =>
        i === idx ? { ...m, score1, score2, winnerId } : { ...m }
      );

      if (tournament.kind === 'friends') {
        if (tournament.players.length === 3 && idx === 0) {
          updatedMatches[1].player1Id = winnerId;
        } else if (tournament.players.length === 4) {
          if (idx === 0) updatedMatches[2].player1Id = winnerId;
          else if (idx === 1) updatedMatches[2].player2Id = winnerId;
        }
        const isFinal = idx === updatedMatches.length - 1;
        if (isFinal) {
          soundEngine.playUnlock();
          const champ = tournament.players.find((p) => p.id === winnerId);
          if (champ) {
            awardTournamentTrophy('friends_cup', 'Copa de Amigos', champ.teamId, 100);
          }
        }
        setTournament({
          ...tournament,
          matches: updatedMatches,
          currentMatchIndex: isFinal ? idx : idx + 1,
          championId: isFinal ? winnerId : null,
        });
      } else {
        // 8-Team Bracket: simulate sibling AI-vs-AI matches in same round & advance winners
        const targetGoals = tournament.baseConfig.targetGoals;
        if (idx === 0) {
          // Simulate QF2, QF3, QF4
          for (let q = 1; q <= 3; q++) {
            const qm = updatedMatches[q];
            if (qm.player1Id && qm.player2Id) {
              const sim = simulateAiMatch(qm.player1Id, qm.player2Id, tournament.players, targetGoals);
              qm.score1 = sim.score1;
              qm.score2 = sim.score2;
              qm.winnerId = sim.winnerId;
            }
          }
          updatedMatches[4].player1Id = updatedMatches[0].winnerId;
          updatedMatches[4].player2Id = updatedMatches[1].winnerId;
          updatedMatches[5].player1Id = updatedMatches[2].winnerId;
          updatedMatches[5].player2Id = updatedMatches[3].winnerId;

          const userEliminated = winnerId !== 'cup-user';
          if (userEliminated) {
            // Finish remaining bracket for display
            const sf1 = simulateAiMatch(updatedMatches[4].player1Id!, updatedMatches[4].player2Id!, tournament.players, targetGoals);
            updatedMatches[4].score1 = sf1.score1;
            updatedMatches[4].score2 = sf1.score2;
            updatedMatches[4].winnerId = sf1.winnerId;
            const sf2 = simulateAiMatch(updatedMatches[5].player1Id!, updatedMatches[5].player2Id!, tournament.players, targetGoals);
            updatedMatches[5].score1 = sf2.score1;
            updatedMatches[5].score2 = sf2.score2;
            updatedMatches[5].winnerId = sf2.winnerId;
            updatedMatches[6].player1Id = sf1.winnerId;
            updatedMatches[6].player2Id = sf2.winnerId;
            const fin = simulateAiMatch(sf1.winnerId, sf2.winnerId, tournament.players, targetGoals);
            updatedMatches[6].score1 = fin.score1;
            updatedMatches[6].score2 = fin.score2;
            updatedMatches[6].winnerId = fin.winnerId;
            setTournament({
              ...tournament,
              matches: updatedMatches,
              currentMatchIndex: 6,
              championId: fin.winnerId,
            });
          } else {
            setTournament({
              ...tournament,
              matches: updatedMatches,
              currentMatchIndex: 4,
              championId: null,
            });
          }
        } else if (idx === 4) {
          // User finished Semifinal 1; simulate Semifinal 2
          const sf2 = simulateAiMatch(updatedMatches[5].player1Id!, updatedMatches[5].player2Id!, tournament.players, targetGoals);
          updatedMatches[5].score1 = sf2.score1;
          updatedMatches[5].score2 = sf2.score2;
          updatedMatches[5].winnerId = sf2.winnerId;
          updatedMatches[6].player1Id = updatedMatches[4].winnerId;
          updatedMatches[6].player2Id = sf2.winnerId;

          if (winnerId !== 'cup-user') {
            const fin = simulateAiMatch(updatedMatches[6].player1Id!, updatedMatches[6].player2Id!, tournament.players, targetGoals);
            updatedMatches[6].score1 = fin.score1;
            updatedMatches[6].score2 = fin.score2;
            updatedMatches[6].winnerId = fin.winnerId;
            setTournament({
              ...tournament,
              matches: updatedMatches,
              currentMatchIndex: 6,
              championId: fin.winnerId,
            });
          } else {
            setTournament({
              ...tournament,
              matches: updatedMatches,
              currentMatchIndex: 6,
              championId: null,
            });
          }
        } else if (idx === 6) {
          const isUserChamp = winnerId === 'cup-user';
          if (isUserChamp) {
            soundEngine.playUnlock();
            const userPlayer = tournament.players.find((p) => p.id === 'cup-user');
            const cup = TOURNAMENT_CUPS.find((c) => c.id === tournament.cupId);
            if (userPlayer) {
              awardTournamentTrophy(
                tournament.cupId,
                tournament.title,
                userPlayer.teamId,
                cup?.rewardCoins ?? 180
              );
            }
          }
          setTournament({
            ...tournament,
            matches: updatedMatches,
            currentMatchIndex: 6,
            championId: winnerId,
          });
        }
      }

      setInMatch(false);
    },
    [awardTournamentTrophy, tournament]
  );

  const handleExitToMenu = useCallback(() => {
    setInMatch(false);
    setTournament(null);
    setStreakRun(null);
    if (onlineOpen || onlineRoom) {
      onlineClient.leaveRoom();
      setOnlineOpen(false);
      setOnlineRoom(null);
      setOnlineSlot(null);
      setOnlineError(null);
      if (typeof window !== 'undefined' && window.location.search.includes('sala=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, [onlineOpen, onlineRoom]);

  const handleOpenOnline = useCallback((baseConfig: MatchConfig) => {
    setTournament(null);
    setStreakRun(null);
    setInMatch(false);
    setOnlineBaseConfig(baseConfig);
    setOnlineError(null);
    setOnlineOpen(true);
  }, []);

  if (onlineOpen && onlineRoom && onlineSlot && onlineRoom.status !== 'waiting') {
    return (
      <GameArena
        key={`online-${onlineRoom.code}-${matchKey}`}
        config={onlineRoom.config}
        progress={progress}
        onUpdateProgress={handleUpdateProgress}
        onMatchComplete={handleMatchComplete}
        onExitToMenu={handleExitToMenu}
        sfxEnabled={sfxEnabled}
        musicEnabled={musicEnabled}
        onToggleSfx={handleToggleSfx}
        onToggleMusic={handleToggleMusic}
        onlineRoom={onlineRoom}
        onlineSlot={onlineSlot}
        onlinePhase={onlinePhase}
      />
    );
  }

  if (onlineOpen) {
    return (
      <OnlineLobby
        baseConfig={onlineBaseConfig}
        progress={progress}
        room={onlineRoom}
        yourSlot={onlineSlot}
        phase={onlinePhase}
        errorMsg={onlineError}
        initialJoinCode={initialInviteCode}
        onClearError={() => setOnlineError(null)}
        onExitToMenu={handleExitToMenu}
      />
    );
  }

  if (inMatch) {
    const activeMatch = tournament ? tournament.matches[tournament.currentMatchIndex] : null;
    return (
      <GameArena
        key={matchKey}
        config={matchConfig}
        progress={progress}
        onUpdateProgress={handleUpdateProgress}
        onMatchComplete={handleMatchComplete}
        onExitToMenu={handleExitToMenu}
        sfxEnabled={sfxEnabled}
        musicEnabled={musicEnabled}
        onToggleSfx={handleToggleSfx}
        onToggleMusic={handleToggleMusic}
        tournamentMatchLabel={activeMatch ? `${tournament?.title} · ${activeMatch.roundLabel}` : undefined}
        tournamentButtonLabel={tournament?.kind === 'cup8' ? 'Continuar Torneo' : 'Continuar Copa de Amigos'}
        onTournamentMatchEnd={tournament ? handleTournamentMatchEnd : undefined}
        streakWins={streakRun ? streakRun.wins : undefined}
        onStreakContinue={streakRun ? handleStreakContinue : undefined}
      />
    );
  }

  if (streakRun && streakRun.lost) {
    const userTeam = getTeamById(streakRun.baseConfig.p1TeamId);
    return (
      <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col items-center justify-center px-4 py-6">
        <div className="w-full max-w-lg bg-slate-900 border-2 border-orange-400/60 rounded-2xl p-6 md:p-8 text-center shadow-2xl">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-orange-500/20 text-orange-400 mb-3">
            <Flame className="w-8 h-8" />
          </div>
          <h1 className="pixel-font text-2xl font-black text-white">FIN DE LA RACHA</h1>
          <p className="text-sm text-slate-300 mt-1">
            Caíste ante <strong className="text-rose-400">{streakRun.lastOpponentName}</strong> con {userTeam.name}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-400">Victorias Seguidas</div>
              <div className="pixel-font text-3xl font-black text-orange-400 tabular-nums mt-1">
                {streakRun.wins}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-400">Récord Personal</div>
              <div className="pixel-font text-3xl font-black text-amber-300 tabular-nums mt-1">
                {progress.bestStreak}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => {
                soundEngine.playClick();
                handleStartStreak(streakRun.baseConfig);
              }}
              className="flex-1 py-3 px-5 rounded-xl bg-orange-500 hover:bg-orange-400 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Intentar otra racha
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                handleExitToMenu();
              }}
              className="flex-1 py-3 px-5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Menú principal
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (tournament) {
    const findPlayer = (id: string | null) =>
      id ? tournament.players.find((p) => p.id === id) ?? null : null;
    const champion = findPlayer(tournament.championId);
    const championTeam = champion ? getTeamById(champion.teamId) : null;
    const championStriker = championTeam ? getCharacterById(championTeam.strikerCharacterId) : null;
    const nextMatch = tournament.matches[tournament.currentMatchIndex];
    const nextP1 = nextMatch ? findPlayer(nextMatch.player1Id) : null;
    const nextP2 = nextMatch ? findPlayer(nextMatch.player2Id) : null;
    const userWonCup = tournament.kind === 'cup8' ? tournament.championId === 'cup-user' : true;

    return (
      <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col items-center justify-center px-4 py-6">
        <div className="w-full max-w-5xl bg-slate-900 border-2 border-amber-400/50 rounded-2xl p-6 md:p-8 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-amber-400/20 text-amber-400 flex items-center justify-center">
                <Trophy className="w-7 h-7" />
              </div>
              <div>
                <h1 className="pixel-font text-xl md:text-2xl font-black text-white">
                  {tournament.title.toUpperCase()}
                </h1>
                <p className="text-xs text-slate-400">
                  {tournament.players.length} participantes · Partidos a {tournament.baseConfig.targetGoals} goles
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                soundEngine.playClick();
                handleExitToMenu();
              }}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Home className="w-4 h-4" />
              Volver al menú
            </button>
          </div>

          {champion && championTeam && championStriker && (
            <div className="mt-6 bg-gradient-to-b from-amber-500/20 to-slate-950 border-2 border-amber-400 rounded-2xl p-6 text-center">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-amber-400 text-slate-950 pixel-font text-xs font-black mb-3">
                <Trophy className="w-4 h-4" />
                {tournament.kind === 'cup8' && !userWonCup ? 'ELIMINADO · CAMPEÓN DEL TORNEO' : 'CAMPEÓN DEL TORNEO'}
              </div>
              <div className="flex items-center justify-center gap-5 my-2">
                <TeamCrest team={championTeam} size={64} />
                <PixelAvatar
                  palette={{
                    ...championStriker.palette,
                    skin: championTeam.strikerKit.skinOverride ?? championStriker.palette.skin,
                    hair: championTeam.strikerKit.hairOverride ?? championStriker.palette.hair,
                    jerseyPrimary: championTeam.strikerKit.jerseyPrimary,
                    jerseySecondary: championTeam.strikerKit.jerseySecondary,
                    jerseyPattern: championTeam.strikerKit.jerseyPattern ?? 'solid',
                    shorts: championTeam.strikerKit.shorts,
                    socks: championTeam.strikerKit.socks,
                    accessory: championTeam.strikerKit.accessoryOverride ?? championStriker.palette.accessory,
                    accessoryColor: championTeam.strikerKit.accessoryColorOverride ?? championStriker.palette.accessoryColor,
                  }}
                  facing={1}
                  size={78}
                  jerseyNumber={championStriker.jerseyNumber}
                />
              </div>
              <h2 className="pixel-font text-2xl md:text-3xl font-black text-amber-300 mt-2">
                ¡{champion.name === 'Tú' ? championTeam.name.toUpperCase() : champion.name.toUpperCase()} LEVANTA LA COPA!
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                {championTeam.name} ({championTeam.ovr} OVR)
              </p>

              <div className="mt-5 flex flex-col sm:flex-row justify-center gap-3">
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    if (tournament.kind === 'friends') {
                      setTournament(createFriendsTournamentState(tournament.players, tournament.baseConfig));
                    } else {
                      setTournament(
                        createCup8TournamentState(
                          tournament.cupId,
                          tournament.players[0].teamId,
                          tournament.baseConfig
                        )
                      );
                    }
                  }}
                  className="py-3 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  Jugar otra Copa igual
                </button>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    handleExitToMenu();
                  }}
                  className="py-3 px-6 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Home className="w-4 h-4" />
                  Cambiar equipos
                </button>
              </div>
            </div>
          )}

          {/* Bracket Match Cards */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {tournament.matches.map((match, idx) => {
              const p1 = findPlayer(match.player1Id);
              const p2 = findPlayer(match.player2Id);
              const t1 = p1 ? getTeamById(p1.teamId) : null;
              const t2 = p2 ? getTeamById(p2.teamId) : null;
              const isActive = !tournament.championId && idx === tournament.currentMatchIndex;

              return (
                <div
                  key={match.id}
                  className={`rounded-xl border p-3.5 flex flex-col gap-2.5 ${
                    isActive
                      ? 'bg-slate-950 border-amber-400 shadow-lg'
                      : match.winnerId
                        ? 'bg-slate-950/70 border-emerald-500/40'
                        : 'bg-slate-950/50 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="pixel-font text-[11px] font-bold text-amber-300">
                      {match.roundLabel}
                    </span>
                    {isActive && (
                      <span className="text-[10px] font-black text-slate-950 bg-amber-400 px-2 py-0.5 rounded">
                        SIGUIENTE
                      </span>
                    )}
                    {match.winnerId && (
                      <span className="text-[10px] font-bold text-emerald-400">FINALIZADO</span>
                    )}
                  </div>

                  <div
                    className={`flex items-center justify-between gap-2 p-2 rounded-lg border ${
                      match.winnerId && match.winnerId === p1?.id
                        ? 'bg-emerald-500/15 border-emerald-400/50'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {t1 && <TeamCrest team={t1} size={24} />}
                      <span className="text-xs font-bold text-white truncate">
                        {p1 ? (p1.id === 'cup-user' ? `Tú (${t1?.shortName})` : `${p1.name}`) : 'Por definir'}
                      </span>
                    </div>
                    <span className="pixel-font text-sm font-black text-sky-400 tabular-nums">
                      {match.score1 ?? '-'}
                    </span>
                  </div>

                  <div
                    className={`flex items-center justify-between gap-2 p-2 rounded-lg border ${
                      match.winnerId && match.winnerId === p2?.id
                        ? 'bg-emerald-500/15 border-emerald-400/50'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {t2 && <TeamCrest team={t2} size={24} />}
                      <span className="text-xs font-bold text-white truncate">
                        {p2 ? p2.name : 'Por definir'}
                      </span>
                    </div>
                    <span className="pixel-font text-sm font-black text-rose-400 tabular-nums">
                      {match.score2 ?? '-'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {!tournament.championId && nextMatch && nextP1 && nextP2 && (
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-950 border border-slate-800 rounded-xl p-4">
              <div className="text-sm">
                <div className="text-xs font-bold text-amber-300">{nextMatch.roundLabel}</div>
                <div className="font-bold text-white mt-0.5">
                  <span className="text-sky-400">
                    {nextP1.id === 'cup-user' ? `${getTeamById(nextP1.teamId).name} [Tecla W]` : `${nextP1.name} [Tecla W]`}
                  </span>
                  <span className="mx-2 text-slate-500">vs</span>
                  <span className="text-rose-400">
                    {tournament.kind === 'cup8' ? `${nextP2.name} [IA]` : `${nextP2.name} [Flecha ↑]`}
                  </span>
                </div>
              </div>

              <button
                onClick={handleLaunchTournamentMatch}
                className="w-full sm:w-auto py-3 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 pixel-font text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                JUGAR PARTIDO
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <MainMenu
      initialConfig={matchConfig}
      progress={progress}
      sfxEnabled={sfxEnabled}
      musicEnabled={musicEnabled}
      onToggleSfx={handleToggleSfx}
      onToggleMusic={handleToggleMusic}
      onUpdateProgress={handleUpdateProgress}
      onStartMatch={handleStartMatch}
      onStartFriendsCup={handleStartFriendsCup}
      onStartCup8={handleStartCup8}
      onStartStreak={handleStartStreak}
      onOpenOnline={handleOpenOnline}
    />
  );
}
