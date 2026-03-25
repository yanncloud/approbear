import { useState } from 'react';
import {
  CheckCircle,
  AlertTriangle,
  XCircle,
  ChevronDown,
  ChevronUp,
  Lightbulb,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const typeConfig = {
  success: {
    icon: CheckCircle,
    bg: 'bg-success-50',
    border: 'border-success-500',
    iconColor: 'text-success-500',
    scoreColor: 'text-success-600',
    label: 'Ausgezeichnet',
  },
  warning: {
    icon: AlertTriangle,
    bg: 'bg-warning-50',
    border: 'border-warning-500',
    iconColor: 'text-warning-500',
    scoreColor: 'text-warning-600',
    label: 'Verbesserungsbedarf',
  },
  error: {
    icon: XCircle,
    bg: 'bg-error-50',
    border: 'border-error-500',
    iconColor: 'text-error-500',
    scoreColor: 'text-error-600',
    label: 'Nicht bestanden',
  },
} as const;

export interface FeedbackPanelProps {
  /** Score between 0 and 1 */
  score: number;
  feedback: string;
  tips?: string[];
  type: keyof typeof typeConfig;
  className?: string;
}

export function FeedbackPanel({
  score,
  feedback,
  tips = [],
  type,
  className,
}: FeedbackPanelProps) {
  const [tipsExpanded, setTipsExpanded] = useState(false);
  const config = typeConfig[type];
  const Icon = config.icon;
  const percentage = Math.round(score * 100);

  return (
    <div
      className={cn(
        'rounded-xl border-l-4 p-5',
        config.bg,
        config.border,
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', config.iconColor)} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-base font-semibold text-neutral-800">
              {config.label}
            </h3>
            <span className={cn('text-lg font-bold', config.scoreColor)}>
              {percentage}%
            </span>
          </div>

          {/* Score bar */}
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/60">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-700 ease-out',
                type === 'success' && 'bg-success-500',
                type === 'warning' && 'bg-warning-500',
                type === 'error' && 'bg-error-500',
              )}
              style={{ width: `${percentage}%` }}
            />
          </div>

          {/* Feedback text */}
          <p className="mt-3 text-sm leading-relaxed text-neutral-700">
            {feedback}
          </p>
        </div>
      </div>

      {/* Tips section */}
      {tips.length > 0 && (
        <div className="mt-4">
          <button
            onClick={() => setTipsExpanded(!tipsExpanded)}
            className="flex w-full items-center gap-2 text-sm font-medium text-neutral-600 hover:text-neutral-800 transition-colors"
          >
            <Lightbulb className="h-4 w-4" />
            Tipps zur Verbesserung ({tips.length})
            {tipsExpanded ? (
              <ChevronUp className="ml-auto h-4 w-4" />
            ) : (
              <ChevronDown className="ml-auto h-4 w-4" />
            )}
          </button>

          {tipsExpanded && (
            <ul className="mt-3 space-y-2">
              {tips.map((tip, index) => (
                <li
                  key={index}
                  className="flex items-start gap-2 text-sm text-neutral-700"
                >
                  <span className="mt-1.5 block h-1.5 w-1.5 shrink-0 rounded-full bg-neutral-400" />
                  {tip}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
