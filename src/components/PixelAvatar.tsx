import React, { useEffect, useRef } from 'react';
import { drawCharacterPixelModel } from '../engine/renderer';
import { CharacterPalette } from '../types/game';

interface PixelAvatarProps {
  palette: CharacterPalette;
  facing?: 1 | -1;
  size?: number;
  jerseyNumber?: number;
  className?: string;
}

export const PixelAvatar: React.FC<PixelAvatarProps> = ({
  palette,
  facing = 1,
  size = 72,
  jerseyNumber = 10,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 2, 3);
    const backing = Math.max(96, Math.round(size * dpr));
    if (canvas.width !== backing || canvas.height !== backing) {
      canvas.width = backing;
      canvas.height = backing;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, backing, backing);
    ctx.imageSmoothingEnabled = false;

    const scale = backing / 92;
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(46, 86);
    ctx.scale(0.76, 0.76);
    drawCharacterPixelModel(
      ctx,
      palette,
      facing,
      0,
      0.4,
      'striker',
      40,
      -10,
      false,
      0,
      false,
      false,
      false,
      false,
      jerseyNumber
    );
    ctx.restore();
  }, [palette, facing, size, jerseyNumber]);

  return (
    <canvas
      ref={canvasRef}
      width={144}
      height={144}
      style={{ width: size, height: size }}
      className={`pixel-canvas shrink-0 ${className}`}
    />
  );
};
