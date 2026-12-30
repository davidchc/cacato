import React from 'react';
import type { CustomizationState, HatId, ScarfId } from '../game/types';

const SCARF_HEX: Record<ScarfId, string> = {
  green: '#2d9c5a',
  blue: '#0ea5e9',
  yellow: '#f59e0b',
  purple: '#9333ea',
  red: '#dc2626',
};

const BASKET_HEX: Record<string, { body: string; rim: string }> = {
  vine: { body: '#b88144', rim: '#8f5d28' },
  flower: { body: '#d09660', rim: '#9a6234' },
  bamboo: { body: '#8eb855', rim: '#567d29' },
  golden: { body: '#facc15', rim: '#d97706' },
};

interface AvatarProps {
  character: 'cacato' | 'caquito';
  mood?: 'happy' | 'curious' | 'mischief' | 'surprised' | 'celebrate';
  size?: number;
  customization?: CustomizationState;
  showBasket?: boolean;
  className?: string;
}

function renderHat(hat: HatId) {
  if (hat === 'straw') {
    return (
      <g>
        <ellipse cx="60" cy="30" rx="33" ry="8.5" fill="#f2c14e" stroke="#3b1f0b" strokeWidth="3.5" />
        <rect x="42" y="10" width="36" height="21" rx="8" fill="#f7d06b" stroke="#3b1f0b" strokeWidth="3.5" />
        <rect x="43" y="21" width="34" height="6.5" fill="#2d9c5a" />
      </g>
    );
  }
  if (hat === 'explorer') {
    return (
      <g>
        <ellipse cx="72" cy="30" rx="20" ry="6" fill="#1b4332" stroke="#3b1f0b" strokeWidth="3" />
        <path d="M38 30 A22 22 0 0 1 82 30 Z" fill="#2d6a4f" stroke="#3b1f0b" strokeWidth="3.5" />
        <circle cx="60" cy="20" r="5" fill="#e9c46a" />
      </g>
    );
  }
  if (hat === 'leaves') {
    return (
      <g>
        <ellipse cx="42" cy="26" rx="9" ry="5.5" fill="#52b788" stroke="#3b1f0b" strokeWidth="2.5" />
        <ellipse cx="60" cy="22" rx="10" ry="5.5" fill="#40916c" stroke="#3b1f0b" strokeWidth="2.5" />
        <ellipse cx="78" cy="26" rx="9" ry="5.5" fill="#52b788" stroke="#3b1f0b" strokeWidth="2.5" />
        <circle cx="50" cy="25" r="5" fill="#ff7b89" stroke="#3b1f0b" strokeWidth="2" />
        <circle cx="71" cy="25" r="4.5" fill="#fde047" stroke="#3b1f0b" strokeWidth="2" />
      </g>
    );
  }
  if (hat === 'pirate') {
    return (
      <g>
        <path d="M26 32 Q60 -2 94 32 Q60 39 26 32 Z" fill="#343a40" stroke="#3b1f0b" strokeWidth="3.5" />
        <circle cx="60" cy="22" r="5.5" fill="#f59e0b" />
      </g>
    );
  }
  if (hat === 'crown') {
    return (
      <g>
        <path
          d="M40 31 L38 11 L51 21 L60 5 L69 21 L82 11 L80 31 Z"
          fill="#facc15"
          stroke="#3b1f0b"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <circle cx="60" cy="23" r="4" fill="#ef4444" />
        <circle cx="48" cy="25" r="3" fill="#3b82f6" />
        <circle cx="72" cy="25" r="3" fill="#22c55e" />
      </g>
    );
  }
  return null;
}

export const CharacterAvatar: React.FC<AvatarProps> = ({
  character,
  mood = 'happy',
  size = 84,
  customization,
  showBasket = false,
  className = '',
}) => {
  const isCacato = character === 'cacato';
  const furMain = isCacato ? '#b97843' : '#6f3f24';
  const furLight = isCacato ? '#d6965d' : '#8f5634';
  const faceBeige = isCacato ? '#f7e1be' : '#f2d7b1';
  const earPink = isCacato ? '#f4a59e' : '#ef9a9a';
  const scarfColor = isCacato ? SCARF_HEX[customization?.scarf ?? 'green'] : '#dc2626';
  const basketCol = BASKET_HEX[customization?.basket ?? 'vine'];

  return (
    <svg
      width={size}
      height={showBasket ? size * 1.16 : size}
      viewBox={showBasket ? '0 0 120 140' : '0 0 120 120'}
      className={className}
      aria-label={isCacato ? 'Cacato' : 'Caquito'}
    >
      {/* Ears */}
      <circle cx="29" cy="54" r="14" fill={furMain} stroke="#3b1f0b" strokeWidth="4" />
      <circle cx="29" cy="54" r="7.5" fill={earPink} />
      <circle cx="91" cy="54" r="14" fill={furMain} stroke="#3b1f0b" strokeWidth="4" />
      <circle cx="91" cy="54" r="7.5" fill={earPink} />

      {/* Hair tuft for Caquito or fluffy curl for Cacato */}
      {isCacato ? (
        <path d="M53 27 Q60 15 68 27" fill={furLight} stroke="#3b1f0b" strokeWidth="3.5" strokeLinecap="round" />
      ) : (
        <path d="M48 31 L55 12 L63 26 L70 14 L73 33 Z" fill={furLight} stroke="#3b1f0b" strokeWidth="3.5" strokeLinejoin="round" />
      )}

      {/* Scarf & shoulders */}
      <ellipse cx="60" cy="96" rx="28" ry="20" fill={furMain} stroke="#3b1f0b" strokeWidth="4" />
      <rect x="34" y="80" width="52" height="14" rx="7" fill={scarfColor} stroke="#3b1f0b" strokeWidth="3.5" />
      <path d="M68 89 L84 102 L75 109 L62 94 Z" fill={scarfColor} stroke="#3b1f0b" strokeWidth="3" strokeLinejoin="round" />

      {/* Head */}
      <ellipse cx="60" cy="54" rx="31" ry="28" fill={furMain} stroke="#3b1f0b" strokeWidth="4" />
      <ellipse cx="50" cy="37" rx="11" ry="5" fill={furLight} opacity="0.65" />

      {/* Heart-shaped beige face mask */}
      <circle cx="50" cy="55" r="14" fill={faceBeige} />
      <circle cx="70" cy="55" r="14" fill={faceBeige} />
      <ellipse cx="60" cy="65" rx="22" ry="15" fill={faceBeige} />

      {/* Cheeks */}
      <ellipse cx="44" cy="65" rx="5" ry="3" fill="#f47280" opacity="0.45" />
      <ellipse cx="76" cy="65" rx="5" ry="3" fill="#f47280" opacity="0.45" />

      {/* Nose */}
      <ellipse cx="60" cy="62" rx="4" ry="2.7" fill="#4a2511" />

      {/* Eyes & Mouth by mood */}
      {mood === 'celebrate' ? (
        <>
          <path d="M43 54 Q50 45 56 54" fill="none" stroke="#3b1f0b" strokeWidth="3.8" strokeLinecap="round" />
          <path d="M64 54 Q70 45 77 54" fill="none" stroke="#3b1f0b" strokeWidth="3.8" strokeLinecap="round" />
          <path d="M49 69 Q60 82 71 69 Z" fill="#b91c1c" stroke="#3b1f0b" strokeWidth="3" strokeLinejoin="round" />
        </>
      ) : mood === 'surprised' ? (
        <>
          <ellipse cx="49" cy="53" rx="7.5" ry="8.5" fill="#fff" stroke="#3b1f0b" strokeWidth="2.8" />
          <circle cx="50" cy="54" r="4" fill="#2a1506" />
          <circle cx="48" cy="51" r="1.6" fill="#fff" />
          <ellipse cx="71" cy="53" rx="7.5" ry="8.5" fill="#fff" stroke="#3b1f0b" strokeWidth="2.8" />
          <circle cx="70" cy="54" r="4" fill="#2a1506" />
          <circle cx="68" cy="51" r="1.6" fill="#fff" />
          <ellipse cx="60" cy="72" rx="5" ry="6" fill="#7c2d12" stroke="#3b1f0b" strokeWidth="2.6" />
        </>
      ) : (
        <>
          <ellipse cx="49" cy="53" rx="6.8" ry="7.8" fill="#fff" stroke="#3b1f0b" strokeWidth="2.6" />
          <circle cx="50.5" cy="54" r="4" fill="#2a1506" />
          <circle cx="48.5" cy="51" r="1.6" fill="#fff" />
          <ellipse cx="71" cy="53" rx="6.8" ry="7.8" fill="#fff" stroke="#3b1f0b" strokeWidth="2.6" />
          <circle cx="72.5" cy="54" r="4" fill="#2a1506" />
          <circle cx="70.5" cy="51" r="1.6" fill="#fff" />
          {!isCacato || mood === 'mischief' ? (
            <>
              <line x1="42" y1="43" x2="54" y2="46" stroke="#3b1f0b" strokeWidth="3" strokeLinecap="round" />
              <line x1="78" y1="43" x2="66" y2="46" stroke="#3b1f0b" strokeWidth="3" strokeLinecap="round" />
              <path d="M51 70 Q62 77 71 67" fill="none" stroke="#3b1f0b" strokeWidth="3.2" strokeLinecap="round" />
            </>
          ) : (
            <path d="M50 69 Q60 79 70 69" fill="none" stroke="#3b1f0b" strokeWidth="3.2" strokeLinecap="round" />
          )}
        </>
      )}

      {/* Hat (only Cacato wears unlocked hats) */}
      {isCacato && customization && renderHat(customization.hat)}

      {/* Optional Basket Preview for Customization Screen */}
      {showBasket && isCacato && (
        <g transform="translate(0, 12)">
          <path d="M28 96 L92 96 L84 122 Q60 128 36 122 Z" fill={basketCol.body} stroke="#3b1f0b" strokeWidth="3.8" strokeLinejoin="round" />
          <rect x="25" y="90" width="70" height="10" rx="5" fill={basketCol.rim} stroke="#3b1f0b" strokeWidth="3.2" />
          {customization?.basket === 'flower' && (
            <>
              <circle cx="46" cy="110" r="5" fill="#fb7185" />
              <circle cx="46" cy="110" r="2" fill="#fde047" />
              <circle cx="74" cy="110" r="5" fill="#fb7185" />
              <circle cx="74" cy="110" r="2" fill="#fde047" />
            </>
          )}
          {customization?.basket === 'golden' && (
            <circle cx="60" cy="110" r="5.5" fill="#fffbeb" stroke="#b45309" strokeWidth="2" />
          )}
        </g>
      )}
    </svg>
  );
};
