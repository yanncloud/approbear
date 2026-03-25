import { useNavigate, useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Lock,
  CheckCircle2,
  Star,
  ArrowRight,
  Mic,
  CheckCircle,
  TextCursorInput,
  Layers,
  ClipboardCheck,
  AlertCircle,
  BookOpen,
  PlayCircle,
  Gauge,
} from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Progress } from '@/components/ui/Progress';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { api } from '@/lib/api';
import { cn, getChallengeTypeLabel } from '@/lib/utils';
import type { Unit } from '@/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getChallengeTypeIcon(type: string) {
  switch (type) {
    case 'ai_speaking':
      return <Mic className="h-4 w-4" />;
    case 'multiple_choice':
      return <CheckCircle className="h-4 w-4" />;
    case 'cloze':
      return <TextCursorInput className="h-4 w-4" />;
    default:
      return <Layers className="h-4 w-4" />;
  }
}

function getDifficultyLabel(difficulty: string): string {
  const labels: Record<string, string> = {
    easy: 'Leicht',
    medium: 'Mittel',
    hard: 'Schwer',
  };
  return labels[difficulty] || difficulty;
}

function getDifficultyBadgeVariant(difficulty: string): 'success' | 'warning' | 'error' {
  switch (difficulty) {
    case 'easy':
      return 'success';
    case 'hard':
      return 'error';
    default:
      return 'warning';
  }
}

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

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function UnitDetail() {
  const navigate = useNavigate();
  const { unitId } = useParams<{ unitId: string }>();

  const {
    data: unit,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['unit', unitId],
    queryFn: () => api.get<Unit>(`/learning-path/unit/${unitId}`),
    enabled: !!unitId,
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoadingSpinner size="lg" label="Einheit wird geladen..." />
      </div>
    );
  }

  if (error || !unit) {
    return (
      <EmptyState
        icon={<AlertCircle className="h-6 w-6" />}
        title="Einheit nicht gefunden"
        description="Die angeforderte Einheit konnte nicht geladen werden."
        action={
          <Button variant="outline" onClick={() => navigate('/learning-path')}>
            Zurück zum Lernpfad
          </Button>
        }
      />
    );
  }

  const challenges = unit.challenges ?? [];
  const totalChallenges = challenges.length;
  const completedChallenges = challenges.filter((c) => c.status === 'completed').length;
  const unitProgress =
    totalChallenges > 0
      ? Math.round((completedChallenges / totalChallenges) * 100)
      : 0;

  const allChallengesCompleted = totalChallenges > 0 && completedChallenges === totalChallenges;
  const simulatedTest = unit.simulatedTest;
  const testAvailable = allChallengesCompleted || !!(simulatedTest && simulatedTest.status !== 'locked');

  return (
    <div className="space-y-6">
      {/* ---- Back Link ---- */}
      <Link
        to="/learning-path"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 transition-colors hover:text-neutral-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Zurück zum Lernpfad
      </Link>

      {/* ---- Header ---- */}
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-600">
            {unit.order}
          </div>
          {getStatusBadge(unit.status)}
          <Badge variant="xp" size="sm" icon={<Star className="h-3 w-3" />}>
            {unit.xpReward} XP
          </Badge>
        </div>

        <h1 className="mt-3 text-2xl font-bold text-neutral-800">{unit.title}</h1>
        <p className="mt-1 text-sm text-neutral-500">{unit.description}</p>

        {unit.objective && (
          <p className="mt-2 text-sm text-neutral-400 italic">
            Ziel: {unit.objective}
          </p>
        )}
      </div>

      {/* ---- Unit Progress ---- */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-sm">
          <span className="font-medium text-neutral-700">Einheitsfortschritt</span>
          <span className="font-medium text-neutral-600">
            {completedChallenges} / {totalChallenges} Challenges
          </span>
        </div>
        <Progress
          value={unitProgress}
          color={allChallengesCompleted ? 'success' : 'brand'}
          size="md"
        />
      </div>

      {/* ---- Challenges List ---- */}
      {challenges.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="Keine Challenges vorhanden"
          description="Diese Einheit enthält noch keine Challenges."
        />
      ) : (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-neutral-800">Challenges</h2>

          {challenges.map((challenge) => {
            const isLocked = challenge.status === 'locked';
            const isCompleted = challenge.status === 'completed';

            return (
              <Card
                key={challenge.id}
                variant="default"
                padding="md"
                className={cn(
                  'transition-all',
                  isLocked && 'opacity-60',
                  !isLocked && 'cursor-pointer hover:shadow-md',
                  isCompleted && 'border-success-200',
                )}
                onClick={() => {
                  if (!isLocked) navigate(`/challenge/${challenge.id}`);
                }}
              >
                <div className="flex items-start gap-4">
                  {/* Order number / status icon */}
                  <div
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold',
                      isCompleted
                        ? 'bg-success-50 text-success-600'
                        : isLocked
                          ? 'bg-neutral-100 text-neutral-400'
                          : 'bg-brand-50 text-brand-600',
                    )}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : isLocked ? (
                      <Lock className="h-4 w-4" />
                    ) : (
                      challenge.order
                    )}
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="default"
                        size="sm"
                        icon={getChallengeTypeIcon(challenge.type)}
                      >
                        {getChallengeTypeLabel(challenge.type)}
                      </Badge>
                      <Badge
                        variant={getDifficultyBadgeVariant(challenge.difficulty)}
                        size="sm"
                        icon={<Gauge className="h-3 w-3" />}
                      >
                        {getDifficultyLabel(challenge.difficulty)}
                      </Badge>
                      {getStatusBadge(challenge.status)}
                    </div>

                    <h3 className={cn(
                      'mt-2 text-sm font-semibold',
                      isLocked ? 'text-neutral-400' : 'text-neutral-800',
                    )}>
                      {challenge.title}
                    </h3>

                    <p className={cn(
                      'mt-0.5 text-xs',
                      isLocked ? 'text-neutral-300' : 'text-neutral-500',
                    )}>
                      {challenge.description}
                    </p>
                  </div>

                  {/* XP + Arrow */}
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <Badge variant="xp" size="sm" icon={<Star className="h-3 w-3" />}>
                      {challenge.xpReward} XP
                    </Badge>
                    {!isLocked && (
                      <ArrowRight className="h-4 w-4 text-neutral-400" />
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ---- Simulated Test Card ---- */}
      {(simulatedTest || allChallengesCompleted) && (
        <Card
          variant="elevated"
          padding="md"
          className={cn(
            'border-2',
            testAvailable
              ? 'border-brand-200 bg-brand-50/30'
              : 'border-neutral-200 opacity-75',
          )}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div
                className={cn(
                  'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl',
                  testAvailable ? 'bg-brand-100' : 'bg-neutral-100',
                )}
              >
                <ClipboardCheck
                  className={cn(
                    'h-6 w-6',
                    testAvailable ? 'text-brand-500' : 'text-neutral-400',
                  )}
                />
              </div>

              <div>
                <h3
                  className={cn(
                    'text-base font-semibold',
                    testAvailable ? 'text-neutral-800' : 'text-neutral-400',
                  )}
                >
                  {simulatedTest?.title || 'Simulierter Test'}
                </h3>
                <p
                  className={cn(
                    'mt-0.5 text-sm',
                    testAvailable ? 'text-neutral-500' : 'text-neutral-300',
                  )}
                >
                  {simulatedTest?.description ||
                    'Testen Sie Ihr Wissen aus dieser Einheit unter Prüfungsbedingungen.'}
                </p>
                {simulatedTest?.duration && testAvailable && (
                  <p className="mt-1 text-xs text-neutral-400">
                    Dauer: ca. {simulatedTest?.duration} Minuten
                  </p>
                )}

                {!testAvailable && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-neutral-400">
                    <Lock className="h-3 w-3" />
                    Schließen Sie alle Challenges ab, um den Test freizuschalten.
                  </p>
                )}
              </div>
            </div>

            {testAvailable && (
              <Button
                iconRight={<ArrowRight className="h-4 w-4" />}
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/simulated-test?unitId=${unit.id}`);
                }}
                className="shrink-0"
              >
                Simulierten Test starten
              </Button>
            )}
          </div>

          {simulatedTest?.status === 'completed' && (
            <div className="mt-4 flex items-center gap-2 rounded-lg bg-success-50 px-3 py-2 text-sm text-success-600">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Test bereits bestanden
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
