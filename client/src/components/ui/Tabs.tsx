import { type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface Tab {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  tabs: Tab[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function Tabs({ tabs, value, onChange, className }: TabsProps) {
  return (
    <div
      className={cn(
        'flex gap-1 rounded-lg bg-neutral-100 p-1',
        className,
      )}
      role="tablist"
    >
      {tabs.map((tab) => (
        <button
          key={tab.value}
          role="tab"
          aria-selected={tab.value === value}
          disabled={tab.disabled}
          onClick={() => onChange(tab.value)}
          className={cn(
            'flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1',
            tab.value === value
              ? 'bg-white text-neutral-800 shadow-sm'
              : 'text-neutral-500 hover:text-neutral-700',
            tab.disabled && 'cursor-not-allowed opacity-50',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
