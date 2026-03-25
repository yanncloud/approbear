import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Star,
  Flame,
  Trophy,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  MessageSquare,
  ClipboardCheck,
  ScanText,
  Calendar,
  Sparkles,
  Route,
  AlertCircle,
} from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Progress } from '@/components/ui/Progress';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { cn, formatXP, getLevelColor, getLevelLabel, getChallengeTypeLabel } from '@/lib/utils';
import type { ProgressSummary, LearningPath, Challenge, Unit } from '@/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(date: Date): string {
  return date.toLocaleDateString('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function findNextAction(units: Unit[]): { unit: Unit; challenge: Challenge } | null {
  for (const unit of units) {
    if (unit.status === 'locked') continue;
    for (const challenge of unit.challenges) {
      if (challenge.status === 'in_progress' || challenge.status === 'available') {
        return { unit, challenge };
      }
    }
  }
  return null;
}

function getStatusIndicatorClasses(status: string): string {
  switch (status) {
    case 'completed':
      return 'bg-success-500 border-success-500';
    case 'in_progress':
      return 'bg-brand-500 border-brand-500';
    case 'available':
      return 'bg-white border-brand-300';
    default:
      return 'bg-neutral-100 border-neutral-300';
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function Dashboard() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);

  const {
    data: progress,
    isLoading: progressLoading,
    error: progressError,
  } = useQuery({
    queryKey: ['progress'],
    queryFn: () => api.get<ProgressSummary>('/progress'),
  });

  const {
    data: learningPath,
    isLoading: pathLoading,
    error: pathError,
  } = useQuery({
    queryKey: ['learning-path'],
    queryFn: () => api.get<LearningPath>('/learning-path'),
  });

  const isLoading = progressLoading || pathLoading;
  const hasError = progressError || pathError;

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoadingSpinner size="lg" label="Dashboard wird geladen..." />
      </div>
    );
  }

  if (hasError) {
    return (
      <EmptyState
        icon={<AlertCircle className="h-6 w-6" />}
        title="Fehler beim Laden"
        description="Das Dashboard konnte nicht geladen werden. Bitte versuchen Sie es erneut."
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
  const nextAction = findNextAction(units);

  return (
    <div className="space-y-6">
      {/* ---- Top Section: Greeting ---- */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-800">
            Hallo, {user?.firstName ?? 'Lernende/r'}!
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-neutral-500">
            <Calendar className="h-3.5 w-3.5" />
            {formatDate(new Date())}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {progress?.currentLevel && (
            <Badge variant="info" size="md">
              <span className={cn('font-semibold', getLevelColor(progress.currentLevel))}>
                {progress.currentLevel}
              </span>
              <span className="ml-1 text-neutral-600">
                {getLevelLabel(progress.currentLevel)}
              </span>
            </Badge>
          )}

          <Badge variant="xp" size="md" icon={<Star className="h-3.5 w-3.5" />}>
            {formatXP(progress?.totalXP ?? 0)} XP
          </Badge>

          {(progress?.currentStreak ?? 0) > 0 && (
            <Badge variant="warning" size="md" icon={<Flame className="h-3.5 w-3.5" />}>
              {progress!.currentStreak} Tage
            </Badge>
          )}
        </div>
      </div>

      {/* ---- Progress Overview Card ---- */}
      <Card variant="elevated" padding="md">
        <CardHeader
          title="Fortschrittsübersicht"
          description={`${completedUnits} von ${totalUnits} Einheiten abgeschlossen`}
        />
        <CardContent>
          <Progress value={overallProgress} color="brand" size="lg" showPercentage />

          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-lg bg-neutral-50 p-3 text-center">
              <div className="flex items-center justify-center gap-1.5 text-neutral-500">
                <CheckCircle2 className="h-4 w-4" />
                <span className="text-xs font-medium">Challenges</span>
              </div>
              <p className="mt-1 text-xl font-bold text-neutral-800">
                {progress?.completedChallenges ?? 0}
              </p>
              <p className="text-xs text-neutral-400">Abgeschlossen</p>
            </div>

            <div className="rounded-lg bg-neutral-50 p-3 text-center">
              <div className="flex items-center justify-center gap-1.5 text-neutral-500">
                <Star className="h-4 w-4" />
                <span className="text-xs font-medium">XP Gesamt</span>
              </div>
              <p className="mt-1 text-xl font-bold text-neutral-800">
                {formatXP(progress?.totalXP ?? 0)}
              </p>
              <p className="text-xs text-neutral-400">Erfahrungspunkte</p>
            </div>

            <div className="rounded-lg bg-neutral-50 p-3 text-center">
              <div className="flex items-center justify-center gap-1.5 text-neutral-500">
                <Trophy className="h-4 w-4" />
                <span className="text-xs font-medium">Level</span>
              </div>
              <p className={cn('mt-1 text-xl font-bold', getLevelColor(progress?.currentLevel ?? ''))}>
                {progress?.currentLevel ?? '-'}
              </p>
              <p className="text-xs text-neutral-400">Aktuelles Level</p>
            </div>

            <div className="rounded-lg bg-neutral-50 p-3 text-center">
              <div className="flex items-center justify-center gap-1.5 text-neutral-500">
                <Flame className="h-4 w-4" />
                <span className="text-xs font-medium">Streak</span>
              </div>
              <p className="mt-1 text-xl font-bold text-neutral-800">
                {progress?.currentStreak ?? 0}
              </p>
              <p className="text-xs text-neutral-400">Lerntage in Folge</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ---- Next Action Card ---- */}
      {nextAction ? (
        <Card
          variant="elevated"
          padding="md"
          className="border-l-4 border-l-brand-500"
        >
          <CardHeader
            title="Weiter lernen"
            description={`Einheit ${nextAction.unit.order}: ${nextAction.unit.title}`}
            action={
              <Badge variant={nextAction.challenge.status === 'in_progress' ? 'warning' : 'info'} size="sm">
                {nextAction.challenge.status === 'in_progress' ? 'In Bearbeitung' : 'Verfügbar'}
              </Badge>
            }
          />
          <CardContent>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Badge variant="default" size="sm">
                    {getChallengeTypeLabel(nextAction.challenge.type)}
                  </Badge>
                  <Badge variant="xp" size="sm" icon={<Star className="h-3 w-3" />}>
                    {nextAction.challenge.xpReward} XP
                  </Badge>
                </div>
                <h4 className="mt-2 text-base font-semibold text-neutral-800">
                  {nextAction.challenge.title}
                </h4>
                <p className="mt-1 text-sm text-neutral-500">
                  {nextAction.challenge.description}
                </p>
              </div>
              <Button
                iconRight={<ArrowRight className="h-4 w-4" />}
                onClick={() => navigate(`/challenge/${nextAction.challenge.id}`)}
                className="shrink-0"
              >
                Weiter lernen
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : totalUnits > 0 ? (
        <Card variant="elevated" padding="md" className="border-l-4 border-l-success-500">
          <div className="flex flex-col items-center py-4 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success-50">
              <Sparkles className="h-6 w-6 text-success-500" />
            </div>
            <h3 className="mt-3 text-lg font-semibold text-neutral-800">
              Großartig! Alle Challenges abgeschlossen!
            </h3>
            <p className="mt-1 max-w-md text-sm text-neutral-500">
              Sie haben alle verfügbaren Challenges in Ihrem Lernpfad gemeistert. Schauen Sie
              regelmäßig vorbei - neue Inhalte werden laufend hinzugefügt.
            </p>
          </div>
        </Card>
      ) : null}

      {/* ---- Learning Path Preview ---- */}
      {units.length > 0 && (
        <Card variant="default" padding="md">
          <CardHeader
            title="Dein Lernpfad"
            action={
              <Link
                to="/learning-path"
                className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700 transition-colors"
              >
                Alle anzeigen
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <CardContent>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {units.map((unit) => (
                <button
                  key={unit.id}
                  onClick={() => {
                    if (unit.status !== 'locked') {
                      navigate(`/learning-path/${unit.id}`);
                    }
                  }}
                  disabled={unit.status === 'locked'}
                  className={cn(
                    'flex min-w-[140px] shrink-0 flex-col items-center gap-2 rounded-lg border p-3 transition-colors',
                    unit.status === 'locked'
                      ? 'cursor-not-allowed border-neutral-100 bg-neutral-50 opacity-60'
                      : unit.status === 'completed'
                        ? 'border-success-200 bg-success-50/50 hover:border-success-300'
                        : unit.status === 'in_progress'
                          ? 'border-brand-200 bg-brand-50/50 hover:border-brand-300'
                          : 'border-neutral-200 bg-white hover:border-neutral-300',
                  )}
                >
                  <div
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold text-white',
                      getStatusIndicatorClasses(unit.status),
                    )}
                  >
                    {unit.status === 'completed' ? (
                      <CheckCircle2 className="h-4 w-4 text-white" />
                    ) : (
                      <span className={unit.status === 'locked' ? 'text-neutral-400' : 'text-white'}>
                        {unit.order}
                      </span>
                    )}
                  </div>
                  <span className={cn(
                    'text-center text-xs font-medium',
                    unit.status === 'locked' ? 'text-neutral-400' : 'text-neutral-700',
                  )}>
                    {unit.title}
                  </span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ---- Quick Actions Row ---- */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card
          variant="outlined"
          padding="md"
          className="cursor-pointer transition-shadow hover:shadow-md"
          onClick={() => navigate('/companion')}
        >
          <div className="flex flex-col items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50">
              <MessageSquare className="h-6 w-6 text-brand-500" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-neutral-800">
              Frag den Companion
            </h3>
            <p className="mt-1 text-xs text-neutral-500">
              Stelle Fragen zu Fachbegriffen, Grammatik oder medizinischen Szenarien.
            </p>
          </div>
        </Card>

        <Card
          variant="outlined"
          padding="md"
          className="cursor-pointer transition-shadow hover:shadow-md"
          onClick={() => navigate('/simulated-test')}
        >
          <div className="flex flex-col items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-warning-50">
              <ClipboardCheck className="h-6 w-6 text-warning-500" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-neutral-800">
              Simulierter Test
            </h3>
            <p className="mt-1 text-xs text-neutral-500">
              Teste dein Wissen unter realistischen Prüfungsbedingungen.
            </p>
          </div>
        </Card>

        <Card
          variant="outlined"
          padding="md"
          className="cursor-pointer transition-shadow hover:shadow-md"
          onClick={() => navigate('/scanner')}
        >
          <div className="flex flex-col items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-success-50">
              <ScanText className="h-6 w-6 text-success-500" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-neutral-800">
              Text Scanner
            </h3>
            <p className="mt-1 text-xs text-neutral-500">
              Scanne medizinische Texte und erhalte Erklärungen und Übersetzungen.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
