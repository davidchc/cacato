import React from 'react';

export const GameLogo: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      <svg
        viewBox="0 0 360 138"
        className="w-full max-w-[320px] h-auto drop-shadow-[0_6px_0_rgba(45,22,6,0.55)]"
        role="img"
        aria-label="Cacato — A Grande Chuva de Bananas"
      >
        {/* Tropical leaves behind banner */}
        <path d="M58 58 Q18 30 34 10 Q74 18 82 58 Z" fill="#2d9c5a" stroke="#1b4332" strokeWidth="4" strokeLinejoin="round" />
        <path d="M302 58 Q342 30 326 10 Q286 18 278 58 Z" fill="#40b36a" stroke="#1b4332" strokeWidth="4" strokeLinejoin="round" />

        {/* Left & Right smiling cartoon bananas */}
        <g transform="translate(46, 72) rotate(-24)">
          <path
            d="M-16 -24 C-18 14, 12 24, 24 -4 C10 10, -4 6, -10 -24 Z"
            fill="#ffd60a"
            stroke="#44220a"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <rect x="-18" y="-31" width="9" height="9" rx="2.5" fill="#5e3514" stroke="#44220a" strokeWidth="3" />
        </g>
        <g transform="translate(314, 72) rotate(24) scale(-1, 1)">
          <path
            d="M-16 -24 C-18 14, 12 24, 24 -4 C10 10, -4 6, -10 -24 Z"
            fill="#ffd60a"
            stroke="#44220a"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <rect x="-18" y="-31" width="9" height="9" rx="2.5" fill="#5e3514" stroke="#44220a" strokeWidth="3" />
        </g>

        {/* Main wordmark CACATO */}
        <defs>
          <linearGradient id="cacatoTitleGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff7ad" />
            <stop offset="52%" stopColor="#ffd42a" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
        <text
          x="180"
          y="78"
          textAnchor="middle"
          fontFamily="Fredoka, Nunito, sans-serif"
          fontSize="68"
          fontWeight="700"
          letterSpacing="1"
          fill="url(#cacatoTitleGrad)"
          stroke="#4a2409"
          strokeWidth="12"
          paintOrder="stroke fill"
          strokeLinejoin="round"
        >
          Cacato
        </text>

        {/* Wooden ribbon subtitle */}
        <rect x="44" y="88" width="272" height="36" rx="18" fill="#2d9c5a" stroke="#1b4332" strokeWidth="4.5" />
        <rect x="52" y="92" width="256" height="10" rx="5" fill="#52c47e" opacity="0.45" />
        <text
          x="180"
          y="112"
          textAnchor="middle"
          fontFamily="Fredoka, Nunito, sans-serif"
          fontSize="17.5"
          fontWeight="700"
          fill="#fffbeb"
          stroke="#143a24"
          strokeWidth="3.5"
          paintOrder="stroke fill"
        >
          A Grande Chuva de Bananas
        </text>
      </svg>
    </div>
  );
};
