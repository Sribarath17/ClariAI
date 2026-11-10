import React from 'react';

interface ClariAIEmblemProps {
  size?: number | string;
  className?: string;
  idSuffix?: string;
}

/**
 * ClariAI Premium Dark Theme Emblem
 * Matches the reference design:
 * - Geometric hexagon monogram in deep violet (#7C3AED) and purple (#9333EA)
 * - Refined central aperture with lavender accent (#C4B5FD)
 * - Clean, formal, no cartoon or gaming elements
 */
export const ClariAIEmblem: React.FC<ClariAIEmblemProps> = ({
  size = 40,
  className = '',
  idSuffix = '',
}) => {
  const gradId = `clari-violet-grad-${idSuffix || 'default'}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label="ClariAI Logo"
    >
      <defs>
        <linearGradient id={gradId} x1="15" y1="10" x2="85" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9333EA" />
          <stop offset="50%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
      </defs>

      {/* Rounded Hexagon Outer Shield */}
      <path
        d="M 50 10
           L 82 28.5
           Q 86 31 86 35
           L 86 65
           Q 86 69 82 71.5
           L 50 90
           Q 46 92 42 90
           L 18 71.5
           Q 14 69 14 65
           L 14 35
           Q 14 31 18 28.5
           L 50 10
           Z"
        fill={`url(#${gradId})`}
      />

      {/* Inner Stylized 'C' aperture representing document understanding & clarity */}
      <path
        d="M 66 35
           C 60 28, 44 28, 36 36
           C 28 44, 28 56, 36 64
           C 44 72, 60 72, 66 65
           L 60 59
           C 56 64, 46 64, 42 59
           C 37 54, 37 46, 42 41
           C 46 36, 56 36, 60 41
           Z"
        fill="#FFFFFF"
      />

      {/* Center Intelligence spark/dot in light lavender */}
      <circle cx="56" cy="50" r="4.5" fill="#C4B5FD" />
    </svg>
  );
};

interface ClariAILogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  showTagline?: boolean;
  className?: string;
  orientation?: 'horizontal' | 'vertical';
}

/**
 * Full ClariAI Logo with Emblem, Wordmark, and Optional Tagline
 * Uses crisp primary text (#F5F5F7) for "Clari" and rich violet (#7C3AED) for "AI"
 */
export const ClariAILogo: React.FC<ClariAILogoProps> = ({
  size = 'md',
  showText = true,
  showTagline = false,
  className = '',
  orientation = 'horizontal',
}) => {
  const iconSizes = {
    sm: 24,
    md: 32,
    lg: 48,
    xl: 64,
  };

  const textSizes = {
    sm: 'text-sm font-bold',
    md: 'text-lg font-bold',
    lg: 'text-2xl sm:text-3xl font-extrabold',
    xl: 'text-3xl sm:text-4xl font-extrabold',
  };

  const isVertical = orientation === 'vertical';

  return (
    <div
      className={`inline-flex ${
        isVertical ? 'flex-col items-center text-center' : 'items-center gap-2.5'
      } ${className}`}
    >
      <ClariAIEmblem size={iconSizes[size]} idSuffix={size} />

      {showText && (
        <div className={`flex flex-col ${isVertical ? 'items-center mt-2' : ''}`}>
          <div className="flex items-center tracking-tight leading-none">
            <span className={`text-[#F5F5F7] ${textSizes[size]}`}>Clari</span>
            <span className={`text-[#7C3AED] ml-0.5 ${textSizes[size]}`}>
              AI
            </span>
          </div>

          {showTagline && (
            <span className="text-[11px] sm:text-xs text-[#A1A1AA] font-medium tracking-wide mt-1">
              Understand Before You Agree.
            </span>
          )}
        </div>
      )}
    </div>
  );
};
