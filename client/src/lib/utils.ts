import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatXP(xp: number): string {
  if (xp >= 1000) return `${(xp / 1000).toFixed(1)}k`;
  return xp.toString();
}

export function getLevelColor(level: string): string {
  const colors: Record<string, string> = {
    A1: 'text-error-500',
    A2: 'text-warning-500',
    B1: 'text-warning-600',
    B2: 'text-brand-500',
    C1: 'text-success-500',
    C2: 'text-success-600',
  };
  return colors[level] || 'text-neutral-500';
}

export function getLevelLabel(level: string): string {
  const labels: Record<string, string> = {
    A1: 'Anfänger',
    A2: 'Grundlagen',
    B1: 'Mittelstufe',
    B2: 'Fortgeschritten',
    C1: 'Fachkompetent',
    C2: 'Muttersprachennah',
  };
  return labels[level] || level;
}

export function getChallengeTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    ai_speaking: 'Sprechübung',
    multiple_choice: 'Multiple Choice',
    cloze: 'Lückentext',
    mixed: 'Gemischt',
  };
  return labels[type] || type;
}

export function getChallengeTypeIcon(type: string): string {
  const icons: Record<string, string> = {
    ai_speaking: 'mic',
    multiple_choice: 'check-circle',
    cloze: 'text-cursor',
    mixed: 'layers',
  };
  return icons[type] || 'circle';
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    locked: 'bg-neutral-200 text-neutral-400',
    available: 'bg-brand-100 text-brand-600',
    in_progress: 'bg-warning-50 text-warning-600',
    completed: 'bg-success-50 text-success-600',
  };
  return colors[status] || 'bg-neutral-100 text-neutral-500';
}
