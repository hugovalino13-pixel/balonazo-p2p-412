import { BallStyle, DailyMission, SportId } from '../types/game';

export interface ShopItemDef {
  id: string;
  kind: 'team' | 'ball';
  title: string;
  subtitle: string;
  price: number;
  targetId: string;
  accentColor: string;
}

export const SHOP_ITEMS: ShopItemDef[] = [
  {
    id: 'team_robots',
    kind: 'team',
    title: 'Cyber Robots',
    subtitle: 'Equipo especial · Chasis metálico y visor láser (94 OVR)',
    price: 120,
    targetId: 'robots',
    accentColor: '#06b6d4',
  },
  {
    id: 'team_pirates',
    kind: 'team',
    title: 'Corsarios FC',
    subtitle: 'Equipo especial · Pañuelo pirata y cañonazos (93 OVR)',
    price: 120,
    targetId: 'pirates',
    accentColor: '#dc2626',
  },
  {
    id: 'team_aliens',
    kind: 'team',
    title: 'Galácticos OVNI',
    subtitle: 'Equipo especial · Salto antigravedad alienígena (95 OVR)',
    price: 150,
    targetId: 'aliens',
    accentColor: '#84cc16',
  },
  {
    id: 'team_ninjas',
    kind: 'team',
    title: 'Clan Sombra',
    subtitle: 'Equipo especial · Máscara ninja y velocidad 97 (94 OVR)',
    price: 150,
    targetId: 'ninjas',
    accentColor: '#ef4444',
  },
  {
    id: 'ball_beach',
    kind: 'ball',
    title: 'Balón de Playa',
    subtitle: 'Objeto especial · Más ligero, flotante y con súper bote',
    price: 80,
    targetId: 'beach',
    accentColor: '#38bdf8',
  },
  {
    id: 'ball_bowling',
    kind: 'ball',
    title: 'Bola de Bolos',
    subtitle: 'Objeto especial · Pesada, veloz e imparable en los rebotes',
    price: 100,
    targetId: 'bowling',
    accentColor: '#a855f7',
  },
  {
    id: 'ball_rainbow',
    kind: 'ball',
    title: 'Balón Arcoíris',
    subtitle: 'Objeto especial · Estela multicolor brillante en cada tiro',
    price: 110,
    targetId: 'rainbow',
    accentColor: '#facc15',
  },
];

export const ROULETTE_COST = 80;

export const BALL_STYLE_INFO: Record<
  BallStyle,
  { label: string; shopItemId?: string; description: string }
> = {
  classic: { label: 'Clásico', description: 'Equilibrio arcade oficial' },
  gold: { label: 'Oro', description: 'Brillo dorado de campeón' },
  fire: { label: 'Fuego', description: 'Estela de chispas (+7% potencia)' },
  beach: { label: 'Playa', shopItemId: 'ball_beach', description: 'Ligero y flotante (+bote)' },
  bowling: { label: 'Bolos', shopItemId: 'ball_bowling', description: 'Pesado y demoledor' },
  rainbow: { label: 'Arcoíris', shopItemId: 'ball_rainbow', description: 'Estela multicolor vibrante' },
};

export interface SportInfo {
  id: SportId;
  name: string;
  shortLabel: string;
  tagline: string;
  cardBg: string;
  cardBorder: string;
  accentText: string;
}

export const SPORTS_LIST: SportInfo[] = [
  {
    id: 'soccer',
    name: 'Fútbol',
    shortLabel: 'Fútbol',
    tagline: 'Porterías, remates de cabeza y tiros potentes',
    cardBg: 'from-emerald-600/25 to-slate-900',
    cardBorder: 'border-emerald-400',
    accentText: 'text-emerald-300',
  },
  {
    id: 'basket',
    name: 'Baloncesto',
    shortLabel: 'Basket',
    tagline: 'Aros con tablero, +2 pts y +3 pts de triple',
    cardBg: 'from-orange-600/25 to-slate-900',
    cardBorder: 'border-orange-400',
    accentText: 'text-orange-300',
  },
  {
    id: 'boxing',
    name: 'Boxeo',
    shortLabel: 'Boxeo',
    tagline: 'Ring con cuerdas, guantes gigantes y KO directo',
    cardBg: 'from-rose-600/25 to-slate-900',
    cardBorder: 'border-rose-400',
    accentText: 'text-rose-300',
  },
  {
    id: 'hockey',
    name: 'Hockey Hielo',
    shortLabel: 'Hockey',
    tagline: 'Pista deslizante y disco rápido a ras de hielo',
    cardBg: 'from-cyan-600/25 to-slate-900',
    cardBorder: 'border-cyan-400',
    accentText: 'text-cyan-300',
  },
  {
    id: 'tennis',
    name: 'Tenis',
    shortLabel: 'Tenis',
    tagline: 'Red central y marcador real 15-30-40-JUEGO',
    cardBg: 'from-lime-600/25 to-slate-900',
    cardBorder: 'border-lime-400',
    accentText: 'text-lime-300',
  },
];

export interface CupDefinition {
  id: string;
  title: string;
  subtitle: string;
  sport: SportId;
  category: 'nations' | 'clubs';
  rewardCoins: number;
}

export const TOURNAMENT_CUPS: CupDefinition[] = [
  {
    id: 'world_cup',
    title: 'Copa Mundial (8 Selecciones)',
    subtitle: 'Cuartos, Semis y Gran Final · Fútbol internacional',
    sport: 'soccer',
    category: 'nations',
    rewardCoins: 180,
  },
  {
    id: 'club_cup',
    title: 'Copa de Clubes (8 Equipos)',
    subtitle: 'Cuartos, Semis y Gran Final · Fútbol de clubes',
    sport: 'soccer',
    category: 'clubs',
    rewardCoins: 180,
  },
  {
    id: 'basket_cup',
    title: 'Copa de Baloncesto',
    subtitle: '8 equipos en busca del trofeo de triples y mates',
    sport: 'basket',
    category: 'clubs',
    rewardCoins: 190,
  },
  {
    id: 'boxing_cup',
    title: 'Cinturón de Boxeo',
    subtitle: 'Eliminatoria de 8 luchadores hasta el KO campeón',
    sport: 'boxing',
    category: 'nations',
    rewardCoins: 190,
  },
  {
    id: 'hockey_cup',
    title: 'Copa sobre Hielo',
    subtitle: '8 selecciones sobre la pista helada de hockey',
    sport: 'hockey',
    category: 'nations',
    rewardCoins: 190,
  },
  {
    id: 'tennis_cup',
    title: 'Grand Slam Pixel',
    subtitle: 'Torneo de 8 tenistas con marcador 15-30-40-JUEGO',
    sport: 'tennis',
    category: 'nations',
    rewardCoins: 190,
  },
];

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDailyMissionsForDate(dateStr: string): DailyMission[] {
  const seed = dateStr.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const templates: DailyMission[] = [
    {
      id: `m_goals_${dateStr}`,
      title: 'Anota 6 goles o puntos totales',
      target: 6,
      progress: 0,
      rewardCoins: 60,
      claimed: false,
      type: 'goals',
    },
    {
      id: `m_wins_${dateStr}`,
      title: 'Gana 2 partidos en cualquier modo',
      target: 2,
      progress: 0,
      rewardCoins: 80,
      claimed: false,
      type: 'wins',
    },
    {
      id: `m_power_${dateStr}`,
      title: 'Consigue 2 tiros de fuego o KOs',
      target: 2,
      progress: 0,
      rewardCoins: 75,
      claimed: false,
      type: 'power_or_ko',
    },
    {
      id: `m_sports_${dateStr}`,
      title: 'Juega 2 deportes distintos hoy',
      target: 2,
      progress: 0,
      rewardCoins: 90,
      claimed: false,
      type: 'multi_sport',
    },
    {
      id: `m_streak_${dateStr}`,
      title: 'Alcanza una racha de 2 victorias',
      target: 2,
      progress: 0,
      rewardCoins: 100,
      claimed: false,
      type: 'streak',
    },
  ];

  const picked: DailyMission[] = [
    templates[0],
    templates[1],
    templates[2 + (seed % 3)],
  ];
  return picked;
}
