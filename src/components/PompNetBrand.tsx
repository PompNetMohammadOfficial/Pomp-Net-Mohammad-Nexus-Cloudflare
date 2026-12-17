import React, {useId} from 'react';

interface PompNetBrandProps {
  brandName?: string;
  size?: 'sm' | 'md' | 'lg';
  showEcg?: boolean;
}

export const PompNetBrand: React.FC<PompNetBrandProps> = ({
  brandName = 'POMP NET',
  size = 'md',
  showEcg = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const dimensions =
    size === 'lg'
      ? {
          box: 'w-11 h-11 rounded-xl',
          emblem: 'w-6 h-6',
          title: 'text-lg sm:text-xl font-extrabold tracking-wide',
          waveWidth: 104,
          gap: 'gap-2.5',
        }
      : size === 'sm'
        ? {
            box: 'w-7 h-7 rounded-lg',
            emblem: 'w-4 h-4',
            title: 'text-xs sm:text-[13px] font-extrabold tracking-wide',
            waveWidth: 54,
            gap: 'gap-2',
          }
        : {
            box: 'w-9 h-9 rounded-xl',
            emblem: 'w-5 h-5',
            title: 'text-sm sm:text-base font-extrabold tracking-wide',
            waveWidth: 72,
            gap: 'gap-2.5',
          };

  return (
    <div className={`inline-flex items-center ${dimensions.gap} select-none min-w-0`}>
      <div
        className={`relative ${dimensions.box} bg-[#030614]/44 border border-amber-400/55 flex items-center justify-center shrink-0 shadow-[0_0_18px_rgba(249,115,22,0.34),inset_0_1px_0_rgba(255,255,255,0.3)]`}
      >
        <span
          aria-hidden="true"
          className="absolute inset-[2px] rounded-[inherit] border border-sky-400/15 pointer-events-none"
        />
        {/* Molten Flame-Shield Emblem matching Pomp Net Crest */}
        <svg viewBox="0 0 48 48" className={`${dimensions.emblem} animate-heartbeat`} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`shield-rim-${uid}`} x1="6" y1="3" x2="42" y2="46">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
            <linearGradient id={`flame-core-${uid}`} x1="24" y1="11" x2="24" y2="34">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="52%" stopColor="#fb923c" />
              <stop offset="100%" stopColor="#ea580c" />
            </linearGradient>
          </defs>
          <path
            d="M24 3L6 10.5V23.5C6 34.4 13.7 43.3 24 46C34.3 43.3 42 34.4 42 23.5V10.5L24 3Z"
            fill="#070B16"
            stroke={`url(#shield-rim-${uid})`}
            strokeWidth="2.4"
          />
          <path
            d="M24.2 11.5C24.2 11.5 32 18.1 32 25.3C32 29.8 28.4 33.5 24 33.5C19.6 33.5 16 29.8 16 25.3C16 22 18 18.8 20.1 16.8C20.2 19.2 21.5 20.3 22.3 20.5C21.6 17.3 22.7 14 24.2 11.5Z"
            fill={`url(#flame-core-${uid})`}
          />
        </svg>
      </div>

      <div className="flex flex-col min-w-0">
        <span className={`${dimensions.title} brand-gradient-text whitespace-nowrap truncate leading-tight`}>
          {brandName}
        </span>
        {showEcg && (
          <svg
            width={dimensions.waveWidth}
            height="12"
            viewBox="0 0 140 16"
            fill="none"
            className="mt-0.5 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`wave-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="50%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#f97316" />
              </linearGradient>
            </defs>
            <path
              d="M0 9 Q 28 3, 56 9 T 112 9 L 140 9"
              stroke="rgba(245, 158, 11, 0.25)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M0 9 Q 28 3, 56 9 T 112 9 L 140 9"
              stroke={`url(#wave-grad-${uid})`}
              strokeWidth="2"
              strokeLinecap="round"
              className="animate-ecg-line"
            />
          </svg>
        )}
      </div>
    </div>
  );
};
