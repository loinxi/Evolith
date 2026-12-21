type BrandMarkProps = {
  size?: number;
  className?: string;
};

/** Two channels on one bridge: structure in azure, sparse vision in coral. */
export function BrandMark({ size = 28, className = '' }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="5.5" y="6.5" width="5.5" height="19" rx="2.75" fill="#2a63ff" />
      <rect x="21" y="6.5" width="5.5" height="19" rx="2.75" fill="#ff7847" />
      <path
        d="M11 16h9.5"
        stroke="#0b1f3a"
        strokeOpacity="0.55"
        strokeWidth="1.7"
        strokeDasharray="2 3.2"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="1.6" fill="#0b1f3a" />
    </svg>
  );
}
