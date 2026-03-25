import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Progress } from '@/components/ui/Progress';
import { Tabs } from '@/components/ui/Tabs';
import { Textarea } from '@/components/ui/Textarea';
import { api } from '@/lib/api';
import { formatXP } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import type {
  LearningPath,
  SimulatedTest,
  SimulatedTestResult,
  Unit,
} from '@/types';

function isTestReady(unit: Unit): boolean {
  return unit.challenges.length > 0 && unit.challenges.every((challenge) => challenge.status === 'completed');
}

export default function SimulatedTestPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedUnitId = searchParams.get('unitId') ?? '';
  const [test, setTest] = useState<SimulatedTest | null>(null);
  const [result, setResult] = useState<SimulatedTestResult | null>(null);
  const [dialogueResponse, setDialogueResponse] = useState('');
  const [vocabularyAnswers, setVocabularyAnswers] = useState<number[]>([]);
  const [scenarioAnswers, setScenarioAnswers] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState('dialogue');

  const currentUser = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);

  const {
    data: learningPath,
    isLoading,
  } = useQuery({
    queryKey: ['learning-path'],
    queryFn: () => api.get<LearningPath>('/learning-path'),
  });

  const availableUnits = useMemo(
    () =>
      (learningPath?.units ?? []).filter((unit) => isTestReady(unit) || unit.simulatedTest),
    [learningPath],
  );

  useEffect(() => {
    if (!selectedUnitId && availableUnits[0]) {
      setSearchParams({ unitId: availableUnits[0].id }, { replace: true });
    }
  }, [availableUnits, selectedUnitId, setSearchParams]);

  const selectedUnit = availableUnits.find((unit) => unit.id === selectedUnitId) ?? null;

  const startMutation = useMutation({
    mutationFn: (unitId: string) => api.post<SimulatedTest>('/simulated-test/start', { unitId }),
    onSuccess: (startedTest) => {
      setTest(startedTest);
      setResult(null);
      setDialogueResponse('');
      setVocabularyAnswers(
        new Array(startedTest.content.sections.vocabulary.questions.length).fill(-1),
      );
      setScenarioAnswers(
        new Array(startedTest.content.sections.clinicalScenarios.scenarios.length).fill(-1),
      );
      setActiveTab('dialogue');
    },
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      api.post<{ result: SimulatedTestResult; xpEarned: number }>('/simulated-test/submit', {
        simulatedTestId: test?.id,
        answers: {
          dialogueResponse,
          vocabularyAnswers,
          scenarioAnswers,
        },
      }),
    onSuccess: (response) => {
      setResult(response.result);
      queryClient.invalidateQueries({ queryKey: ['progress'] });
      queryClient.invalidateQueries({ queryKey: ['learning-path'] });

      if (currentUser?.profile && response.xpEarned > 0) {
        updateUser({
          ...currentUser,
          profile: {
            ...currentUser.profile,
            totalXP: currentUser.profile.totalXP + response.xpEarned,
          },
        });
      }
    },
  });

  const completedSections =
    (dialogueResponse.trim() ? 1 : 0) +
    (vocabularyAnswers.every((answer) => answer >= 0) ? 1 : 0) +
    (scenarioAnswers.every((answer) => answer >= 0) ? 1 : 0);
  const progress = Math.round((completedSections / 3) * 100);

  const handleStart = () => {
    if (!selectedUnit) return;
    startMutation.mutate(selectedUnit.id);
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoadingSpinner size="lg" label="Simulation wird vorbereitet..." />
      </div>
    );
  }

  if (availableUnits.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardCheck className="h-6 w-6" />}
        title="Noch keine Simulation verfügbar"
        description="Schließe zuerst eine Unit vollständig ab. Danach wird die passende Prüfungssimulation freigeschaltet."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-800">Simulierter Test</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Prüfungsnahe Wiederholung mit Arzt-Patienten-Dialog, Fachvokabular und klinischen Entscheidungen.
          </p>
        </div>
        {result && (
          <div className="flex items-center gap-2 rounded-full bg-amber-50 px-4 py-2 text-sm font-medium text-amber-700">
            <Sparkles className="h-4 w-4" />
            Ergebnis: {result.overallPercentage}%
          </div>
        )}
      </div>

      {!test && (
        <Card variant="elevated" padding="md">
          <CardHeader
            title="Simulation auswählen"
            description="Nur für bereits abgeschlossene oder freigeschaltete Units."
          />
          <CardContent className="space-y-4">
            <div className="grid gap-3">
              {availableUnits.map((unit) => (
                <button
                  key={unit.id}
                  onClick={() => setSearchParams({ unitId: unit.id })}
                  className={`rounded-xl border px-4 py-4 text-left transition-colors ${
                    selectedUnitId === unit.id
                      ? 'border-brand-400 bg-brand-50'
                      : 'border-neutral-200 bg-white hover:border-neutral-300'
                  }`}
                >
                  <p className="text-sm font-semibold text-neutral-800">{unit.title}</p>
                  <p className="mt-1 text-sm text-neutral-500">{unit.description}</p>
                </button>
              ))}
            </div>

            <Button
              onClick={handleStart}
              loading={startMutation.isPending}
              disabled={!selectedUnit}
              iconLeft={<ClipboardCheck className="h-4 w-4" />}
            >
              Simulation starten
            </Button>
          </CardContent>
        </Card>
      )}

      {test && !result && (
        <>
          <Card variant="default" padding="md">
            <CardHeader
              title={test.title}
              description={test.description}
              action={<span className="text-sm font-medium text-neutral-500">{test.duration} Min.</span>}
            />
            <CardContent className="space-y-4">
              <Progress value={progress} showPercentage />
              <Tabs
                tabs={[
                  { value: 'dialogue', label: 'Dialog' },
                  { value: 'vocabulary', label: 'Vokabular' },
                  { value: 'clinical', label: 'Klinische Fälle' },
                ]}
                value={activeTab}
                onChange={setActiveTab}
              />
            </CardContent>
          </Card>

          {activeTab === 'dialogue' && (
            <Card variant="default" padding="md">
              <CardHeader
                title={test.content.sections.patientDialogue.title}
                description={test.content.sections.patientDialogue.instruction}
              />
              <CardContent className="space-y-4">
                <div className="rounded-xl bg-neutral-50 p-4 text-sm text-neutral-600">
                  <p className="font-semibold text-neutral-800">
                    {test.content.sections.patientDialogue.patientProfile.name},{' '}
                    {test.content.sections.patientDialogue.patientProfile.age} Jahre
                  </p>
                  <p className="mt-1">
                    Hauptbeschwerde: {test.content.sections.patientDialogue.patientProfile.chiefComplaint}
                  </p>
                  <p className="mt-1">{test.content.sections.patientDialogue.patientProfile.history}</p>
                </div>
                <div className="space-y-2">
                  {test.content.sections.patientDialogue.dialogueTurns.map((turn, index) => (
                    <div
                      key={`${turn.speaker}-${index}`}
                      className={`rounded-xl px-4 py-3 text-sm ${
                        turn.speaker === 'patient'
                          ? 'bg-white border border-neutral-200 text-neutral-700'
                          : 'bg-brand-50 text-brand-700'
                      }`}
                    >
                      {turn.text}
                    </div>
                  ))}
                </div>
                <Textarea
                  label="Deine Antwort"
                  rows={10}
                  autoResize
                  value={dialogueResponse}
                  onChange={(event) => setDialogueResponse(event.target.value)}
                  placeholder="Fasse dein Arzt-Patienten-Gespräch als freie Antwort zusammen..."
                />
              </CardContent>
            </Card>
          )}

          {activeTab === 'vocabulary' && (
            <Card variant="default" padding="md">
              <CardHeader
                title={test.content.sections.vocabulary.title}
                description={test.content.sections.vocabulary.instruction}
              />
              <CardContent className="space-y-5">
                {test.content.sections.vocabulary.questions.map((question, questionIndex) => (
                  <div key={question.question} className="space-y-3">
                    <p className="text-sm font-semibold text-neutral-800">
                      {questionIndex + 1}. {question.question}
                    </p>
                    <div className="grid gap-2">
                      {question.options.map((option, optionIndex) => (
                        <button
                          key={option}
                          onClick={() =>
                            setVocabularyAnswers((current) =>
                              current.map((value, index) =>
                                index === questionIndex ? optionIndex : value,
                              ),
                            )
                          }
                          className={`rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                            vocabularyAnswers[questionIndex] === optionIndex
                              ? 'border-brand-400 bg-brand-50'
                              : 'border-neutral-200 bg-white hover:border-neutral-300'
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {activeTab === 'clinical' && (
            <Card variant="default" padding="md">
              <CardHeader
                title={test.content.sections.clinicalScenarios.title}
                description={test.content.sections.clinicalScenarios.instruction}
              />
              <CardContent className="space-y-5">
                {test.content.sections.clinicalScenarios.scenarios.map((scenario, scenarioIndex) => (
                  <div key={scenario.question} className="space-y-3">
                    <div className="rounded-xl bg-neutral-50 p-4">
                      <p className="text-sm text-neutral-600">{scenario.scenario}</p>
                    </div>
                    <p className="text-sm font-semibold text-neutral-800">{scenario.question}</p>
                    <div className="grid gap-2">
                      {scenario.options.map((option, optionIndex) => (
                        <button
                          key={option}
                          onClick={() =>
                            setScenarioAnswers((current) =>
                              current.map((value, index) =>
                                index === scenarioIndex ? optionIndex : value,
                              ),
                            )
                          }
                          className={`rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                            scenarioAnswers[scenarioIndex] === optionIndex
                              ? 'border-brand-400 bg-brand-50'
                              : 'border-neutral-200 bg-white hover:border-neutral-300'
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Button
            onClick={() => submitMutation.mutate()}
            loading={submitMutation.isPending}
            disabled={
              !dialogueResponse.trim() ||
              !vocabularyAnswers.every((answer) => answer >= 0) ||
              !scenarioAnswers.every((answer) => answer >= 0)
            }
            iconLeft={<Trophy className="h-4 w-4" />}
          >
            Simulation auswerten
          </Button>
        </>
      )}

      {result && (
        <div className="space-y-6">
          <Card variant="elevated" padding="md" className="border-l-4 border-l-brand-500">
            <CardHeader
              title={result.passed ? 'Simulation bestanden' : 'Simulation noch nicht bestanden'}
              description={result.feedback}
              action={
                <div className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-neutral-700">
                  {result.overallPercentage}%
                </div>
              }
            />
            <CardContent className="grid gap-3 md:grid-cols-3">
              {result.sectionScores.map((section) => (
                <div key={section.section} className="rounded-xl bg-neutral-50 p-4">
                  <p className="text-sm font-semibold text-neutral-800">{section.section}</p>
                  <p className="mt-1 text-2xl font-bold text-neutral-800">
                    {section.percentage}%
                  </p>
                  <p className="mt-1 text-sm text-neutral-500">{section.feedback}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card variant="default" padding="md">
              <CardHeader title="Schwächenbild" />
              <CardContent className="space-y-3">
                {result.weaknesses.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-xl bg-success-50 px-4 py-3 text-sm text-success-700">
                    <CheckCircle2 className="h-4 w-4" />
                    Keine kritischen Schwächen erkannt.
                  </div>
                ) : (
                  result.weaknesses.map((weakness) => (
                    <div key={weakness} className="rounded-xl border border-neutral-200 px-4 py-3 text-sm text-neutral-600">
                      {weakness}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card variant="default" padding="md">
              <CardHeader title="Empfohlene nächste Schritte" />
              <CardContent className="space-y-3">
                {result.recommendations.map((recommendation) => (
                  <div
                    key={recommendation}
                    className="rounded-xl bg-brand-50/50 px-4 py-3 text-sm text-neutral-700"
                  >
                    {recommendation}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() => setTest(null)}
              iconLeft={<ClipboardCheck className="h-4 w-4" />}
            >
              Andere Unit prüfen
            </Button>
            <Button
              onClick={handleStart}
              iconLeft={<Sparkles className="h-4 w-4" />}
            >
              Diese Simulation erneut starten
            </Button>
            {submitMutation.data && (
              <div className="flex items-center rounded-full bg-amber-50 px-4 py-2 text-sm font-medium text-amber-700">
                +{formatXP(submitMutation.data.xpEarned)} XP
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
