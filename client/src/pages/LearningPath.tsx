import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Lock,
  CheckCircle2,
  Star,
  ArrowRight,
  BookOpen,
  AlertCircle,
  PlayCircle,
} from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Progress } from '@/components/ui/Progress';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { cn, formatXP, getLevelColor, getLevelLabel } from '@/lib/utils';
import type { LearningPath as LearningPathType } from '@/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getStatusBadge(status: string) {
  switch (status) {
    case 'completed':
      return (
        <Badge variant="success" size="sm" icon={<CheckCircle2 className="h-3 w-3" />}>
          Abgeschlossen
        </Badge>
      );
    case 'in_progress':
      return (
        <Badge variant="warning" size="sm" icon={<PlayCircle className="h-3 w-3" />}>
          In Bearbeitung
        </Badge>
      );
    case 'available':
      return (
        <Badge variant="info" size="sm">
          Verfügbar
        </Badge>
      );
    default:
      return (
        <Badge variant="default" size="sm" icon={<Lock className="h-3 w-3" />}>
          Gesperrt
        </Badge>
      );
  }
}

function getSpecialtyLabel(value: string) {
  return value === 'dentistry' ? 'Zahnmedizin' : 'Medizin';
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function LearningPath() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);

  const {
    data: learningPath,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['learning-path'],
    queryFn: () => api.get<LearningPathType>('/learning-path'),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoadingSpinner size="lg" label="Lernpfad wird geladen..." />
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon={<AlertCircle className="h-6 w-6" />}
        title="Fehler beim Laden"
        description="Der Lernpfad konnte nicht geladen werden. Bitte versuchen Sie es erneut."
        action={
          <Button variant="outline" onClick={() => window.location.reload()}>
            Erneut versuchen
          </Button>
        }
      />
    );
  }

  const units = learningPath?.units ?? [];
  const totalUnits = units.length;
  const completedUnits = units.filter((u) => u.status === 'completed').length;
  const overallProgress = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;

  if (totalUnits === 0) {
    return (
      <EmptyState
        icon={<BookOpen className="h-6 w-6" />}
        title="Kein Lernpfad vorhanden"
        description="Ihr persönlicher Lernpfad wurde noch nicht erstellt. Bitte schließen Sie zuerst das Onboarding ab."
        action={
          <Button onClick={() => navigate('/onboarding')}>
            Onboarding starten
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* ---- Header ---- */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-800">Dein Lernpfad</h1>
          <p className="mt-1 text-sm text-neutral-500">
            {completedUnits} von {totalUnits} Einheiten abgeschlossen
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {learningPath?.level && (
            <Badge variant="info" size="md">
              <span className={cn('font-semibold', getLevelColor(learningPath.level))}>
                {learningPath.level}
              </span>
              <span className="ml-1 text-neutral-600">
                {getLevelLabel(learningPath.level)}
              </span>
            </Badge>
          )}

          {learningPath?.specialty && (
            <Badge variant="default" size="md">
              {getSpecialtyLabel(learningPath.specialty)}
            </Badge>
          )}
        </div>
      </div>

      {/* Overall progress */}
      <Progress value={overallProgress} color="brand" size="md" showPercentage />

      {/* ---- Units Timeline ---- */}
      <div className="relative">
        {units.map((unit, index) => {
          const isLast = index === units.length - 1;
          const isLocked = unit.status === 'locked';
          const isCompleted = unit.status === 'completed';
          const isInProgress = unit.status === 'in_progress';

          const totalChallenges = unit.challenges.length;
          const completedChallenges = unit.challenges.filter(
            (c) => c.status === 'completed',
          ).length;
          const unitProgress =
            totalChallenges > 0
              ? Math.round((completedChallenges / totalChallenges) * 100)
              : 0;

          return (
            <div key={unit.id} className="relative flex gap-4 sm:gap-6">
              {/* Timeline indicator */}
              <div className="flex flex-col items-center">
                {/* Circle */}
                <div
                  className={cn(
                    'relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold transition-colors',
                    isCompleted
                      ? 'border-success-500 bg-success-500 text-white'
                      : isInProgress
                        ? 'border-brand-500 bg-brand-500 text-white'
                        : !isLocked
                          ? 'border-brand-300 bg-white text-brand-600'
                          : 'border-neutral-200 bg-neutral-100 text-neutral-400',
                  )}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : isLocked ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    unit.order
                  )}
                </div>

                {/* Connector line */}
                {!isLast && (
                  <div
                    className={cn(
                      'w-0.5 flex-1',
                      isCompleted ? 'bg-success-300' : 'bg-neutral-200',
                    )}
                  />
                )}
              </div>

              {/* Unit Card */}
              <div className={cn('mb-6 flex-1 pb-2', isLast && 'mb-0')}>
                <Card
                  variant={isInProgress ? 'elevated' : 'default'}
                  padding="md"
                  className={cn(
                    'transition-all',
                    isLocked && 'opacity-60',
                    isInProgress && 'ring-2 ring-brand-100',
                    isCompleted && 'border-success-200',
                    !isLocked && 'cursor-pointer hover:shadow-md',
                  )}
                  onClick={() => {
                    if (!isLocked) navigate(`/learning-path/${unit.id}`);
                  }}
                >
                  {/* Card header */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {getStatusBadge(unit.status)}
                        <Badge variant="xp" size="sm" icon={<Star className="h-3 w-3" />}>
                          {unit.xpReward} XP
                        </Badge>
                      </div>

                      <h3 className={cn(
                        'mt-2 text-base font-semibold',
                        isLocked ? 'text-neutral-400' : 'text-neutral-800',
                      )}>
                        {unit.title}
                      </h3>

                      <p className={cn(
                        'mt-1 text-sm',
                        isLocked ? 'text-neutral-300' : 'text-neutral-500',
                      )}>
                        {unit.description}
                      </p>

                      {unit.objective && !isLocked && (
                        <p className="mt-1 text-xs text-neutral-400 italic">
                          Ziel: {unit.objective}
                        </p>
                      )}
                    </div>

                    {!isLocked && (
                      <ArrowRight className="hidden h-5 w-5 shrink-0 text-neutral-400 sm:block" />
                    )}
                  </div>

                  {/* Progress bar */}
                  {!isLocked && totalChallenges > 0 && (
                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between text-xs text-neutral-500">
                        <span>
                          {completedChallenges} / {totalChallenges} Challenges
                        </span>
                        <span>{unitProgress}%</span>
                      </div>
                      <Progress
                        value={unitProgress}
                        color={isCompleted ? 'success' : 'brand'}
                        size="sm"
                      />
                    </div>
                  )}
                </Card>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
