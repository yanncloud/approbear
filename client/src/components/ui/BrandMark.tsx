import { cn } from '@/lib/utils';

export interface BrandMarkProps {
  className?: string;
  imageClassName?: string;
  rounded?: boolean;
}

export function BrandMark({
  className,
  imageClassName,
  rounded = true,
}: BrandMarkProps) {
  return (
    <div
      className={cn(
        'overflow-hidden bg-white shadow-sm ring-1 ring-black/5',
        rounded ? 'rounded-2xl' : 'rounded-none',
        className,
      )}
    >
      <img
        src="/bear2.svg"
        alt="Approbear Bildmarke"
        className={cn('h-full w-full object-contain', imageClassName)}
      />
    </div>
  );
}
