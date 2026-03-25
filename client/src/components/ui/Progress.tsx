import { type HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const colorVariants = {
  brand: 'bg-brand-500',
  success: 'bg-success-500',
  warning: 'bg-warning-500',
} as const;

const trackColors = {
  brand: 'bg-brand-100',
  success: 'bg-success-50',
  warning: 'bg-warning-50',
} as const;

const sizeVariants = {
  sm: 'h-1.5',
  md: 'h-2.5',
  lg: 'h-4',
} as const;

export interface ProgressProps extends HTMLAttributes<HTMLDivElement> {
  /** Value between 0 and 100 */
  value: number;
  color?: keyof typeof colorVariants;
  size?: keyof typeof sizeVariants;
  showPercentage?: boolean;
}

export function Progress({
  className,
  value,
  color = 'brand',
  size = 'md',
  showPercentage = false,
  ...props
}: ProgressProps) {
  const clamped = Math.min(100, Math.max(0, value));

  return (
    <div className={cn('w-full', className)} {...props}>
      {showPercentage && (
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-sm font-medium text-neutral-700">Fortschritt</span>
          <span className="text-sm font-medium text-neutral-600">
            {Math.round(clamped)}%
          </span>
        </div>
      )}
      <div
        className={cn(
          'w-full overflow-hidden rounded-full',
          trackColors[color],
          sizeVariants[size],
        )}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500 ease-out',
            colorVariants[color],
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
