import { SEASONS } from '../data/seasons';
import { getTeamById } from '../data/teams';
import { BallEntity, BallStyle, CharacterPalette, SeasonId } from '../types/game';
import {
  BALL_RADIUS,
  GROUND_Y,
  KEEPER_SMALL_VISUAL_SCALE,
  KEEPER_VISUAL_SCALE,
  LEFT_GOAL_BACK_X,
  LEFT_GOAL_LINE_X,
  PLAYER_VISUAL_SCALE,
  POST_RADIUS,
  RIGHT_GOAL_BACK_X,
  RIGHT_GOAL_LINE_X,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  WorldState,
} from './physics';

const shadeCache = new Map<string, string>();

function shadeColor(hex: string, amount: number): string {
  const key = `${hex}_${amount}`;
  const cached = shadeCache.get(key);
  if (cached) return cached;

  let clean = hex.trim();
  if (!clean.startsWith('#') || (clean.length !== 7 && clean.length !== 4)) {
    return hex;
  }
  if (clean.length === 4) {
    clean = `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
  }
  const num = parseInt(clean.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
  const res = `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  shadeCache.set(key, res);
  return res;
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/**
 * High-performance 3D Voxel Box with extruded top face, side shadow face, and crisp outline.
 */
function vxBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  depth = 4,
  outline = '#0f172a'
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const d = Math.round(depth);

  if (outline) {
    ctx.fillStyle = outline;
    ctx.fillRect(rx - 1.5, ry - d - 1.5, rw + d + 3, rh + d + 3);
  }

  // Right extruded depth face (darker)
  if (d > 0) {
    ctx.fillStyle = shadeColor(color, -42);
    ctx.beginPath();
    ctx.moveTo(rx + rw, ry);
    ctx.lineTo(rx + rw + d, ry - d);
    ctx.lineTo(rx + rw + d, ry + rh - d);
    ctx.lineTo(rx + rw, ry + rh);
    ctx.closePath();
    ctx.fill();

    // Top extruded face (brighter)
    ctx.fillStyle = shadeColor(color, 28);
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + d, ry - d);
    ctx.lineTo(rx + rw + d, ry - d);
    ctx.lineTo(rx + rw, ry);
    ctx.closePath();
    ctx.fill();
  }

  // Front voxel face
  ctx.fillStyle = color;
  ctx.fillRect(rx, ry, rw, rh);

  // Subtle upper rim highlight
  ctx.fillStyle = shadeColor(color, 18);
  ctx.fillRect(rx, ry, rw, Math.max(1, Math.min(2, Math.floor(rh * 0.2))));
}

function drawChristmasTree(ctx: CanvasRenderingContext2D, cx: number, groundY: number, scale: number, time: number) {
  const s = scale;
  vxBox(ctx, cx - 8 * s, groundY - 22 * s, 16 * s, 22 * s, '#78350f', 4 * s);
  vxBox(ctx, cx - 34 * s, groundY - 48 * s, 68 * s, 28 * s, '#14532d', 5 * s);
  vxBox(ctx, cx - 26 * s, groundY - 76 * s, 52 * s, 30 * s, '#166534', 5 * s);
  vxBox(ctx, cx - 18 * s, groundY - 102 * s, 36 * s, 28 * s, '#15803d', 4 * s);
  vxBox(ctx, cx - 8 * s, groundY - 120 * s, 16 * s, 20 * s, '#16a34a', 3 * s);

  const starPulse = Math.sin(time * 5) > 0 ? '#fde047' : '#facc15';
  vxBox(ctx, cx - 6 * s, groundY - 132 * s, 12 * s, 12 * s, starPulse, 3 * s);

  const blink = Math.floor(time * 3) % 2 === 0;
  const ornaments = [
    [-16, -34, blink ? '#ef4444' : '#facc15'],
    [14, -38, blink ? '#38bdf8' : '#ef4444'],
    [-8, -62, blink ? '#facc15' : '#38bdf8'],
    [10, -66, blink ? '#ef4444' : '#a855f7'],
    [0, -88, blink ? '#38bdf8' : '#facc15'],
  ] as const;
  for (const [ox, oy, col] of ornaments) {
    px(ctx, cx + ox * s, groundY + oy * s, 6 * s, 6 * s, col);
  }

  // Wrapped 3D Christmas gifts
  vxBox(ctx, cx - 34 * s, groundY - 16 * s, 16 * s, 16 * s, '#dc2626', 4 * s);
  px(ctx, cx - 28 * s, groundY - 16 * s, 4 * s, 16 * s, '#facc15');
  px(ctx, cx - 34 * s, groundY - 10 * s, 16 * s, 4 * s, '#facc15');
  vxBox(ctx, cx + 18 * s, groundY - 14 * s, 14 * s, 14 * s, '#2563eb', 4 * s);
  px(ctx, cx + 23 * s, groundY - 14 * s, 4 * s, 14 * s, '#ffffff');
  px(ctx, cx + 18 * s, groundY - 9 * s, 14 * s, 4 * s, '#ffffff');
}

function drawSnowman(ctx: CanvasRenderingContext2D, cx: number, groundY: number) {
  vxBox(ctx, cx - 18, groundY - 28, 36, 28, '#e2e8f0', 5);
  vxBox(ctx, cx - 14, groundY - 50, 28, 24, '#f1f5f9', 5);
  vxBox(ctx, cx - 11, groundY - 70, 22, 20, '#ffffff', 4);
  px(ctx, cx - 12, groundY - 52, 24, 5, '#dc2626');
  px(ctx, cx + 5, groundY - 48, 5, 13, '#ef4444');
  vxBox(ctx, cx - 13, groundY - 74, 26, 4, '#0f172a', 3);
  vxBox(ctx, cx - 9, groundY - 88, 18, 14, '#1e293b', 3);
  px(ctx, cx - 5, groundY - 63, 3, 3, '#0f172a');
  px(ctx, cx + 3, groundY - 63, 3, 3, '#0f172a');
  px(ctx, cx - 1, groundY - 59, 8, 3, '#f97316');
}

function drawPalmTree(ctx: CanvasRenderingContext2D, cx: number, groundY: number, dir: 1 | -1, time: number) {
  const sway = Math.sin(time * 2 + cx * 0.01) * 4;
  for (let i = 0; i < 8; i++) {
    const ty = groundY - 18 - i * 17;
    const tx = cx + dir * i * 3 + sway * (i / 8);
    vxBox(ctx, tx - 6, ty, 12, 17, i % 2 === 0 ? '#92400e' : '#b45309', 3);
  }
  const topX = cx + dir * 22 + sway;
  const topY = groundY - 148;
  vxBox(ctx, topX - 7, topY + 6, 8, 8, '#78350f', 2);
  vxBox(ctx, topX + 2, topY + 8, 8, 8, '#78350f', 2);
  vxBox(ctx, topX - 44, topY - 4, 42, 11, '#16a34a', 3);
  vxBox(ctx, topX - 52, topY + 4, 24, 11, '#15803d', 3);
  vxBox(ctx, topX + 2, topY - 5, 44, 11, '#22c55e', 3);
  vxBox(ctx, topX + 26, topY + 4, 24, 11, '#16a34a', 3);
  vxBox(ctx, topX - 18, topY - 18, 36, 11, '#4ade80', 3);
}

function drawSeasonTree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  canopyA: string,
  canopyB: string,
  flowerColor?: string
) {
  vxBox(ctx, cx - 7, groundY - 44, 14, 44, '#78350f', 4);
  vxBox(ctx, cx - 30, groundY - 90, 60, 48, canopyA, 6);
  vxBox(ctx, cx - 22, groundY - 108, 44, 26, canopyB, 5);
  if (flowerColor) {
    px(ctx, cx - 14, groundY - 82, 6, 6, flowerColor);
    px(ctx, cx + 10, groundY - 70, 6, 6, flowerColor);
    px(ctx, cx - 2, groundY - 96, 6, 6, flowerColor);
  }
}

function drawCitySkyline(ctx: CanvasRenderingContext2D, seasonId: SeasonId, baseY: number, time: number) {
  const buildingColor =
    seasonId === 'winter'
      ? '#1e3a6e'
      : seasonId === 'summer'
        ? '#0284c7'
        : seasonId === 'autumn'
          ? '#c2410c'
          : '#38bdf8';
  const buildingShade =
    seasonId === 'winter'
      ? '#172554'
      : seasonId === 'summer'
        ? '#0369a1'
        : seasonId === 'autumn'
          ? '#9a3412'
          : '#0284c7';

  const buildings = [
    { w: 72, h: 170, spire: false },
    { w: 96, h: 245, spire: true },
    { w: 66, h: 145, spire: false },
    { w: 112, h: 290, spire: true },
    { w: 84, h: 195, spire: false },
    { w: 92, h: 255, spire: false },
    { w: 68, h: 155, spire: false },
    { w: 108, h: 270, spire: true },
    { w: 78, h: 210, spire: false },
    { w: 94, h: 225, spire: false },
  ];

  ctx.save();
  ctx.globalAlpha = seasonId === 'autumn' ? 0.36 : seasonId === 'winter' ? 0.78 : 0.42;
  let bx = -10;
  let idx = 0;
  while (bx < WORLD_WIDTH + 60) {
    const b = buildings[idx % buildings.length];
    const topY = baseY - b.h;
    const mainCol = idx % 2 === 0 ? buildingColor : buildingShade;
    px(ctx, bx, topY, b.w, b.h, mainCol);
    // 3D voxel skyline side extrusion
    px(ctx, bx + b.w, topY + 6, 8, b.h - 6, shadeColor(mainCol, -28));
    if (b.spire) {
      px(ctx, bx + b.w * 0.25, topY - 20, b.w * 0.5, 20, buildingColor);
      px(ctx, bx + b.w * 0.46, topY - 40, 8, 20, buildingColor);
    }

    if (seasonId === 'winter') {
      ctx.globalAlpha = 0.72;
      for (let wy = topY + 20; wy < baseY - 120; wy += 24) {
        for (let wx = bx + 14; wx < bx + b.w - 16; wx += 20) {
          if ((wx + wy + idx) % 5 === 0) {
            const glow = Math.sin(time * 2 + wx) > -0.4 ? '#fde047' : '#f59e0b';
            px(ctx, wx, wy, 7, 9, glow);
          }
        }
      }
      ctx.globalAlpha = 0.78;
    }

    bx += b.w - 4;
    idx += 1;
  }
  ctx.restore();
}

function drawStadiumLights(ctx: CanvasRenderingContext2D, seasonId: SeasonId, time: number) {
  const towers = [190, WORLD_WIDTH - 246];
  const isNight = seasonId === 'winter' || seasonId === 'autumn';
  for (const tx of towers) {
    // Voxel pylon
    vxBox(ctx, tx + 20, 125, 16, 480, '#334155', 6);
    vxBox(ctx, tx - 8, 92, 72, 42, '#1e293b', 6);
    // Warm outer halo behind light bank
    ctx.save();
    ctx.globalAlpha = isNight ? 0.32 : 0.16;
    ctx.fillStyle = seasonId === 'autumn' ? '#fed7aa' : '#fef9c3';
    ctx.beginPath();
    ctx.arc(tx + 28, 113, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const bulbX = tx - 2 + col * 16;
        const bulbY = 98 + row * 15;
        px(ctx, bulbX, bulbY, 11, 10, '#fef9c3');
      }
    }
    // Volumetric floodlight cone
    ctx.save();
    const glowGrad = ctx.createLinearGradient(tx + 28, 128, WORLD_WIDTH / 2, GROUND_Y);
    glowGrad.addColorStop(
      0,
      seasonId === 'winter'
        ? 'rgba(224, 242, 254, 0.25)'
        : seasonId === 'autumn'
          ? 'rgba(254, 215, 170, 0.22)'
          : 'rgba(254, 249, 195, 0.10)'
    );
    glowGrad.addColorStop(0.7, 'rgba(254, 249, 195, 0.04)');
    glowGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.moveTo(tx - 8, 134);
    ctx.lineTo(tx + 64, 134);
    ctx.lineTo(tx < WORLD_WIDTH / 2 ? 1360 : WORLD_WIDTH - 1360, GROUND_Y);
    ctx.lineTo(tx < WORLD_WIDTH / 2 ? 90 : WORLD_WIDTH - 90, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  void time;
}

interface LayerCache {
  key: string;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

let staticStageCache: LayerCache | null = null;
let staticPitchCache: LayerCache | null = null;

function getOrCreateCache(
  existing: LayerCache | null,
  w: number,
  h: number
): LayerCache | null {
  if (typeof document === 'undefined') return null;
  if (existing && existing.canvas.width === w && existing.canvas.height === h) {
    return existing;
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  return { key: '', canvas, ctx };
}

function drawElectronicScoreboardHousing(
  ctx: CanvasRenderingContext2D,
  s1: string,
  s2: string,
  c1: string,
  c2: string
) {
  const cx = WORLD_WIDTH / 2;
  const boardW = 360;
  const boardH = 92;
  const bx = cx - boardW / 2;
  const by = 435;

  // Voxel support columns
  vxBox(ctx, bx + 42, by + boardH, 16, 145, '#334155', 5);
  vxBox(ctx, bx + boardW - 58, by + boardH, 16, 145, '#334155', 5);

  // Main voxel scoreboard housing
  vxBox(ctx, bx, by, boardW, boardH, '#0f172a', 8, '#020617');
  px(ctx, bx + 8, by + 8, boardW - 16, boardH - 16, '#020617');
  px(ctx, bx + 12, by + 12, 86, 44, c1);
  px(ctx, bx + boardW - 98, by + 12, 86, 44, c2);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 22px "Chakra Petch", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(s1, bx + 55, by + 35);
  ctx.fillText(s2, bx + boardW - 55, by + 35);
  ctx.restore();
}

function drawElectronicScoreboardDynamic(ctx: CanvasRenderingContext2D, world: WorldState) {
  const cx = WORLD_WIDTH / 2;
  const by = 435;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 34px "Silkscreen", monospace';
  ctx.fillStyle = '#fde047';
  ctx.fillText(`${world.score1} - ${world.score2}`, cx, by + 35);

  ctx.font = '800 13px "Chakra Petch", system-ui, sans-serif';
  ctx.fillStyle = world.activeModifier !== 'normal' ? '#fb923c' : '#38bdf8';
  const ticker =
    world.activeModifier !== 'normal'
      ? world.activeModifierLabel
      : 'SOCCER RANDOM ULTIMATE · EN VIVO';
  ctx.fillText(ticker, cx, by + 72);
  ctx.restore();
}

function drawStadiumCrowdAndFlags(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  standBaseY: number
) {
  const t1 = world.config.selectionCategory !== 'players' ? getTeamById(world.config.p1TeamId) : null;
  const t2 = world.config.selectionCategory !== 'players' ? getTeamById(world.config.p2TeamId) : null;
  const c1A = t1 ? t1.strikerKit.jerseyPrimary : '#38bdf8';
  const c1B = t1 ? t1.strikerKit.jerseySecondary : '#ffffff';
  const c2A = t2 ? t2.strikerKit.jerseyPrimary : '#f43f5e';
  const c2B = t2 ? t2.strikerKit.jerseySecondary : '#ffffff';

  const crowdTopY = standBaseY - 94;
  const excitement = world.crowdExcitement;
  const cheerSpeed = 4.2 + excitement * 11;
  const cheerAmp = 2 + excitement * 10;

  // Animated voxel spectators in left (Team 1) & right (Team 2) sections
  for (let row = 0; row < 2; row++) {
    const rowY = crowdTopY + 34 + row * 32;
    for (let sx = 72; sx < WORLD_WIDTH - 72; sx += 44) {
      if (sx > WORLD_WIDTH / 2 - 205 && sx < WORLD_WIDTH / 2 + 195 && row === 0) continue;
      const isLeftSide = sx < WORLD_WIDTH / 2;
      const idx = Math.floor(sx / 44) + row * 17;
      const bounce = Math.abs(Math.sin(world.time * cheerSpeed + idx * 0.7)) * cheerAmp;
      const shirt = isLeftSide ? (idx % 2 === 0 ? c1A : c1B) : idx % 2 === 0 ? c2A : c2B;
      const skins = ['#f4c7a1', '#e0ac69', '#8d5524', '#fcd5b5'];
      const skin = skins[idx % skins.length];

      const yPos = rowY - bounce;
      px(ctx, sx - 8, yPos - 14, 16, 15, '#0f172a');
      px(ctx, sx - 6, yPos - 12, 12, 12, shirt);
      px(ctx, sx - 6, yPos - 26, 12, 12, '#0f172a');
      px(ctx, sx - 4, yPos - 24, 8, 9, skin);
      if (excitement > 0.32 || idx % 4 === 0) {
        px(ctx, sx - 11, yPos - 20, 4, 8, shirt);
        px(ctx, sx + 7, yPos - 20, 4, 8, shirt);
      }
    }
  }

  // Waving club flags along stadium rim
  const windWaveSpeed = world.windForce !== 0 ? 11 : 4.5;
  const flagPositions = [
    { x: 165, p: c1A, s: c1B },
    { x: 525, p: c1A, s: c1B },
    { x: WORLD_WIDTH - 525, p: c2A, s: c2B },
    { x: WORLD_WIDTH - 165, p: c2A, s: c2B },
  ];
  for (const fp of flagPositions) {
    const wave = Math.sin(world.time * windWaveSpeed + fp.x * 0.02) * 5;
    const dir = world.windForce < 0 ? -1 : 1;
    px(ctx, fp.x + (dir > 0 ? 6 : -34), crowdTopY - 44 + wave * 0.4, 28, 18, '#0f172a');
    px(ctx, fp.x + (dir > 0 ? 8 : -32), crowdTopY - 42 + wave * 0.4, 24, 7, fp.p);
    px(ctx, fp.x + (dir > 0 ? 8 : -32), crowdTopY - 35 + wave * 0.4, 24, 7, fp.s);
  }
}

function drawWoodenFenceStatic(
  ctx: CanvasRenderingContext2D,
  seasonId: SeasonId,
  fenceTopY: number,
  fenceBottomY: number
) {
  const height = fenceBottomY - fenceTopY;
  const plankA =
    seasonId === 'winter'
      ? '#64748b'
      : seasonId === 'autumn'
        ? '#7c2d12'
        : seasonId === 'summer'
          ? '#92400e'
          : '#854d27';
  const plankB =
    seasonId === 'winter'
      ? '#475569'
      : seasonId === 'autumn'
        ? '#6b2510'
        : seasonId === 'summer'
          ? '#78350f'
          : '#713f1d';
  const railColor =
    seasonId === 'winter'
      ? '#334155'
      : seasonId === 'autumn'
        ? '#451a03'
        : '#5c2d12';

  px(ctx, 0, fenceTopY + 34, WORLD_WIDTH, 14, '#1e1b18');
  px(ctx, 0, fenceTopY + 37, WORLD_WIDTH, 8, railColor);

  const plankW = 36;
  for (let x = 0; x < WORLD_WIDTH; x += plankW) {
    const idx = Math.floor(x / plankW);
    const col = idx % 2 === 0 ? plankA : plankB;
    px(ctx, x, fenceTopY + 12, plankW, height - 12, '#1e1b18');
    px(ctx, x + 2, fenceTopY + 14, plankW - 4, height - 14, col);
    px(ctx, x + 5, fenceTopY + 6, plankW - 10, 8, '#1e1b18');
    px(ctx, x + 7, fenceTopY + 8, plankW - 14, 8, col);
    px(ctx, x + 11, fenceTopY, plankW - 22, 8, '#1e1b18');
    px(ctx, x + 13, fenceTopY + 2, plankW - 26, 8, col);

    if (seasonId === 'winter') {
      px(ctx, x + 5, fenceTopY, plankW - 10, 9, '#f8fafc');
      px(ctx, x + 2, fenceTopY + 9, plankW - 4, 7, '#e2e8f0');
    }
  }

  if (seasonId === 'winter') {
    px(ctx, 0, fenceTopY + 46, WORLD_WIDTH, 7, '#14532d');
  }
}

function drawScallopedBushes(ctx: CanvasRenderingContext2D, seasonId: SeasonId, baseY: number) {
  const darkCol =
    seasonId === 'winter'
      ? '#14532d'
      : seasonId === 'autumn'
        ? '#9a3412'
        : seasonId === 'summer'
          ? '#15803d'
          : '#166534';
  const midCol =
    seasonId === 'winter'
      ? '#166534'
      : seasonId === 'autumn'
        ? '#ea580c'
        : '#22c55e';
  const lightCol =
    seasonId === 'winter'
      ? '#f8fafc'
      : seasonId === 'autumn'
        ? '#facc15'
        : seasonId === 'summer'
          ? '#4ade80'
          : '#86efac';

  px(ctx, 0, baseY - 22, WORLD_WIDTH, 24, '#0f172a');
  px(ctx, 0, baseY - 19, WORLD_WIDTH, 20, darkCol);

  for (let x = 0; x < WORLD_WIDTH; x += 58) {
    const idx = Math.floor(x / 58);
    const h = 28 + (idx % 3) * 12;
    px(ctx, x - 3, baseY - h - 3, 64, h + 3, '#0f172a');
    px(ctx, x + 7, baseY - h - 12, 44, 14, '#0f172a');
    px(ctx, x, baseY - h, 58, h, darkCol);
    px(ctx, x + 9, baseY - h - 9, 40, 18, midCol);
    px(ctx, x + 15, baseY - h - 5, 28, 8, lightCol);

    if (seasonId === 'spring' && idx % 2 === 0) {
      px(ctx, x + 18, baseY - h + 5, 7, 7, idx % 4 === 0 ? '#f472b6' : '#facc15');
      px(ctx, x + 38, baseY - h + 11, 6, 6, '#ffffff');
    } else if (seasonId === 'winter') {
      px(ctx, x + 9, baseY - h - 9, 40, 7, '#ffffff');
    }
  }
}

function drawPerimeterAdBoards(ctx: CanvasRenderingContext2D, world: WorldState, turfTopY: number) {
  const seasonId = world.config.season;
  const t1 = world.config.selectionCategory !== 'players' ? getTeamById(world.config.p1TeamId) : null;
  const t2 = world.config.selectionCategory !== 'players' ? getTeamById(world.config.p2TeamId) : null;
  const s1 = t1 ? t1.shortName : 'AZUL';
  const s2 = t2 ? t2.shortName : 'ROJO';
  const c1 = t1 ? t1.badgePrimary : '#0284c7';
  const c2 = t2 ? t2.badgePrimary : '#e11d48';

  const seasonTag =
    seasonId === 'winter'
      ? 'COPA NAVIDAD · NIEVE EXTREMA'
      : seasonId === 'summer'
        ? 'TORNEO TROPICAL · VERANO'
        : seasonId === 'spring'
          ? 'COPA PRIMAVERA · ARENA'
          : 'COPA OTOÑO · LIGA DORADA';
  const seasonAccent =
    seasonId === 'winter'
      ? '#38bdf8'
      : seasonId === 'summer'
        ? '#facc15'
        : seasonId === 'spring'
          ? '#4ade80'
          : '#fb923c';

  const startX = 252;
  const endX = WORLD_WIDTH - 252;
  const totalW = endX - startX;
  const boardH = 24;
  const boardY = turfTopY - boardH - 2;
  const panelCount = 5;
  const panelW = totalW / panelCount;

  const panels = [
    { bg: c1, fg: '#ffffff', label: `${s1} ULTRAS` },
    { bg: '#0f172a', fg: seasonAccent, label: seasonTag },
    { bg: '#1e293b', fg: '#fef08a', label: 'SOCCER RANDOM ULTIMATE' },
    { bg: '#0f172a', fg: seasonAccent, label: seasonTag },
    { bg: c2, fg: '#ffffff', label: `${s2} FANS` },
  ];

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 10px "Chakra Petch", system-ui, sans-serif';

  for (let i = 0; i < panels.length; i++) {
    const pxPos = startX + i * panelW;
    const p = panels[i];
    vxBox(ctx, pxPos + 2, boardY, panelW - 4, boardH, p.bg, 3, '#020617');
    px(ctx, pxPos + 4, boardY + 2, panelW - 8, 2, 'rgba(255,255,255,0.22)');
    ctx.fillStyle = p.fg;
    ctx.fillText(p.label, pxPos + panelW / 2, boardY + boardH / 2 + 1);
  }
  ctx.restore();
}

function paintStaticStageLayer(ctx: CanvasRenderingContext2D, world: WorldState) {
  const seasonId = world.config.season;
  const season = SEASONS[seasonId];
  const turfTopY = GROUND_Y - 66;
  const fenceBottomY = turfTopY - 4;
  const fenceTopY = fenceBottomY - 134;

  const grad = ctx.createLinearGradient(0, 0, 0, turfTopY);
  grad.addColorStop(0, season.skyTop);
  grad.addColorStop(1, season.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_WIDTH, turfTopY);

  if (seasonId === 'winter') {
    px(ctx, 1610, 62, 58, 58, '#fef08a');
    px(ctx, 1626, 72, 48, 48, season.skyTop);
  } else if (seasonId === 'summer') {
    px(ctx, 1590, 62, 84, 84, '#fde047');
    px(ctx, 1604, 76, 56, 56, '#facc15');
  } else if (seasonId === 'autumn') {
    px(ctx, 1560, 74, 86, 86, '#fde047');
  }

  if (world.activeModifier === 'lunar_gravity') {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.fillRect(0, 0, WORLD_WIDTH, turfTopY);
    ctx.restore();
  }

  drawCitySkyline(ctx, seasonId, fenceTopY + 14, 0);
  drawStadiumLights(ctx, seasonId, 0);

  // Two-tier 3D voxel concrete stands + flag poles
  const crowdTopY = fenceTopY + 18 - 94;
  vxBox(ctx, 40, crowdTopY + 18, WORLD_WIDTH - 80, 38, '#334155', 6);
  vxBox(ctx, 20, crowdTopY + 52, WORLD_WIDTH - 40, 42, '#475569', 6);
  for (const fx of [165, 525, WORLD_WIDTH - 525, WORLD_WIDTH - 165]) {
    vxBox(ctx, fx, crowdTopY - 46, 6, 76, '#cbd5e1', 2);
  }

  const t1 = world.config.selectionCategory !== 'players' ? getTeamById(world.config.p1TeamId) : null;
  const t2 = world.config.selectionCategory !== 'players' ? getTeamById(world.config.p2TeamId) : null;
  const s1 = t1 ? t1.shortName : 'J1';
  const s2 = t2 ? t2.shortName : world.config.mode === '1P' ? 'IA' : 'J2';
  const c1 = t1 ? t1.badgePrimary : '#38bdf8';
  const c2 = t2 ? t2.badgePrimary : '#fb7185';
  drawElectronicScoreboardHousing(ctx, s1, s2, c1, c2);

  if (seasonId === 'winter') {
    px(ctx, 0, 52, WORLD_WIDTH, 4, '#1e293b');
  } else if (seasonId === 'spring') {
    for (let tx = 340; tx < WORLD_WIDTH - 260; tx += 540) {
      drawSeasonTree(
        ctx,
        tx,
        fenceTopY + 28,
        '#16a34a',
        '#4ade80',
        tx % 1080 === 340 ? '#f472b6' : '#facc15'
      );
    }
  } else if (seasonId === 'autumn') {
    for (let tx = 340; tx < WORLD_WIDTH - 260; tx += 540) {
      drawSeasonTree(
        ctx,
        tx,
        fenceTopY + 28,
        tx % 1080 === 340 ? '#ea580c' : '#dc2626',
        '#f97316',
        '#facc15'
      );
    }
  }

  drawWoodenFenceStatic(ctx, seasonId, fenceTopY, fenceBottomY);
  drawScallopedBushes(ctx, seasonId, turfTopY);
  drawPerimeterAdBoards(ctx, world, turfTopY);
}

function drawBackground(ctx: CanvasRenderingContext2D, world: WorldState) {
  const seasonId = world.config.season;
  const time = world.time;
  const turfTopY = GROUND_Y - 66; // 849
  const fenceBottomY = turfTopY - 4; // 845
  const fenceTopY = fenceBottomY - 134; // 711

  const stageKey = `${seasonId}|${world.activeModifier === 'lunar_gravity' ? 'L' : 'S'}|${world.config.selectionCategory}|${world.config.p1TeamId}|${world.config.p2TeamId}|${world.config.mode}`;
  staticStageCache = getOrCreateCache(staticStageCache, WORLD_WIDTH, turfTopY);
  if (staticStageCache) {
    if (staticStageCache.key !== stageKey) {
      staticStageCache.key = stageKey;
      staticStageCache.ctx.clearRect(0, 0, WORLD_WIDTH, turfTopY);
      paintStaticStageLayer(staticStageCache.ctx, world);
    }
    ctx.drawImage(staticStageCache.canvas, 0, 0);
  } else {
    paintStaticStageLayer(ctx, world);
  }

  // Lightweight dynamic background overlays only
  if (seasonId === 'winter') {
    for (let i = 0; i < 42; i++) {
      const sx = (i * 211) % WORLD_WIDTH;
      const sy = 28 + ((i * 97) % 240);
      const twinkle = Math.sin(time * 3 + i) > 0.2 ? '#ffffff' : '#94a3b8';
      px(ctx, sx, sy, 4, 4, twinkle);
    }
  } else if (seasonId === 'summer') {
    for (let c = 0; c < 5; c++) {
      const cx = ((c * 430 + time * 15) % (WORLD_WIDTH + 180)) - 90;
      const cy = 70 + (c % 2) * 50;
      vxBox(ctx, cx, cy, 108, 22, '#ffffff', 4, '');
      vxBox(ctx, cx + 18, cy - 16, 62, 18, '#ffffff', 4, '');
    }
  } else if (seasonId === 'spring') {
    for (let c = 0; c < 6; c++) {
      const cx = ((c * 370 + time * 12) % (WORLD_WIDTH + 180)) - 90;
      const cy = 68 + (c % 2) * 46;
      vxBox(ctx, cx, cy, 100, 20, '#ffffff', 4, '');
      vxBox(ctx, cx + 16, cy - 14, 58, 16, '#ffffff', 4, '');
    }
  }

  if (world.activeModifier === 'lunar_gravity') {
    for (let i = 0; i < 44; i++) {
      const sx = (i * 193 + 47) % WORLD_WIDTH;
      const sy = 22 + ((i * 89) % 340);
      const pulse = Math.sin(time * 5 + i) > 0 ? '#e0f2fe' : '#a855f7';
      px(ctx, sx, sy, i % 4 === 0 ? 6 : 4, i % 4 === 0 ? 6 : 4, pulse);
    }
  }

  drawStadiumCrowdAndFlags(ctx, world, fenceTopY + 18);
  drawElectronicScoreboardDynamic(ctx, world);

  if (seasonId === 'winter') {
    const lightColors = ['#ef4444', '#22c55e', '#facc15', '#38bdf8'];
    for (let lx = 36; lx < WORLD_WIDTH; lx += 52) {
      const sag = Math.sin((lx / 390) * Math.PI) * 18;
      const col = lightColors[(Math.floor(lx / 52) + Math.floor(time * 2.5)) % lightColors.length];
      px(ctx, lx, 54 + Math.abs(sag), 9, 12, col);
    }
    for (let tx = 260; tx < WORLD_WIDTH - 200; tx += 440) {
      drawChristmasTree(ctx, tx, fenceTopY + 26, 1.24, time + tx * 0.002);
      drawSnowman(ctx, tx + 118, fenceTopY + 34);
    }
    const bulbCols = ['#ef4444', '#facc15', '#38bdf8', '#22c55e'];
    const t = time * 4;
    for (let lx = 18; lx < WORLD_WIDTH; lx += 36) {
      const col = bulbCols[(Math.floor(lx / 36) + Math.floor(t)) % bulbCols.length];
      px(ctx, lx, fenceTopY + 51 + (lx % 72 === 18 ? 3 : 0), 7, 8, col);
    }
  } else if (seasonId === 'summer') {
    for (let pxPos = 340; pxPos < WORLD_WIDTH - 260; pxPos += 540) {
      drawPalmTree(ctx, pxPos, fenceTopY + 30, pxPos % 1080 === 340 ? 1 : -1, time + pxPos * 0.002);
    }
  }
}

function paintStaticPitchLayer(
  ctx: CanvasRenderingContext2D,
  seasonId: SeasonId,
  isIceFloor: boolean,
  turfHeight: number
) {
  const season = SEASONS[seasonId];

  const stripeCount = 18;
  const stripeW = WORLD_WIDTH / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    px(
      ctx,
      i * stripeW,
      0,
      stripeW + 1,
      turfHeight,
      i % 2 === 0 ? season.turfLight : season.turfDark
    );
  }

  ctx.save();
  const pitchGlow = ctx.createRadialGradient(
    WORLD_WIDTH / 2,
    turfHeight * 0.42,
    80,
    WORLD_WIDTH / 2,
    turfHeight * 0.48,
    WORLD_WIDTH * 0.56
  );
  pitchGlow.addColorStop(0, seasonId === 'winter' ? 'rgba(255,255,255,0.16)' : 'rgba(254, 249, 195, 0.14)');
  pitchGlow.addColorStop(1, 'rgba(15, 23, 42, 0.12)');
  ctx.fillStyle = pitchGlow;
  ctx.fillRect(0, 0, WORLD_WIDTH, turfHeight);

  ctx.fillStyle = seasonId === 'winter' ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.08)';
  for (let i = 0; i < 48; i++) {
    const tx = 70 + ((i * 197) % (WORLD_WIDTH - 140));
    const ty = 18 + ((i * 43) % (turfHeight - 40));
    ctx.fillRect(tx, ty, 6, 3);
    ctx.fillRect(tx + 9, ty + 4, 4, 3);
  }
  ctx.restore();

  px(ctx, 0, 0, WORLD_WIDTH, 16, seasonId === 'winter' ? '#f8fafc' : 'rgba(255,255,255,0.14)');
  px(ctx, 0, turfHeight - 16, WORLD_WIDTH, 16, shadeColor(season.turfDark, -25));

  if (isIceFloor) {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.56)';
    ctx.fillRect(0, 0, WORLD_WIDTH, turfHeight);
  }

  const topY = 16;
  const botY = turfHeight - 28;
  const topLeftX = 256;
  const topRightX = WORLD_WIDTH - 256;
  const botLeftX = 128;
  const botRightX = WORLD_WIDTH - 128;

  const drawPerspectiveLine = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  ctx.save();
  ctx.lineWidth = 7;
  ctx.lineCap = 'square';
  ctx.strokeStyle = seasonId === 'winter' ? '#334155' : season.lineColor;

  drawPerspectiveLine(topLeftX, topY, topRightX, topY);
  drawPerspectiveLine(botLeftX, botY, botRightX, botY);
  drawPerspectiveLine(topLeftX, topY, botLeftX, botY);
  drawPerspectiveLine(topRightX, topY, botRightX, botY);

  drawPerspectiveLine(WORLD_WIDTH / 2, topY, WORLD_WIDTH / 2, botY);
  ctx.beginPath();
  ctx.ellipse(WORLD_WIDTH / 2, (topY + botY) / 2, 136, 38, 0, 0, Math.PI * 2);
  ctx.stroke();

  drawPerspectiveLine(topLeftX, topY + 22, topLeftX + 300, topY + 22);
  drawPerspectiveLine(topLeftX + 300, topY + 22, botLeftX + 360, botY - 22);
  drawPerspectiveLine(botLeftX + 360, botY - 22, botLeftX + 14, botY - 22);

  drawPerspectiveLine(topLeftX - 14, topY + 48, topLeftX + 125, topY + 48);
  drawPerspectiveLine(topLeftX + 125, topY + 48, botLeftX + 162, botY - 48);
  drawPerspectiveLine(botLeftX + 162, botY - 48, botLeftX + 32, botY - 48);

  drawPerspectiveLine(topRightX, topY + 22, topRightX - 300, topY + 22);
  drawPerspectiveLine(topRightX - 300, topY + 22, botRightX - 360, botY - 22);
  drawPerspectiveLine(botRightX - 360, botY - 22, botRightX - 14, botY - 22);

  drawPerspectiveLine(topRightX + 14, topY + 48, topRightX - 125, topY + 48);
  drawPerspectiveLine(topRightX - 125, topY + 48, botRightX - 162, botY - 48);
  drawPerspectiveLine(botRightX - 162, botY - 48, botRightX - 32, botY - 48);
  ctx.restore();

  if (seasonId === 'spring') {
    const cols = ['#f472b6', '#facc15', '#ffffff'];
    for (let x = 140; x < WORLD_WIDTH - 100; x += 150) {
      px(ctx, x, turfHeight - 14, 7, 7, cols[(x / 150) % cols.length]);
    }
  } else if (seasonId === 'autumn') {
    const cols = ['#ea580c', '#f59e0b', '#b91c1c'];
    for (let x = 120; x < WORLD_WIDTH - 100; x += 140) {
      px(ctx, x, turfHeight - 14, 10, 5, cols[(x / 140) % cols.length]);
    }
  }
}

function drawPitch(ctx: CanvasRenderingContext2D, seasonId: SeasonId, isIceFloor = false, time = 0) {
  const turfTopY = GROUND_Y - 66;
  const turfHeight = WORLD_HEIGHT - turfTopY;
  const pitchKey = `${seasonId}|${isIceFloor ? 'ice' : 'turf'}`;

  staticPitchCache = getOrCreateCache(staticPitchCache, WORLD_WIDTH, turfHeight);
  if (staticPitchCache) {
    if (staticPitchCache.key !== pitchKey) {
      staticPitchCache.key = pitchKey;
      staticPitchCache.ctx.clearRect(0, 0, WORLD_WIDTH, turfHeight);
      paintStaticPitchLayer(staticPitchCache.ctx, seasonId, isIceFloor, turfHeight);
    }
    ctx.drawImage(staticPitchCache.canvas, 0, turfTopY);
  } else {
    ctx.save();
    ctx.translate(0, turfTopY);
    paintStaticPitchLayer(ctx, seasonId, isIceFloor, turfHeight);
    ctx.restore();
  }

  if (isIceFloor) {
    ctx.save();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
    for (let i = 0; i < 10; i++) {
      const gx = ((i * 197 + Math.floor(time * 40)) % (WORLD_WIDTH - 120)) + 40;
      const gy = turfTopY + 14 + ((i * 53) % (turfHeight - 28));
      ctx.fillRect(gx, gy, 58, 5);
      ctx.fillRect(gx + 16, gy - 5, 24, 4);
    }
    ctx.restore();
  }
}

function drawWindStreaks(ctx: CanvasRenderingContext2D, world: WorldState) {
  if (world.windForce === 0) return;
  const dir = Math.sign(world.windForce);
  ctx.save();
  ctx.fillStyle = 'rgba(224, 242, 254, 0.5)';
  for (let i = 0; i < 16; i++) {
    const rawX = ((i * 190 + world.time * dir * 720) % (WORLD_WIDTH + 200)) + WORLD_WIDTH + 200;
    const x = (rawX % (WORLD_WIDTH + 200)) - 100;
    const y = 170 + ((i * 67) % 620);
    ctx.fillRect(x, y, 76, 4);
    ctx.fillRect(x + (dir > 0 ? 52 : 0), y - 3, 24, 3);
  }
  ctx.restore();
}

function drawGoals(ctx: CanvasRenderingContext2D, world: WorldState) {
  const goalHeight = world.currentGoalHeight;
  const goalTopY = GROUND_Y - goalHeight;

  const drawSingleGoal = (side: 'left' | 'right', ripple: number, impactY: number) => {
    const dir = side === 'left' ? -1 : 1;
    const lineX = side === 'left' ? LEFT_GOAL_LINE_X : RIGHT_GOAL_LINE_X;
    const backX = side === 'left' ? LEFT_GOAL_BACK_X : RIGHT_GOAL_BACK_X;
    const topBackX = lineX + dir * 56;
    const topBackY = goalTopY - 14;
    const bottomBackX = backX;
    const bottomBackY = GROUND_Y + 8;
    const clampedImpactY = Math.max(goalTopY + 20, Math.min(GROUND_Y - 20, impactY));
    const netSpread = Math.max(90, goalHeight * 0.42);
    const bulgeAtY = (yVal: number) => {
      if (ripple <= 0.01) return 0;
      const normDist = (yVal - clampedImpactY) / netSpread;
      const bell = Math.exp(-(normDist * normDist));
      const wobble = 1 + Math.sin(world.time * 46) * 0.24;
      return dir * ripple * 34 * bell * wobble;
    };

    ctx.save();
    // Soft ground shadow under goal box
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse((lineX + bottomBackX) / 2, GROUND_Y + 8, Math.abs(lineX - bottomBackX) * 0.56, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner goal pocket depth fill
    ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    ctx.beginPath();
    ctx.moveTo(lineX, goalTopY);
    ctx.lineTo(topBackX, topBackY);
    ctx.quadraticCurveTo(
      (topBackX + bottomBackX) / 2 + bulgeAtY(clampedImpactY),
      clampedImpactY,
      bottomBackX,
      bottomBackY
    );
    ctx.lineTo(lineX, GROUND_Y + 8);
    ctx.closePath();
    ctx.fill();

    // Deformable horizontal mesh cords
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.lineWidth = 2.6;
    const rows = Math.max(9, Math.round(goalHeight / 22));
    for (let r = 1; r < rows; r++) {
      const t = r / rows;
      const yFront = goalTopY + t * (GROUND_Y + 8 - goalTopY);
      const yBack = topBackY + t * (bottomBackY - topBackY);
      const rowBulge = bulgeAtY(yBack);
      const xBack = topBackX + t * (bottomBackX - topBackX) + rowBulge;
      ctx.beginPath();
      ctx.moveTo(lineX, yFront);
      ctx.quadraticCurveTo((lineX + xBack) / 2 + rowBulge * 0.35, (yFront + yBack) / 2, xBack, yBack);
      ctx.stroke();
    }

    // Deformable vertical net cords
    const cols = 6;
    for (let c = 1; c < cols; c++) {
      const t = c / cols;
      const topX = lineX + t * (topBackX - lineX);
      const topY = goalTopY + t * (topBackY - goalTopY);
      const botX = lineX + t * (bottomBackX - lineX);
      const midBulge = bulgeAtY(clampedImpactY) * t;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(
        (topX + botX) / 2 + midBulge,
        clampedImpactY,
        botX,
        bottomBackY
      );
      ctx.stroke();
    }

    const drawFrameBar = (x1: number, y1: number, x2: number, y2: number, width: number) => {
      ctx.lineCap = 'square';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = width + 7;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // 3D voxel shaded side
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = width + 2;
      ctx.beginPath();
      ctx.moveTo(x1 + 3, y1 - 3);
      ctx.lineTo(x2 + 3, y2 - 3);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    drawFrameBar(topBackX, topBackY, bottomBackX, bottomBackY, 9);
    drawFrameBar(lineX, GROUND_Y + 8, bottomBackX, bottomBackY, 7);
    drawFrameBar(lineX, goalTopY, topBackX, topBackY, 12);
    drawFrameBar(lineX, goalTopY, lineX, GROUND_Y + 8, 15);

    if (world.config.season === 'winter') {
      const minTopX = Math.min(lineX, topBackX);
      const spanW = Math.abs(topBackX - lineX);
      vxBox(ctx, minTopX, Math.min(goalTopY, topBackY) - 8, spanW, 8, '#f8fafc', 3);
    }

    // 3D Voxel crossbar corner cap
    vxBox(
      ctx,
      lineX - POST_RADIUS * 0.72,
      goalTopY - POST_RADIUS * 0.72,
      POST_RADIUS * 1.44,
      POST_RADIUS * 1.44,
      '#ffffff',
      5
    );
    ctx.restore();
  };

  drawSingleGoal('left', world.netRippleLeft, world.netImpactYLeft);
  drawSingleGoal('right', world.netRippleRight, world.netImpactYRight);
}

function drawWeather(ctx: CanvasRenderingContext2D, world: WorldState) {
  const season = world.config.season;
  for (const w of world.weather) {
    if (season === 'spring') {
      const wing = Math.sin(w.phase * 4) > 0 ? w.size : w.size * 0.4;
      px(ctx, w.x - wing, w.y - 3, wing, 6, w.color);
      px(ctx, w.x + 2, w.y - 3, wing, 6, w.color);
      px(ctx, w.x - 1, w.y - 3, 2, 7, '#0f172a');
    } else if (season === 'autumn') {
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.rotate(w.rot);
      px(ctx, -w.size / 2, -w.size / 3, w.size, (w.size * 2) / 3, w.color);
      ctx.restore();
    } else {
      ctx.globalAlpha = season === 'summer' ? 0.55 : 0.88;
      px(ctx, w.x, w.y, w.size, w.size, w.color);
      ctx.globalAlpha = 1;
    }
  }
}

function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  baseRadiusX: number,
  baseRadiusY: number
) {
  const height = Math.max(0, GROUND_Y - y);
  const scale = Math.max(0.28, 1 - height / 520);
  const outerAlpha = Math.max(0.1, 0.32 - height / 980);
  const innerAlpha = Math.max(0.16, 0.48 - height / 820);

  ctx.save();
  ctx.fillStyle = `rgba(15, 23, 42, ${outerAlpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y + 7, baseRadiusX * scale * 1.18, baseRadiusY * scale * 1.16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `rgba(2, 6, 23, ${innerAlpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y + 7, baseRadiusX * scale * 0.78, baseRadiusY * scale * 0.74, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawCharacterPixelModel(
  ctx: CanvasRenderingContext2D,
  palette: CharacterPalette,
  facing: 1 | -1,
  kickProgress: number,
  walkPhase: number,
  role: 'striker' | 'keeper',
  ballXOffset: number,
  ballYOffset: number,
  isPowerActive: boolean,
  time: number,
  isAirborne = false,
  isKnockedDown = false,
  isChristmas = false,
  isBigHeads = false,
  jerseyNumber = 10,
  badgeColor = '#facc15',
  isCelebrating = false,
  isConceding = false
) {
  if (isPowerActive) {
    const pulse = 0.75 + Math.sin(time * 16) * 0.25;
    ctx.save();
    ctx.globalAlpha = 0.42 * pulse;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -44, 52, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.88;
    for (let i = 0; i < 6; i++) {
      const ang = time * 6 + (i * Math.PI) / 3;
      const fx = Math.cos(ang) * 36;
      const fy = -44 + Math.sin(ang) * 45;
      px(ctx, fx - 4, fy - 4, 8, 8, i % 2 === 0 ? '#f97316' : '#fef08a');
    }
    ctx.restore();
  }

  ctx.save();
  ctx.scale(facing, 1);

  const stride = kickProgress > 0 ? -3 : isAirborne ? 1.8 : Math.sin(walkPhase) * 4.2;
  const kneeLift = isAirborne ? -1.5 : Math.max(0, Math.cos(walkPhase)) * 1.8;

  // Back Leg (3D Voxel shorts, shin guard band, socks, studded boots)
  const blX = -12 - stride * 0.5;
  vxBox(ctx, blX, -26, 11, 12, palette.shorts, 3);
  px(ctx, blX, -16, 11, 2, palette.jerseySecondary);
  vxBox(ctx, blX + 1, -14, 9, 5, palette.skin, 2);
  vxBox(ctx, blX + 1, -10, 9, 6, palette.socks, 3);
  px(ctx, blX + 1, -8, 9, 2, '#ffffff');
  vxBox(ctx, blX, -5, 15, 5, palette.boots, 3);
  px(ctx, blX + 2, -1, 3, 2, '#e2e8f0');
  px(ctx, blX + 10, -1, 3, 2, '#e2e8f0');

  // Front / High-Kicking Leg (3D Voxel articulated swing)
  ctx.save();
  ctx.translate(4, -24 - kneeLift * 0.35);
  if (kickProgress > 0) {
    ctx.rotate(-kickProgress * 1.56);
  } else {
    ctx.translate(stride * 0.5, 0);
  }
  vxBox(ctx, -5, 0, 12, 11, palette.shorts, 3);
  px(ctx, -5, 9, 12, 2, palette.jerseySecondary);
  vxBox(ctx, -4, 11, 9, 4, palette.skin, 2);
  vxBox(ctx, -4, 14, 9, 6, palette.socks, 3);
  px(ctx, -4, 16, 9, 2, '#ffffff');
  vxBox(ctx, -5, 19, 17, 5, palette.boots, 3);
  px(ctx, -3, 23, 3, 2, '#e2e8f0');
  px(ctx, 7, 23, 3, 2, '#e2e8f0');
  if (kickProgress > 0.65) {
    px(ctx, 13, 18, 6, 6, isPowerActive ? '#fde047' : '#ffffff');
  }
  ctx.restore();

  // Back Arm (3D Voxel sleeve, forearm, keeper padded glove / hand)
  const backArmRot = isKnockedDown
    ? -1.4 + Math.sin(time * 18) * 0.4
    : isCelebrating
      ? -2.2 + Math.sin(time * 14) * 0.35
      : kickProgress > 0
        ? 1.55
        : isAirborne
          ? 1.25 - Math.sin(time * 10) * 0.25
          : -Math.sin(walkPhase) * 0.45;
  ctx.save();
  ctx.translate(-13, -44);
  ctx.rotate(backArmRot);
  vxBox(ctx, -5, 0, 8, 9, palette.jerseyPrimary, 3);
  px(ctx, -5, 8, 8, 2, palette.jerseySecondary);
  vxBox(ctx, -4, 10, 6, 6, palette.skin, 2);
  vxBox(ctx, -5, 15, 8, 7, role === 'keeper' ? '#22c55e' : palette.skin, 3);
  if (role === 'keeper') {
    px(ctx, -5, 14, 8, 2, '#ffffff');
  }
  ctx.restore();

  // Torso / 3D Voxel Jersey with Crest, V-Collar & Dorsal Number
  px(ctx, -4, -49, 8, 5, palette.skin);
  vxBox(ctx, -14, -45, 28, 22, palette.jerseyPrimary, 5);
  if (palette.jerseyPattern === 'stripes') {
    px(ctx, -12, -45, 5, 22, palette.jerseySecondary);
    px(ctx, -2, -45, 5, 22, palette.jerseySecondary);
    px(ctx, 8, -45, 5, 22, palette.jerseySecondary);
  } else if (palette.jerseyPattern === 'sash') {
    px(ctx, -14, -45, 8, 7, palette.jerseySecondary);
    px(ctx, -6, -38, 10, 8, palette.jerseySecondary);
    px(ctx, 4, -30, 10, 7, palette.jerseySecondary);
  } else {
    px(ctx, -5, -45, 10, 22, palette.jerseySecondary);
  }
  // Collar V-Trim, Crest & Captain Armband hint
  px(ctx, -7, -46, 14, 4, '#ffffff');
  px(ctx, -3, -42, 6, 2, '#ffffff');
  px(ctx, 5, -42, 5, 5, badgeColor);
  // Crisp Mini Dorsal Number on chest/side
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 10px "Silkscreen", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(jerseyNumber), -5, -34);

  // Front Arm
  const frontArmRot = isKnockedDown
    ? 1.1 + Math.cos(time * 16) * 0.4
    : isCelebrating
      ? -2.35 - Math.sin(time * 14) * 0.3
      : kickProgress > 0
        ? -1.35
        : isAirborne
          ? -1.05
          : Math.sin(walkPhase) * 0.48;
  ctx.save();
  ctx.translate(9, -42);
  ctx.rotate(frontArmRot);
  vxBox(ctx, -3, 0, 8, 9, palette.jerseyPrimary, 3);
  px(ctx, -3, 8, 8, 2, palette.jerseySecondary);
  vxBox(ctx, -2, 10, 6, 5, palette.skin, 2);
  vxBox(ctx, -3, 14, 8, 7, role === 'keeper' ? '#22c55e' : palette.skin, 3);
  if (role === 'keeper') {
    px(ctx, -3, 13, 8, 2, '#ffffff');
  }
  ctx.restore();

  // 3D Voxel Head & Expressive Face
  ctx.save();
  if (isBigHeads) {
    ctx.translate(0, -48);
    ctx.scale(1.65, 1.65);
    ctx.translate(0, 48);
  }

  // Ear + 3D Head Cube
  vxBox(ctx, -21, -70, 5, 10, shadeColor(palette.skin, -15), 2);
  vxBox(ctx, -18, -84, 37, 37, palette.skin, 6);
  px(ctx, -17, -51, 35, 3, 'rgba(0,0,0,0.12)');

  // Distinct 3D Hair Volume
  vxBox(ctx, -20, -91, 41, 13, palette.hair, 5);
  vxBox(ctx, -18, -96, 13, 7, palette.hairHighlight, 4);
  vxBox(ctx, -3, -98, 15, 9, palette.hair, 4);
  vxBox(ctx, 11, -93, 10, 7, palette.hairHighlight, 3);
  px(ctx, -21, -80, 7, 13, palette.hair);
  px(ctx, 13, -82, 7, 6, palette.hair);

  // Winter Santa / Christmas Hat
  if (isChristmas) {
    vxBox(ctx, -21, -96, 43, 8, '#ffffff', 4);
    vxBox(ctx, -16, -110, 30, 15, '#dc2626', 4);
    vxBox(ctx, -20, -118, 18, 11, '#dc2626', 3);
    vxBox(ctx, -26, -112, 8, 8, '#ffffff', 3);
  }

  // Accessories (including Cyber Visor & Ninja Mask!)
  if (palette.accessory === 'headband') {
    px(ctx, -19, -79, 39, 5, palette.accessoryColor || '#facc15');
  } else if (palette.accessory === 'crown_band') {
    px(ctx, -19, -81, 39, 6, palette.accessoryColor || '#ef4444');
  } else if (palette.accessory === 'scarf') {
    vxBox(ctx, -16, -48, 32, 7, palette.accessoryColor || '#ef4444', 3);
    vxBox(ctx, -18, -44, 8, 15, palette.accessoryColor || '#ef4444', 2);
  } else if (palette.accessory === 'mask') {
    px(ctx, -18, -64, 37, 17, '#18181b');
    px(ctx, -19, -79, 39, 6, palette.accessoryColor || '#dc2626');
    px(ctx, -26, -77, 8, 4, palette.accessoryColor || '#dc2626');
  }

  const lookX = Math.max(-2, Math.min(3, ballXOffset * 0.008));
  const lookY = Math.max(-2, Math.min(2, ballYOffset * 0.008));

  if (isKnockedDown) {
    px(ctx, 0, -70, 6, 3, '#0f172a');
    px(ctx, 10, -70, 6, 3, '#0f172a');
    px(ctx, 4, -57, 9, 5, '#7f1d1d');
  } else if (palette.accessory === 'visor') {
    vxBox(ctx, -3, -75, 23, 10, '#0f172a', 2);
    px(ctx, -1, -73, 19, 6, palette.accessoryColor || '#22d3ee');
    px(ctx, 2, -72, 6, 2, '#ffffff');
    px(ctx, 4, -56, 8, 3, '#334155');
  } else if (palette.accessory === 'shades') {
    vxBox(ctx, -2, -73, 21, 9, '#0f172a', 2);
    px(ctx, 0, -71, 7, 5, '#38bdf8');
    px(ctx, 10, -71, 7, 5, '#38bdf8');
    px(ctx, 4, -56, 8, 3, '#7c2d12');
  } else {
    // Expressive eyebrows
    if (isConceding) {
      px(ctx, -2, -77, 8, 2, palette.hair);
      px(ctx, 10, -75, 8, 2, palette.hair);
    } else if (kickProgress > 0.2 || isPowerActive) {
      px(ctx, -1, -75, 8, 2, palette.hair);
      px(ctx, 10, -77, 8, 2, palette.hair);
    } else {
      px(ctx, -2, -76, 8, 2, palette.hair);
      px(ctx, 10, -76, 8, 2, palette.hair);
    }
    px(ctx, -2, -73, 8, 9, '#ffffff');
    px(ctx, 10, -73, 8, 9, '#ffffff');
    px(ctx, 1 + lookX, -70 + lookY, 4, 5, palette.eyeColor);
    px(ctx, 13 + lookX, -70 + lookY, 4, 5, palette.eyeColor);

    if (palette.accessory !== 'mask') {
      if (isCelebrating) {
        px(ctx, 2, -59, 12, 7, '#7f1d1d');
        px(ctx, 4, -59, 8, 3, '#ffffff');
      } else if (isConceding) {
        px(ctx, 5, -59, 6, 7, '#0f172a');
      } else if (kickProgress > 0.15 || isAirborne) {
        px(ctx, 3, -58, 10, 6, '#7f1d1d');
        px(ctx, 5, -58, 6, 2, '#ffffff');
      } else {
        px(ctx, 4, -56, 8, 3, '#7c2d12');
      }
    }
  }

  ctx.restore();
  ctx.restore();
}

function drawPlayers(ctx: CanvasRenderingContext2D, world: WorldState) {
  const isSmallGoal = world.activeModifier === 'small_goals';
  const keeperScale = isSmallGoal ? KEEPER_SMALL_VISUAL_SCALE : KEEPER_VISUAL_SCALE;
  const t1 = world.config.selectionCategory !== 'players' ? getTeamById(world.config.p1TeamId) : null;
  const t2 = world.config.selectionCategory !== 'players' ? getTeamById(world.config.p2TeamId) : null;

  for (const p of world.players) {
    const isPower = p.team === 1 ? world.p1PowerActive : world.p2PowerActive;
    const baseScale = p.role === 'keeper' ? keeperScale : PLAYER_VISUAL_SCALE;
    const scaleX = baseScale * (p.buildScale || 1);
    const scaleY = baseScale * (p.heightScale || 1);
    const shadowHalfW = (p.role === 'keeper' ? (isSmallGoal ? 28 : 38) : 48) * (p.buildScale || 1);

    drawGroundShadow(ctx, p.x, p.y, shadowHalfW, 9.5);

    ctx.save();
    ctx.translate(p.x, p.y);

    let celebAngle = p.angle;
    if (p.celebrateTimer > 0) {
      if (p.celebration === 'backflip_spin' || p.celebration === 'frost_tornado') {
        celebAngle += Math.sin(world.time * 16) * 0.32;
      } else if (p.celebration === 'ice_slide') {
        celebAngle = p.facing * 0.38;
      } else if (p.celebration === 'titan_flex') {
        celebAngle = Math.sin(world.time * 10) * 0.14;
      } else {
        celebAngle = Math.sin(world.time * 14) * 0.22;
      }
    }
    ctx.rotate(celebAngle);
    ctx.scale(scaleX, scaleY);

    const kickProgress = p.kickTimer > 0 ? Math.sin((p.kickTimer / 0.34) * Math.PI) : 0;
    const dx = (world.ball.x - p.x) * p.facing;
    const dy = world.ball.y - (p.y - (p.role === 'keeper' ? 120 : 142));
    const isKnockedDown = p.knockdownTimer > 0;
    const badgeColor = p.team === 1 ? (t1?.badgeSecondary ?? '#facc15') : (t2?.badgeSecondary ?? '#facc15');
    const isCelebrating = world.scoringTeam !== null && p.team === world.scoringTeam;
    const isConceding = world.scoringTeam !== null && p.team !== world.scoringTeam;

    drawCharacterPixelModel(
      ctx,
      p.palette,
      p.facing,
      kickProgress,
      p.walkPhase,
      p.role,
      dx,
      dy,
      isPower && p.role === 'striker',
      world.time,
      !p.grounded,
      isKnockedDown,
      world.config.season === 'winter',
      world.activeModifier === 'big_heads',
      p.jerseyNumber,
      badgeColor,
      isCelebrating,
      isConceding
    );

    ctx.restore();
  }
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  ball: BallEntity,
  seasonId: SeasonId,
  time: number,
  isSuperBounce: boolean,
  ballStyle: BallStyle = 'classic'
) {
  const season = SEASONS[seasonId];

  const speed = Math.hypot(ball.vx, ball.vy);
  if (ball.trail.length >= 2 || speed > 220) {
    const tail =
      ball.trail.length >= 2
        ? ball.trail[0]
        : {
            x: ball.x - ball.vx * 0.14,
            y: ball.y - ball.vy * 0.14,
            alpha: 0.65,
            power: ball.isPowerShot,
          };
    const dx = ball.x - tail.x;
    const dy = ball.y - tail.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 14) {
      const nx = -dy / dist;
      const ny = dx / dist;
      const w = ball.radius * (ball.isPowerShot ? 0.96 : 0.78);
      const streakGrad = ctx.createLinearGradient(tail.x, tail.y, ball.x, ball.y);
      if (ball.isPowerShot || ballStyle === 'fire') {
        streakGrad.addColorStop(0, 'rgba(249, 115, 22, 0)');
        streakGrad.addColorStop(1, 'rgba(250, 204, 21, 0.88)');
      } else if (ballStyle === 'rainbow') {
        streakGrad.addColorStop(0, 'rgba(168, 85, 247, 0)');
        streakGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.65)');
        streakGrad.addColorStop(1, 'rgba(250, 204, 21, 0.85)');
      } else if (isSuperBounce) {
        streakGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
        streakGrad.addColorStop(1, 'rgba(165, 243, 252, 0.75)');
      } else {
        streakGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        streakGrad.addColorStop(1, 'rgba(255, 255, 255, 0.72)');
      }

      ctx.save();
      ctx.fillStyle = streakGrad;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(ball.x + nx * w, ball.y + ny * w);
      ctx.lineTo(ball.x - nx * w, ball.y - ny * w);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  drawGroundShadow(ctx, ball.x, ball.y, ball.radius * 1.12, 8.5);

  if (ball.isPowerShot || isSuperBounce || ballStyle === 'rainbow') {
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.sin(time * 24) * 0.25;
    ctx.fillStyle = ball.isPowerShot
      ? '#facc15'
      : ballStyle === 'rainbow'
        ? '#c084fc'
        : '#22d3ee';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius + 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.rotate(ball.angle);

  const baseFill = ball.isPowerShot
    ? '#fef08a'
    : isSuperBounce
      ? '#cffafe'
      : ballStyle === 'gold'
        ? '#fde047'
        : ballStyle === 'beach'
          ? '#ffffff'
          : ballStyle === 'fire'
            ? '#fed7aa'
            : ballStyle === 'bowling'
              ? '#4c1d95'
              : ballStyle === 'rainbow'
                ? '#f472b6'
                : season.ballPrimary;

  ctx.fillStyle = baseFill;
  ctx.beginPath();
  ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
  ctx.fill();

  // 3D sphere shading inside ball
  const sphereGrad = ctx.createRadialGradient(
    -ball.radius * 0.3,
    -ball.radius * 0.3,
    ball.radius * 0.15,
    0,
    0,
    ball.radius
  );
  sphereGrad.addColorStop(0, 'rgba(255,255,255,0.45)');
  sphereGrad.addColorStop(0.65, 'rgba(0,0,0,0)');
  sphereGrad.addColorStop(1, 'rgba(15,23,42,0.38)');
  ctx.fillStyle = sphereGrad;
  ctx.beginPath();
  ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
  ctx.fill();

  const bScale = ball.radius / BALL_RADIUS;
  ctx.save();
  ctx.scale(bScale, bScale);
  if (ballStyle === 'beach' && !ball.isPowerShot && !isSuperBounce) {
    px(ctx, -7, -7, 14, 14, '#facc15');
    px(ctx, -23, -5, 11, 10, '#ef4444');
    px(ctx, 12, -5, 11, 10, '#2563eb');
    px(ctx, -5, -23, 10, 11, '#22c55e');
    px(ctx, -5, 12, 10, 11, '#ef4444');
  } else if (ballStyle === 'bowling') {
    px(ctx, -9, -11, 6, 6, '#09090b');
    px(ctx, 3, -11, 6, 6, '#09090b');
    px(ctx, -3, -1, 6, 6, '#09090b');
  } else if (ballStyle === 'rainbow') {
    px(ctx, -26, -12, 52, 6, '#ef4444');
    px(ctx, -26, -6, 52, 6, '#facc15');
    px(ctx, -26, 0, 52, 6, '#22c55e');
    px(ctx, -26, 6, 52, 6, '#38bdf8');
  } else {
    const patchColor = ball.isPowerShot
      ? '#dc2626'
      : isSuperBounce
        ? '#0891b2'
        : ballStyle === 'gold'
          ? '#b45309'
          : ballStyle === 'fire'
            ? '#dc2626'
            : season.ballSecondary;
    px(ctx, -7, -7, 14, 14, patchColor);
    px(ctx, -23, -4, 9, 8, patchColor);
    px(ctx, 14, -4, 9, 8, patchColor);
    px(ctx, -4, -23, 8, 9, patchColor);
    px(ctx, -4, 14, 8, 9, patchColor);
  }
  ctx.restore();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, world: WorldState) {
  for (const pt of world.particles) {
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    if (pt.shape === 'ring') {
      const expand = 0.45 + (1 - pt.alpha) * 1.15;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = Math.max(2, pt.alpha * 6);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * expand, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      px(ctx, pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size, pt.color);
    }
    ctx.restore();
  }
}

function drawComicPopups(ctx: CanvasRenderingContext2D, world: WorldState) {
  for (const pop of world.comicPopups) {
    const progress = 1 - pop.life / pop.maxLife;
    const popScale = progress < 0.16 ? 0.55 + (progress / 0.16) * 0.65 : 1.2 - progress * 0.18;
    const alpha = pop.life < 0.18 ? Math.max(0, pop.life / 0.18) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pop.x, pop.y);
    ctx.rotate(pop.rot);
    ctx.scale(pop.scale * popScale, pop.scale * popScale);

    ctx.font = '900 44px "Silkscreen", "Chakra Petch", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#0f172a';
    ctx.fillText(pop.text, 5, 6);

    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = pop.strokeColor;
    ctx.strokeText(pop.text, 0, 0);

    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, 0, 0);
    ctx.restore();
  }
}

function drawReplayOverlay(ctx: CanvasRenderingContext2D, world: WorldState) {
  if (!world.replayActive || world.replayFrames.length === 0) return;

  const frameIndex = Math.max(0, Math.min(world.replayFrames.length - 1, Math.floor(world.replayCursor)));
  const frame = world.replayFrames[frameIndex];
  if (!frame) return;

  const pipW = 480;
  const pipH = 270;
  const pipX = WORLD_WIDTH - pipW - 36;
  const pipY = 36;
  const season = SEASONS[world.config.season];

  ctx.save();
  // Outer broadcast PiP bezel
  ctx.fillStyle = 'rgba(2, 6, 23, 0.94)';
  ctx.fillRect(pipX - 6, pipY - 6, pipW + 12, pipH + 12);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 5;
  ctx.strokeRect(pipX - 3, pipY - 3, pipW + 6, pipH + 6);

  ctx.beginPath();
  ctx.rect(pipX, pipY, pipW, pipH);
  ctx.clip();

  ctx.translate(pipX, pipY);
  const s = pipW / WORLD_WIDTH;
  ctx.scale(s, s);

  // Mini arena background + stripes
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  skyGrad.addColorStop(0, season.skyTop);
  skyGrad.addColorStop(1, season.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y);

  const turfTop = GROUND_Y - 56;
  const stripeW = WORLD_WIDTH / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? season.turfLight : season.turfDark;
    ctx.fillRect(i * stripeW, turfTop, stripeW + 2, WORLD_HEIGHT - turfTop);
  }
  ctx.strokeStyle = season.lineColor;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(WORLD_WIDTH / 2, turfTop);
  ctx.lineTo(WORLD_WIDTH / 2, WORLD_HEIGHT);
  ctx.stroke();

  // Mini goals
  const goalTop = GROUND_Y - world.currentGoalHeight;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.strokeRect(LEFT_GOAL_BACK_X, goalTop, LEFT_GOAL_LINE_X - LEFT_GOAL_BACK_X, world.currentGoalHeight);
  ctx.strokeRect(RIGHT_GOAL_LINE_X, goalTop, RIGHT_GOAL_BACK_X - RIGHT_GOAL_LINE_X, world.currentGoalHeight);

  // Replay players
  const isSmallGoal = world.activeModifier === 'small_goals';
  const keeperScale = isSmallGoal ? KEEPER_SMALL_VISUAL_SCALE : KEEPER_VISUAL_SCALE;
  for (const rp of frame.players) {
    const baseScale = rp.role === 'keeper' ? keeperScale : PLAYER_VISUAL_SCALE;
    ctx.save();
    ctx.translate(rp.x, rp.y);
    ctx.rotate(rp.angle);
    ctx.scale(baseScale * (rp.buildScale || 1), baseScale * (rp.heightScale || 1));
    drawCharacterPixelModel(
      ctx,
      rp.palette,
      rp.facing,
      rp.kickTimer > 0 ? Math.sin((rp.kickTimer / 0.34) * Math.PI) : 0,
      rp.walkPhase,
      rp.role,
      0,
      0,
      false,
      world.time,
      !rp.grounded,
      false,
      world.config.season === 'winter',
      world.activeModifier === 'big_heads',
      rp.jerseyNumber
    );
    ctx.restore();
  }

  // Replay balls
  for (const rb of frame.balls) {
    ctx.fillStyle = rb.isPowerShot ? '#facc15' : '#ffffff';
    ctx.beginPath();
    ctx.arc(rb.x, rb.y, rb.radius + 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.stroke();
  }
  ctx.restore();

  // Pulsing live REPETICIÓN badge & replay progress bar
  ctx.save();
  px(ctx, pipX + 12, pipY + 12, 168, 30, 'rgba(15, 23, 42, 0.90)');
  if (Math.floor(world.time * 4) % 2 === 0) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(pipX + 28, pipY + 27, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 15px "Silkscreen", monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText('REPETICIÓN', pipX + 44, pipY + 27);

  // Replay progress strip along bottom of PiP
  const progressRatio = (frameIndex + 1) / Math.max(1, world.replayFrames.length);
  px(ctx, pipX, pipY + pipH - 6, pipW, 6, 'rgba(15, 23, 42, 0.85)');
  px(ctx, pipX, pipY + pipH - 6, Math.round(pipW * progressRatio), 6, '#facc15');
  ctx.restore();
}

export function renderWorld(ctx: CanvasRenderingContext2D, world: WorldState) {
  const scaleX = ctx.canvas.width / WORLD_WIDTH;
  const scaleY = ctx.canvas.height / WORLD_HEIGHT;

  ctx.save();
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  ctx.imageSmoothingEnabled = false;

  if (world.screenShake > 0.5) {
    const sx = Math.round((Math.random() - 0.5) * world.screenShake);
    const sy = Math.round((Math.random() - 0.5) * world.screenShake);
    ctx.translate(sx, sy);
  }

  drawBackground(ctx, world);
  drawPitch(ctx, world.config.season, world.activeModifier === 'ice_floor', world.time);
  drawWindStreaks(ctx, world);
  drawWeather(ctx, world);
  drawPlayers(ctx, world);
  for (const ball of world.balls) {
    drawBall(
      ctx,
      ball,
      world.config.season,
      world.time,
      world.activeModifier === 'super_bounce',
      world.config.ballStyle ?? 'classic'
    );
  }
  drawGoals(ctx, world);
  drawParticles(ctx, world);
  drawComicPopups(ctx, world);
  drawReplayOverlay(ctx, world);

  ctx.restore();
}
