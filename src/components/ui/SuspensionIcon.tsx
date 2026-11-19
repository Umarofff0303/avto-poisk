import React from 'react';

interface SuspensionIconProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
  size?: number | string;
  strokeWidth?: number;
}

/**
 * Automotive Suspension / McPherson Strut & Coil Spring ("Padveska") Icon.
 * Custom SVG crafted to represent auto spare parts (amortizator & prujina).
 */
export function SuspensionIcon({
  className = 'size-6',
  size,
  strokeWidth = 2,
  ...props
}: SuspensionIconProps) {
  const dimensionProps = size ? { width: size, height: size } : {};

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...dimensionProps}
      {...props}
    >
      {/* Top Mounting Plate / Eyelet */}
      <circle cx="12" cy="3.2" r="1.7" fill="currentColor" fillOpacity="0.2" />
      <path d="M12 4.9v2.1" />

      {/* Upper Strut Hat / Top Spring Seat */}
      <path d="M8 7h8" />

      {/* Central Damper Rod */}
      <line x1="12" y1="7" x2="12" y2="17" strokeDasharray="1 1.5" strokeOpacity="0.6" />

      {/* Helical Coil Spring (Padveska Prujinasi) */}
      <path d="M8 8.5c1.5-1 6.5-1 8 0" />
      <path d="M8 10.5c1.5-1 6.5-1 8 0" />
      <path d="M8 12.5c1.5-1 6.5-1 8 0" />
      <path d="M8 14.5c1.5-1 6.5-1 8 0" />

      {/* Lower Spring Seat / Damper Cylinder */}
      <path d="M8 16h8" />
      <rect
        x="9.5"
        y="16"
        width="5"
        height="4"
        rx="0.8"
        fill="currentColor"
        fillOpacity="0.25"
      />

      {/* Bottom Mount / Bushing */}
      <circle cx="12" cy="21.5" r="1.5" fill="currentColor" fillOpacity="0.2" />
    </svg>
  );
}
