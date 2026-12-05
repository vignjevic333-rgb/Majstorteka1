import React from 'react';

interface PoslomatLogoProps {
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  variant?: 'navbar' | 'footer';
}

export const PoslomatLogo: React.FC<PoslomatLogoProps> = ({
  onClick,
  variant = 'navbar',
}) => {
  const isNavbar = variant === 'navbar';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center ${
        isNavbar ? 'gap-1.5 sm:gap-2.5' : 'gap-2.5'
      } whitespace-nowrap shrink-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 rounded-md cursor-pointer`}
      aria-label="Majstorteka početna"
    >
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={isNavbar ? 'w-5 h-5 min-[400px]:w-7 min-[400px]:h-7 sm:w-8 sm:h-8 shrink-0' : 'w-8 h-8 shrink-0'}
      >
        {/* Modern architectural briefcase + geometric checkmark emblem */}
        <rect
          x="2"
          y="7"
          width="28"
          height="21"
          rx="5"
          fill={isNavbar ? '#FF7A1A' : '#EA580C'}
        />
        <path
          d="M11.5 7V5.5C11.5 4.39543 12.3954 3.5 13.5 3.5H18.5C19.6046 3.5 20.5 4.39543 20.5 5.5V7"
          stroke={isNavbar ? '#FF7A1A' : '#EA580C'}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M10.5 17.5L14.2 21.2L21.8 13.6"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`font-display font-extrabold tracking-tight ${
          isNavbar
            ? 'text-[15px] min-[400px]:text-lg sm:text-[22px] text-[#FF7A1A]'
            : 'text-xl sm:text-[22px] text-[#EA580C]'
        }`}
      >
        Majstorteka
      </span>
    </button>
  );
};
