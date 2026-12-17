import React from 'react';
import { TeamDef } from '../types/game';

interface TeamCrestProps {
  team: TeamDef;
  size?: number;
}

export const TeamCrest: React.FC<TeamCrestProps> = ({ team, size = 44 }) => {
  const pattern = team.strikerKit.jerseyPattern ?? 'solid';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className="shrink-0 drop-shadow-sm"
      aria-hidden="true"
    >
      {/* Outer shield frame */}
      <path
        d="M4 3 H28 V17 C28 24 16 29 16 29 C16 29 4 24 4 17 Z"
        fill="#0f172a"
        stroke="#e2e8f0"
        strokeWidth="1.6"
      />
      {/* Shield primary fill */}
      <path
        d="M6 5 H26 V16.5 C26 22 16 26.5 16 26.5 C16 26.5 6 22 6 16.5 Z"
        fill={team.badgePrimary}
      />
      {/* Pattern */}
      {pattern === 'stripes' ? (
        <>
          <rect x="9" y="5" width="4" height="17" fill={team.badgeSecondary} />
          <rect x="19" y="5" width="4" height="17" fill={team.badgeSecondary} />
        </>
      ) : pattern === 'sash' ? (
        <polygon points="6,5 12,5 26,18 26,22 21,25 6,10" fill={team.badgeSecondary} />
      ) : (
        <path
          d="M6 12 H26 V17.5 C25 21.5 16 26.5 16 26.5 C16 26.5 7 21.5 6 17.5 Z"
          fill={team.badgeSecondary}
        />
      )}
      {/* Top crown bar */}
      <rect x="10" y="6.5" width="12" height="3" fill={team.badgeAccent} rx="1" />
      <rect x="6" y="5" width="20" height="1.5" fill="rgba(255,255,255,0.22)" />
      {/* Short code */}
      <text
        x="16"
        y="21"
        textAnchor="middle"
        fill="#0f172a"
        stroke="#ffffff"
        strokeWidth="0.7"
        fontSize="7.4"
        fontWeight="900"
        fontFamily="Chakra Petch, sans-serif"
      >
        {team.shortName}
      </text>
    </svg>
  );
};
