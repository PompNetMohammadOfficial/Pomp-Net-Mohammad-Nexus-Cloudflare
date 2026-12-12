import React, {useId} from 'react';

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
  const uid = useId().replace(/:/g, '');
  const dimensions =
    size === 'lg'
      ? {
          box: 'w-14 h-14 rounded-2xl',
          heart: 'w-7 h-7',
          title: 'text-2xl sm:text-3xl font-extrabold tracking-tight',
          ecgWidth: 132,
          gap: 'gap-3.5',
        }
      : size === 'sm'
        ? {
            box: 'w-9 h-9 rounded-xl',
            heart: 'w-4 h-4',
            title: 'text-sm sm:text-base font-extrabold tracking-tight',
            ecgWidth: 68,
            gap: 'gap-2.5',
          }
        : {
            box: 'w-11 h-11 rounded-xl',
            heart: 'w-5 h-5',
            title: 'text-lg font-extrabold tracking-tight',
            ecgWidth: 88,
            gap: 'gap-3',
          };

  return (
    <div className={`inline-flex items-center ${dimensions.gap} select-none min-w-0`}>
      <div
        className={`relative ${dimensions.box} bg-gradient-to-br from-[#231044] via-[#15092b] to-[#1a081b] border border-purple-400/35 flex items-center justify-center shrink-0 shadow-[0_0_26px_rgba(168,85,247,0.34),inset_0_1px_0_rgba(255,255,255,0.14)]`}
      >
        {/* Outer expanding crimson heartbeat halo */}
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-[inherit] border border-[#ff234b]/65 animate-heartbeat-ring pointer-events-none"
        />
        {/* Subtle inner violet corner sheen */}
        <span
          aria-hidden="true"
          className="absolute inset-[3px] rounded-[inherit] border border-purple-300/10 pointer-events-none"
        />
        {/* Animated Red Heart */}
        <svg
          viewBox="0 0 24 24"
          className={`${dimensions.heart} animate-heartbeat drop-shadow-[0_0_12px_rgba(255,35,75,0.85)]`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`heart-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ff476a" />
              <stop offset="55%" stopColor="#ff1f4b" />
              <stop offset="100%" stopColor="#be123c" />
            </linearGradient>
          </defs>
          <path
            fill={`url(#heart-grad-${uid})`}
            d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
          />
        </svg>
      </div>

      <div className="flex flex-col min-w-0">
        <span className={`${dimensions.title} brand-gradient-text whitespace-nowrap truncate leading-tight`}>
          {brandName}
        </span>
        {showEcg && (
          <svg
            width={dimensions.ecgWidth}
            height="14"
            viewBox="0 0 140 20"
            fill="none"
            className="mt-0.5 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`ecg-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#a855f7" />
                <stop offset="50%" stopColor="#ff234b" />
                <stop offset="100%" stopColor="#f43f5e" />
              </linearGradient>
            </defs>
            <path
              d="M0 11 L30 11 L37 4 L44 17 L52 2 L60 18 L66 11 L92 11 L99 6 L105 11 L140 11"
              stroke="rgba(168, 85, 247, 0.22)"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M0 11 L30 11 L37 4 L44 17 L52 2 L60 18 L66 11 L92 11 L99 6 L105 11 L140 11"
              stroke={`url(#ecg-grad-${uid})`}
              strokeWidth="1.9"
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
