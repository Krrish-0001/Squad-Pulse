import React from 'react';
import { COSMETIC_ITEMS } from '../shared/catalog';
import { AvatarConfig } from '../shared/types';

interface AvatarSvgProps {
  avatar: AvatarConfig;
  size?: number;
  className?: string;
}

export const AvatarSvg: React.FC<AvatarSvgProps> = ({ avatar, size = 48, className = '' }) => {
  const paletteItem = COSMETIC_ITEMS.find((c) => c.id === avatar.palette && c.slot === 'palette');
  const primary = paletteItem?.primaryHex || '#10B981';
  const secondary = paletteItem?.secondaryHex || '#064E3B';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Player Avatar"
    >
      {/* Aura Layer */}
      {avatar.aura === 'pulse_ring' && (
        <circle cx="40" cy="40" r="35" stroke={primary} strokeWidth="2" strokeOpacity="0.45" strokeDasharray="6 4" />
      )}
      {avatar.aura === 'orbit_sparks' && (
        <g>
          <circle cx="40" cy="40" r="35" stroke={primary} strokeWidth="1.5" strokeOpacity="0.3" />
          <circle cx="14" cy="24" r="3.5" fill="#F59E0B" />
          <circle cx="66" cy="54" r="3.5" fill={primary} />
          <circle cx="62" cy="18" r="2.5" fill="#38BDF8" />
        </g>
      )}
      {avatar.aura === 'hex_shield' && (
        <polygon
          points="40,4 71,22 71,58 40,76 9,58 9,22"
          stroke={primary}
          strokeWidth="2"
          strokeOpacity="0.55"
          fill={secondary}
          fillOpacity="0.22"
        />
      )}
      {avatar.aura === 'supernova' && (
        <g>
          <circle cx="40" cy="40" r="36" stroke="#F59E0B" strokeWidth="2" strokeOpacity="0.5" />
          <path d="M40 2 L43 11 L40 14 L37 11 Z" fill="#F59E0B" />
          <path d="M40 78 L43 69 L40 66 L37 69 Z" fill="#F59E0B" />
          <path d="M2 40 L11 37 L14 40 L11 43 Z" fill={primary} />
          <path d="M78 40 L69 37 L66 40 L69 43 Z" fill={primary} />
        </g>
      )}

      {/* Crest Layer (Behind/Top of Head) */}
      {avatar.crest === 'fin' && (
        <path d="M36 18 L42 6 L47 18 Z" fill={primary} stroke="#0F172A" strokeWidth="2" />
      )}
      {avatar.crest === 'halo' && (
        <ellipse cx="40" cy="11" rx="16" ry="4" stroke="#FBBF24" strokeWidth="2.5" fill="none" />
      )}
      {avatar.crest === 'kitsune' && (
        <g>
          <path d="M22 26 L18 10 L33 19 Z" fill={primary} stroke="#0F172A" strokeWidth="2" />
          <path d="M58 26 L62 10 L47 19 Z" fill={primary} stroke="#0F172A" strokeWidth="2" />
        </g>
      )}
      {avatar.crest === 'crown' && (
        <path
          d="M25 20 L27 9 L35 15 L40 7 L45 15 L53 9 L55 20 Z"
          fill="#FBBF24"
          stroke="#0F172A"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}

      {/* Chassis Silhouette */}
      {avatar.chassis === 'striker' && (
        <rect x="19" y="18" width="42" height="44" rx="16" fill={secondary} stroke={primary} strokeWidth="3" />
      )}
      {avatar.chassis === 'tactician' && (
        <polygon
          points="40,15 62,27 62,53 40,65 18,53 18,27"
          fill={secondary}
          stroke={primary}
          strokeWidth="3"
          strokeLinejoin="round"
        />
      )}
      {avatar.chassis === 'nomad' && (
        <path
          d="M22 25 C22 17, 58 17, 58 25 L62 52 C62 61, 18 61, 18 52 Z"
          fill={secondary}
          stroke={primary}
          strokeWidth="3"
        />
      )}
      {avatar.chassis === 'vanguard' && (
        <path
          d="M17 24 L26 17 H54 L63 24 L60 58 L40 65 L20 58 Z"
          fill={secondary}
          stroke={primary}
          strokeWidth="3"
          strokeLinejoin="round"
        />
      )}
      {avatar.chassis === 'phantom' && (
        <path
          d="M16 32 L28 16 H52 L64 32 L54 62 H26 Z"
          fill={secondary}
          stroke={primary}
          strokeWidth="3"
          strokeLinejoin="round"
        />
      )}

      {/* Visor Layer */}
      {avatar.visor === 'chevron' && (
        <path
          d="M26 35 L40 42 L54 35 L54 43 L40 50 L26 43 Z"
          fill="#F8FAFC"
          stroke={primary}
          strokeWidth="1.5"
        />
      )}
      {avatar.visor === 'cyclops' && (
        <g>
          <rect x="24" y="33" width="32" height="12" rx="6" fill="#0F172A" stroke={primary} strokeWidth="1.5" />
          <circle cx="40" cy="39" r="4.5" fill={primary} />
          <circle cx="41.5" cy="37.5" r="1.5" fill="#FFFFFF" />
        </g>
      )}
      {avatar.visor === 'twin_arc' && (
        <g>
          <path d="M25 38 Q32 32 37 38" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M43 38 Q48 32 55 38" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      )}
      {avatar.visor === 'prism' && (
        <polygon points="24,35 56,35 50,47 30,47" fill={primary} stroke="#FFFFFF" strokeWidth="2" />
      )}
      {avatar.visor === 'apex_x' && (
        <g stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round">
          <line x1="27" y1="34" x2="36" y2="43" />
          <line x1="36" y1="34" x2="27" y2="43" />
          <line x1="44" y1="34" x2="53" y2="43" />
          <line x1="53" y1="34" x2="44" y2="43" />
        </g>
      )}

      {/* Subtle Shoulder Collar */}
      <path d="M27 59 H53" stroke={primary} strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.65" />
    </svg>
  );
};
