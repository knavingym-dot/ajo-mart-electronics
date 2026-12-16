import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  onDark?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  compact = false,
  onDark = true,
}) => {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {/* Geometric AM Monogram Emblem */}
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ring-1 ${
          onDark
            ? 'bg-gradient-to-br from-[#059669] to-[#047857] ring-amber-200/45'
            : 'bg-gradient-to-br from-[#064E3B] to-[#059669] ring-amber-400/45'
        }`}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <polygon
            points="16,2.2 28.6,9.2 28.6,22.8 16,29.8 3.4,22.8 3.4,9.2"
            stroke="#FDE68A"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          {/* Geometric A */}
          <path
            d="M6.5 22L10.75 10L15 22"
            stroke="#FFFFFF"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8.1 17.8H13.4"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {/* Geometric M */}
          <path
            d="M17.2 22V10L21.35 16.5L25.5 10V22"
            stroke="#FDE68A"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`text-xl font-extrabold tracking-tight ${
            onDark ? 'text-white' : 'text-[#064E3B]'
          }`}
        >
          Ajo{' '}
          <span className={onDark ? 'text-[#FDE68A]' : 'text-[#059669]'}>
            Mart
          </span>
        </span>
        {!compact && (
          <span
            className={`mt-0.5 text-[10px] font-semibold tracking-wider uppercase ${
              onDark ? 'text-amber-100/85' : 'text-amber-900/70'
            }`}
          >
            Electronics &amp; Appliances
          </span>
        )}
      </span>
    </span>
  );
};
