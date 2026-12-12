import React from 'react';

interface PompNetBrandProps {
  brandName?: string;
  size?: 'sm' | 'md' | 'lg';
  showEcg?: boolean;
}

export const PompNetBrand: React.FC<PompNetBrandProps> = ({
  brandName = 'Pomp Net Mohammad',
  size = 'md',
  showEcg = true,
}) => {
  const dimensions =
    size === 'lg'
      ? {
          box: 'w-12 h-12',
          heart: 'w-6 h-6',
          title: 'text-2xl sm:text-3xl font-extrabold tracking-tight',
          ecgWidth: 112,
        }
      : size === 'sm'
        ? {
            box: 'w-8 h-8',
            heart: 'w-4 h-4',
            title: 'text-base font-bold tracking-tight',
            ecgWidth: 58,
          }
        : {
            box: 'w-10 h-10',
            heart: 'w-5 h-5',
            title: 'text-lg font-bold tracking-tight',
            ecgWidth: 76,
          };

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className={`relative ${dimensions.box} rounded-xl bg-[#190e33] border border-purple-500/35 flex items-center justify-center shrink-0 shadow-[0_0_24px_rgba(168,85,247,0.28)]`}
      >
        {/* Expanding red heartbeat pulse ring */}
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-xl border border-[#ff234b]/60 animate-heartbeat-ring pointer-events-none"
        />
        {/* Animated Red Heart */}
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={`${dimensions.heart} text-[#ff234b] animate-heartbeat drop-shadow-[0_0_10px_rgba(255,35,75,0.75)]`}
          aria-hidden="true"
        >
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      </div>

      <div className="flex flex-col min-w-0">
        <span className={`${dimensions.title} brand-gradient-text whitespace-nowrap leading-none`}>
          {brandName}
        </span>
        {showEcg && (
          <svg
            width={dimensions.ecgWidth}
            height="14"
            viewBox="0 0 120 20"
            fill="none"
            className="mt-1 overflow-visible"
            aria-hidden="true"
          >
            <path
              d="M0 11 L26 11 L33 4 L40 17 L47 2 L54 18 L60 11 L82 11 L88 7 L94 11 L120 11"
              stroke="rgba(168, 85, 247, 0.25)"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M0 11 L26 11 L33 4 L40 17 L47 2 L54 18 L60 11 L82 11 L88 7 L94 11 L120 11"
              stroke="#ff234b"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-ecg-line"
            />
          </svg>
        )}
      </div>
    </div>
  );
};
