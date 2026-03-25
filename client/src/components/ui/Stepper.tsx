import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface StepperProps {
  steps: string[];
  currentStep: number;
  className?: string;
}

export function Stepper({ steps, currentStep, className }: StepperProps) {
  return (
    <div className={cn('w-full', className)}>
      <div className="flex items-center">
        {steps.map((label, index) => {
          const isCompleted = index < currentStep;
          const isActive = index === currentStep;
          const isUpcoming = index > currentStep;
          const isLast = index === steps.length - 1;

          return (
            <div
              key={label}
              className={cn('flex items-center', !isLast && 'flex-1')}
            >
              {/* Step circle */}
              <div className="flex flex-col items-center">
                <div
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-medium transition-colors',
                    isCompleted && 'bg-brand-500 text-white',
                    isActive && 'border-2 border-brand-500 bg-white text-brand-600',
                    isUpcoming && 'border-2 border-neutral-300 bg-white text-neutral-400',
                  )}
                >
                  {isCompleted ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    index + 1
                  )}
                </div>
                <span
                  className={cn(
                    'mt-2 text-xs font-medium whitespace-nowrap',
                    isCompleted && 'text-brand-600',
                    isActive && 'text-brand-600',
                    isUpcoming && 'text-neutral-400',
                  )}
                >
                  {label}
                </span>
              </div>

              {/* Connecting line */}
              {!isLast && (
                <div
                  className={cn(
                    'mx-2 h-0.5 flex-1 rounded-full transition-colors',
                    isCompleted ? 'bg-brand-500' : 'bg-neutral-200',
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
