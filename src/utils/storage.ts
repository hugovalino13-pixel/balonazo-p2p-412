import { createDailyMissionsForDate, getTodayDateString } from '../data/shop';
import { PlayerProgress } from '../types/game';

const STORAGE_KEY = 'pixel_sports_arena_progress_v2';
const LEGACY_KEY = 'soccer_random_ultimate_progress_v1';

export function createDefaultProgress(): PlayerProgress {
  const today = getTodayDateString();
  return {
    totalGoals: 0,
    matchesWon: 0,
    hardWins: 0,
    comebackGoals: 0,
    powerShotsHit: 0,
    summerWins: 0,
    coins: 100,
    bestStreak: 0,
    unlockedShopIds: [],
    trophies: [],
    dailyMissionsDate: today,
    dailyMissions: createDailyMissionsForDate(today),
    sportsPlayedToday: [],
  };
}

export const DEFAULT_PROGRESS: PlayerProgress = createDefaultProgress();

export function loadProgress(): PlayerProgress {
  const today = getTodayDateString();
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const sameDay = parsed.dailyMissionsDate === today && Array.isArray(parsed.dailyMissions) && parsed.dailyMissions.length === 3;

    return {
      totalGoals: typeof parsed.totalGoals === 'number' ? parsed.totalGoals : 0,
      matchesWon: typeof parsed.matchesWon === 'number' ? parsed.matchesWon : 0,
      hardWins: typeof parsed.hardWins === 'number' ? parsed.hardWins : 0,
      comebackGoals: typeof parsed.comebackGoals === 'number' ? parsed.comebackGoals : 0,
      powerShotsHit: typeof parsed.powerShotsHit === 'number' ? parsed.powerShotsHit : 0,
      summerWins: typeof parsed.summerWins === 'number' ? parsed.summerWins : 0,
      coins: typeof parsed.coins === 'number' ? parsed.coins : 100,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
      unlockedShopIds: Array.isArray(parsed.unlockedShopIds) ? parsed.unlockedShopIds : [],
      trophies: Array.isArray(parsed.trophies) ? parsed.trophies : [],
      dailyMissionsDate: today,
      dailyMissions: sameDay && parsed.dailyMissions ? parsed.dailyMissions : createDailyMissionsForDate(today),
      sportsPlayedToday: sameDay && Array.isArray(parsed.sportsPlayedToday) ? parsed.sportsPlayedToday : [],
    };
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}
