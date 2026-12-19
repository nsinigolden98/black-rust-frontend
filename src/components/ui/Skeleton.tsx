interface SkeletonProps {
  className?: string;
  width?: string;
  height?: string;
  radius?: string;
}

export function Skeleton({
  className = '',
  width = '100%',
  height = '14px',
  radius = '8px',
}: SkeletonProps) {
  return (
    <span
      className={`black-skeleton ${className}`}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}
