import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false }) => {
  return (
    <div className="ts-brand">
      <div className="ts-logo-mark" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path
            d="M4 8V5.5C4 4.67 4.67 4 5.5 4H8M16 4H18.5C19.33 4 20 4.67 20 5.5V8M20 16V18.5C20 19.33 19.33 20 18.5 20H16M8 20H5.5C4.67 20 4 19.33 4 18.5V16"
            stroke="#22d3ee"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="12" cy="10" r="3" stroke="#a5b4fc" strokeWidth="1.8" />
          <path
            d="M7.5 17.5C8.3 15.1 10 14 12 14C14 14 15.7 15.1 16.5 17.5"
            stroke="#22d3ee"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {!compact && (
        <div className="ts-brand-text">
          <span className="ts-brand-name">TraceSight</span>
          <span className="ts-brand-sub">AI Missing Person ID</span>
        </div>
      )}
    </div>
  );
};