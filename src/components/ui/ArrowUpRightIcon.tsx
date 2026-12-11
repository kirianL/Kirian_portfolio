interface ArrowUpRightIconProps {
  className?: string;
  strokeWidth?: string | number;
}

export default function ArrowUpRightIcon({
  className,
  strokeWidth = "2",
}: ArrowUpRightIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 17L17 7M7 7h10v10" />
    </svg>
  );
}
