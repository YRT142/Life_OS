import React from 'react';
import type { XpBreakdown } from '../utils/xpSystem';

interface GrowthTreeArtworkProps {
  stage: XpBreakdown['stage'];
  size?: number;
  className?: string;
}

/**
 * Multi-stage living SVG Growth Tree scaling from Seed -> Sapling -> Glowing Canopy -> Full Luminous Tree.
 * Automatically inherits the active CSS theme accent (`var(--color-accent)`).
 */
export const GrowthTreeArtwork: React.FC<GrowthTreeArtworkProps> = ({
  stage,
  size = 200,
  className,
}) => {
  return (
    <svg
      viewBox="0 0 220 210"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={`Growth Tree stage: ${stage}`}
    >
      <defs>
        <radialGradient id="gt-aura" cx="50%" cy="46%" r="52%">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={stage === 'luminous' ? '0.38' : '0.22'} />
          <stop offset="60%" stopColor="var(--color-accent)" stopOpacity="0.06" />
          <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gt-trunk" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#3f2d24" />
          <stop offset="100%" stopColor="#7c5b48" />
        </linearGradient>
      </defs>

      {/* Ambient Canopy Aura */}
      <circle cx="110" cy="100" r="88" fill="url(#gt-aura)" />

      {/* Ground Mound */}
      <ellipse cx="110" cy="184" rx="70" ry="12" fill="rgba(255,255,255,0.06)" />
      <path
        d="M52 184 Q110 172 168 184"
        fill="none"
        stroke="var(--color-accent)"
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* STAGE 1: Seed */}
      {stage === 'seed' && (
        <g className="tree-canopy-sway">
          <ellipse cx="110" cy="176" rx="14" ry="9" fill="url(#gt-trunk)" />
          <path
            d="M110 172 C110 156, 114 146, 110 138"
            stroke="var(--color-accent)"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M110 150 C96 146, 90 134, 98 130 C106 127, 111 138, 110 150 Z"
            fill="var(--color-accent)"
            fillOpacity="0.9"
          />
          <path
            d="M110 144 C124 140, 130 128, 122 124 C114 121, 109 132, 110 144 Z"
            fill="var(--color-accent)"
            fillOpacity="0.65"
          />
          <circle cx="110" cy="116" r="3" fill="var(--color-accent)" className="sky-star" />
        </g>
      )}

      {/* STAGE 2: Sapling */}
      {stage === 'sapling' && (
        <g className="tree-canopy-sway">
          <path
            d="M104 184 Q108 152 110 116 Q112 152 116 184 Z"
            fill="url(#gt-trunk)"
          />
          <path d="M110 142 Q90 132 82 118" stroke="#6c5040" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <path d="M110 134 Q130 124 138 110" stroke="#6c5040" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <circle cx="110" cy="106" r="22" fill="var(--color-accent)" fillOpacity="0.24" />
          <circle cx="84" cy="114" r="14" fill="var(--color-accent)" fillOpacity="0.32" />
          <circle cx="136" cy="108" r="15" fill="var(--color-accent)" fillOpacity="0.32" />
          <circle cx="110" cy="96" r="16" fill="var(--color-accent)" fillOpacity="0.72" />
          <circle cx="96" cy="108" r="9" fill="var(--color-accent)" fillOpacity="0.62" />
          <circle cx="124" cy="106" r="10" fill="var(--color-accent)" fillOpacity="0.62" />
        </g>
      )}

      {/* STAGE 3: Glowing Canopy */}
      {stage === 'canopy' && (
        <g className="tree-canopy-sway">
          <path d="M92 184 Q104 166 105 110 L115 110 Q116 166 128 184 Z" fill="url(#gt-trunk)" />
          <path d="M108 138 Q80 122 66 106" stroke="#6c5040" strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M112 132 Q140 116 154 100" stroke="#6c5040" strokeWidth="5" strokeLinecap="round" fill="none" />
          <circle cx="110" cy="86" r="46" fill="var(--color-accent)" fillOpacity="0.18" />
          <circle cx="70" cy="100" r="28" fill="var(--color-accent)" fillOpacity="0.38" />
          <circle cx="150" cy="96" r="29" fill="var(--color-accent)" fillOpacity="0.38" />
          <circle cx="110" cy="70" r="34" fill="var(--color-accent)" fillOpacity="0.65" />
          <circle cx="88" cy="86" r="22" fill="var(--color-accent)" fillOpacity="0.72" />
          <circle cx="132" cy="84" r="22" fill="var(--color-accent)" fillOpacity="0.72" />
          <circle cx="110" cy="58" r="14" fill="#ffffff" fillOpacity="0.2" />
          <circle cx="62" cy="72" r="2.8" fill="var(--color-accent)" className="sky-star" />
          <circle cx="162" cy="64" r="2.6" fill="var(--color-accent)" className="sky-star" />
        </g>
      )}

      {/* STAGE 4: Full Luminous Tree */}
      {stage === 'luminous' && (
        <g className="tree-canopy-sway">
          <path d="M84 185 Q102 162 103 102 L117 102 Q118 162 136 185 Z" fill="url(#gt-trunk)" />
          <path d="M107 140 Q72 126 52 104" stroke="#6c5040" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M113 136 Q148 122 168 100" stroke="#6c5040" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M110 118 Q110 82 110 66" stroke="#6c5040" strokeWidth="5" strokeLinecap="round" fill="none" />
          <circle cx="110" cy="82" r="64" fill="var(--color-accent)" fillOpacity="0.16" />
          <circle cx="58" cy="98" r="32" fill="var(--color-accent)" fillOpacity="0.46" />
          <circle cx="162" cy="96" r="32" fill="var(--color-accent)" fillOpacity="0.46" />
          <circle cx="110" cy="54" r="36" fill="var(--color-accent)" fillOpacity="0.72" />
          <circle cx="80" cy="74" r="28" fill="var(--color-accent)" fillOpacity="0.78" />
          <circle cx="140" cy="74" r="28" fill="var(--color-accent)" fillOpacity="0.78" />
          <circle cx="110" cy="86" r="24" fill="var(--color-accent)" fillOpacity="0.88" />
          {/* Luminous blossoms / fireflies */}
          <circle cx="84" cy="56" r="3.5" fill="#fff" fillOpacity="0.85" className="sky-star" />
          <circle cx="136" cy="54" r="3.2" fill="#fff" fillOpacity="0.85" className="sky-star" />
          <circle cx="110" cy="40" r="4" fill="#fff" fillOpacity="0.9" className="sky-star" />
          <circle cx="52" cy="72" r="3" fill="var(--color-accent)" className="sky-star" />
          <circle cx="168" cy="68" r="3" fill="var(--color-accent)" className="sky-star" />
          <circle cx="42" cy="118" r="2.2" fill="#fff" fillOpacity="0.65" className="sky-star" />
          <circle cx="180" cy="116" r="2.4" fill="#fff" fillOpacity="0.65" className="sky-star" />
        </g>
      )}
    </svg>
  );
};
