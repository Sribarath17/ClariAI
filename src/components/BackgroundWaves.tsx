import React from 'react';

/**
 * BackgroundWaves — the flowing "silk" curve decoration from the ClariAI design
 * mockup. Renders two soft ribbon gradients (top-right) and a purple sweep
 * (bottom-left) purely as decoration.
 *
 * Usage: place <BackgroundWaves /> as the FIRST child of a `relative` page
 * container, and give the page's content wrapper `relative z-10` so text
 * always paints above the waves. The component itself is pointer-events-none
 * and clips its own overflow, so it never creates scrollbars.
 */
export const BackgroundWaves: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-0 overflow-hidden select-none ${className}`}
    >
      {/* Top-right flowing light/purple ribbons */}
      <svg
        className="absolute top-0 right-0 h-[760px]"
        width="1000"
        viewBox="0 0 1000 760"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMaxYMin slice"
      >
        <defs>
          <linearGradient id="clariai-wave-l1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F5F5F7" stopOpacity="0.13" />
            <stop offset="45%" stopColor="#C4B5FD" stopOpacity="0.07" />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="clariai-wave-l2" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9333EA" stopOpacity="0.16" />
            <stop offset="55%" stopColor="#7C3AED" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* Outer soft ribbon */}
        <path
          d="M320 0 C 220 170 460 260 640 380 C 820 500 780 620 1000 760 L 1000 0 Z"
          fill="url(#clariai-wave-l1)"
        />
        {/* Middle purple ribbon */}
        <path
          d="M600 0 C 500 140 720 250 870 410 C 950 495 940 620 1000 760 L 1000 0 Z"
          fill="url(#clariai-wave-l2)"
        />
        {/* Inner highlight edge */}
        <path
          d="M800 0 C 750 120 890 220 970 340 C 1020 420 1010 580 1000 760 L 1000 0 Z"
          fill="url(#clariai-wave-l1)"
          opacity="0.65"
        />
      </svg>

      {/* Bottom-left purple sweep */}
      <svg
        className="absolute bottom-0 left-0 h-[420px]"
        width="640"
        viewBox="0 0 640 420"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMinYMax slice"
      >
        <defs>
          <linearGradient id="clariai-wave-b1" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.13" />
            <stop offset="60%" stopColor="#9333EA" stopOpacity="0.05" />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 420 C 150 330 100 210 300 150 C 460 100 560 55 640 0 L 640 60 C 540 130 470 180 340 245 C 210 310 130 360 70 420 Z"
          fill="url(#clariai-wave-b1)"
        />
      </svg>
    </div>
  );
};
