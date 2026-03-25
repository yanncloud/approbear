import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  CheckCircle2,
  CheckSquare,
  Circle,
  Gauge,
  Layers,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Star,
  TextCursorInput,
} from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { FeedbackPanel } from '@/components/ui/FeedbackPanel';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/lib/api';
import { cn, getChallengeTypeLabel } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import type {
  Challenge as ChallengeType,
  ClozeContent,
  Feedback,
  MultipleChoiceContent,
  SpeakingContent,
  SpeakingFeedback,
} from '@/types';

type ChallengeState = 'intro' | 'active' | 'submitted' | 'feedback';

interface SubmitResponse {
  feedback: Feedback | SpeakingFeedback;
  xpEarned: number;
  attempt: { id: string; score: number };
}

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
  return {
    easy: 'Leicht',
    medium: 'Mittel',
    hard: 'Schwer',
  }[difficulty] || difficulty;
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

function getTypeInstructions(type: string): string {
  switch (type) {
    case 'ai_speaking':
      return 'Simuliere ein patientennahes Gespräch mit klarer Struktur und professioneller Sprache.';
    case 'multiple_choice':
      return 'Bearbeite alle Multiple-Choice-Fragen dieser Challenge.';
    case 'cloze':
      return 'Füllen Sie alle Lücken fachsprachlich passend aus.';
    default:
      return 'Bearbeite die Aufgabe Schritt für Schritt.';
  }
}

function getFeedbackType(score: number): 'success' | 'warning' | 'error' {
  if (score >= 0.8) return 'success';
  if (score >= 0.6) return 'warning';
  return 'error';
}

function isSpeakingFeedback(feedback: Feedback | SpeakingFeedback): feedback is SpeakingFeedback {
  return 'coveredPoints' in feedback;
}

function normalizeMultipleChoiceContent(content: MultipleChoiceContent) {
  if (Array.isArray(content.questions) && content.questions.length > 0) {
    return content.questions;
  }

  if (content.question && Array.isArray(content.options)) {
    return [
      {
        question: content.question,
        options: content.options,
        context: content.context,
      },
    ];
  }

  return [];
}

function useSpeechToText(onResult: (text: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const supported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const toggle = useCallback(() => {
    if (!supported) return;

    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) return;

    const recognition = new Recognition();
    recognition.lang = 'de-DE';
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      if (transcript) onResult(transcript);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    setIsListening(true);
    recognition.start();
  }, [onResult, supported]);

  return { isListening, supported, toggle };
}

function IntroView({ challenge, onStart }: { challenge: ChallengeType; onStart: () => void }) {
  return (
    <Card variant="elevated" padding="md">
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-neutral-800">Übersicht</h2>
          <p className="mt-2 text-sm leading-relaxed text-neutral-600">{challenge.description}</p>
        </div>

        <div className="rounded-xl bg-brand-50/60 p-4">
          <p className="text-sm font-semibold text-brand-700">Lernziel</p>
          <p className="mt-1 text-sm text-brand-600">{challenge.objective}</p>
        </div>

        <div className="rounded-xl bg-neutral-50 p-4 text-sm text-neutral-600">
          {getTypeInstructions(challenge.type)}
        </div>

        <Button fullWidth size="lg" onClick={onStart} iconRight={<ArrowRight className="h-4 w-4" />}>
          Challenge starten
        </Button>
      </div>
    </Card>
  );
}

function MultipleChoiceView({
  content,
  selectedIndices,
  onSelect,
  onSubmit,
  submitting,
}: {
  content: MultipleChoiceContent;
  selectedIndices: number[];
  onSelect: (questionIndex: number, optionIndex: number) => void;
  onSubmit: () => void;
  submitting: boolean;
}) {
  const questions = normalizeMultipleChoiceContent(content);
  const allAnswered = questions.every((_, index) => selectedIndices[index] >= 0);

  return (
    <div className="space-y-6">
      {questions.map((question, questionIndex) => (
        <div key={`${question.question}-${questionIndex}`} className="space-y-3">
          {question.context && (
            <div className="rounded-xl bg-neutral-50 p-4 text-sm text-neutral-600">
              {question.context}
            </div>
          )}
          <h2 className="text-lg font-semibold text-neutral-800">
            {questionIndex + 1}. {question.question}
          </h2>
          <div className="space-y-2">
            {question.options.map((option, optionIndex) => {
              const isSelected = selectedIndices[questionIndex] === optionIndex;
              return (
                <button
                  key={option}
                  onClick={() => onSelect(questionIndex, optionIndex)}
                  className={cn(
                    'w-full rounded-xl border px-4 py-3 text-left text-sm transition-colors',
                    isSelected
                      ? 'border-brand-400 bg-brand-50 text-brand-700'
                      : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300',
                  )}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <Button fullWidth size="lg" onClick={onSubmit} loading={submitting} disabled={!allAnswered}>
        Antworten abgeben
      </Button>
    </div>
  );
}

function ClozeView({
  content,
  answers,
  onAnswerChange,
  onSubmit,
  submitting,
}: {
  content: ClozeContent;
  answers: string[];
  onAnswerChange: (index: number, value: string) => void;
  onSubmit: () => void;
  submitting: boolean;
}) {
  const allFilled = answers.every((answer) => answer.trim().length > 0);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-neutral-200 bg-white p-5 text-sm leading-relaxed text-neutral-700">
        {content.text}
      </div>

      <div className="grid gap-3">
        {content.gaps.map((gap, index) => (
          <Input
            key={gap.id}
            label={`Lücke ${index + 1}`}
            value={answers[index] ?? ''}
            helperText={gap.hint ? `Hinweis: ${gap.hint}` : undefined}
            placeholder={gap.hint || `Antwort für Lücke ${index + 1}`}
            onChange={(event) => onAnswerChange(index, event.target.value)}
          />
        ))}
      </div>

      <Button fullWidth size="lg" onClick={onSubmit} loading={submitting} disabled={!allFilled}>
        Antwort abgeben
      </Button>
    </div>
  );
}

function SpeakingView({
  content,
  expectedPoints,
  response,
  onResponseChange,
  onSubmit,
  submitting,
}: {
  content: SpeakingContent;
  expectedPoints: string[];
  response: string;
  onResponseChange: (value: string) => void;
  onSubmit: () => void;
  submitting: boolean;
}) {
  const { isListening, supported, toggle } = useSpeechToText((text) =>
    onResponseChange(response ? `${response} ${text}` : text),
  );

  return (
    <div className="space-y-5">
      <Card variant="default" padding="md" className="border-l-4 border-l-brand-500">
        <div className="space-y-4">
          <div>
            <p className="text-sm font-semibold text-neutral-800">Szenario</p>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">{content.scenario}</p>
          </div>
          {(content.doctorTask || content.patientRole) && (
            <div className="grid gap-3 sm:grid-cols-2">
              {content.patientRole && (
                <div className="rounded-xl bg-neutral-50 p-3">
                  <p className="text-xs font-semibold uppercase text-neutral-500">Patient</p>
                  <p className="mt-1 text-sm text-neutral-700">{content.patientRole}</p>
                </div>
              )}
              {content.doctorTask && (
                <div className="rounded-xl bg-brand-50 p-3">
                  <p className="text-xs font-semibold uppercase text-brand-600">Aufgabe</p>
                  <p className="mt-1 text-sm text-neutral-700">{content.doctorTask}</p>
                </div>
              )}
            </div>
          )}
          {Array.isArray(content.hints) && content.hints.length > 0 && (
            <div className="rounded-xl bg-neutral-50 p-4">
              <p className="text-sm font-semibold text-neutral-700">Hinweise</p>
              <ul className="mt-2 space-y-1">
                {content.hints.map((hint) => (
                  <li key={hint} className="text-sm text-neutral-600">
                    {hint}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Card>

      {expectedPoints.length > 0 && (
        <div className="rounded-xl bg-neutral-50 p-4">
          <p className="text-sm font-semibold text-neutral-700">Abzudeckende Punkte</p>
          <ul className="mt-2 space-y-1.5">
            {expectedPoints.map((point) => (
              <li key={point} className="flex items-start gap-2 text-sm text-neutral-600">
                <Circle className="mt-1 h-3 w-3 shrink-0 text-neutral-400" />
                {point}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Textarea
        label="Deine Antwort"
        rows={8}
        autoResize
        value={response}
        placeholder="Formuliere so, als wärst du direkt im Patientengespräch oder in der Fallvorstellung."
        onChange={(event) => onResponseChange(event.target.value)}
      />

      {supported && (
        <Button
          variant={isListening ? 'danger' : 'outline'}
          iconLeft={isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          onClick={toggle}
        >
          {isListening ? 'Aufnahme läuft' : 'Spracheingabe nutzen'}
        </Button>
      )}

      <Button fullWidth size="lg" onClick={onSubmit} loading={submitting} disabled={!response.trim()}>
        Antwort abgeben
      </Button>
    </div>
  );
}

function FeedbackView({
  feedback,
  xpEarned,
  onRetry,
  onNext,
  onBackToUnit,
}: {
  feedback: Feedback | SpeakingFeedback;
  xpEarned: number;
  onRetry: () => void;
  onNext: () => void;
  onBackToUnit: () => void;
}) {
  const passed = feedback.score >= 0.6;
  const feedbackType = getFeedbackType(feedback.score);
  const speakingFeedback = isSpeakingFeedback(feedback) ? feedback : null;

  return (
    <div className="space-y-5">
      {xpEarned > 0 && (
        <div className="flex items-center justify-center gap-2 rounded-xl bg-amber-50 py-3 text-amber-700">
          <Sparkles className="h-5 w-5" />
          <span className="font-bold">+{xpEarned} XP verdient</span>
          <Star className="h-5 w-5" />
        </div>
      )}

      <FeedbackPanel
        score={feedback.score}
        feedback={feedback.explanation}
        tips={feedback.improvementTips}
        type={feedbackType}
      />

      {feedback.languageCorrections.length > 0 && (
        <Card variant="default" padding="md">
          <p className="text-sm font-semibold text-neutral-800">Sprachliche Korrekturen</p>
          <ul className="mt-2 space-y-2">
            {feedback.languageCorrections.map((correction) => (
              <li key={correction} className="text-sm text-neutral-600">
                {correction}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {speakingFeedback && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Card variant="default" padding="md" className="border-success-200">
              <p className="flex items-center gap-2 text-sm font-semibold text-success-700">
                <CheckSquare className="h-4 w-4" />
                Abgedeckte Punkte
              </p>
              <div className="mt-2 space-y-1 text-sm text-success-600">
                {speakingFeedback.coveredPoints.length > 0
                  ? speakingFeedback.coveredPoints.map((point) => <p key={point}>{point}</p>)
                  : <p>Noch kein Schwerpunkt sauber getroffen.</p>}
              </div>
            </Card>
            <Card variant="default" padding="md" className="border-warning-200">
              <p className="flex items-center gap-2 text-sm font-semibold text-warning-700">
                <AlertCircle className="h-4 w-4" />
                Fehlende Punkte
              </p>
              <div className="mt-2 space-y-1 text-sm text-warning-700">
                {speakingFeedback.missedPoints.length > 0
                  ? speakingFeedback.missedPoints.map((point) => <p key={point}>{point}</p>)
                  : <p>Alle Kernpunkte wurden angesprochen.</p>}
              </div>
            </Card>
          </div>

          {speakingFeedback.alternativeFormulations.length > 0 && (
            <Card variant="default" padding="md">
              <p className="text-sm font-semibold text-neutral-800">Alternative Formulierungen</p>
              <div className="mt-2 space-y-2 text-sm italic text-neutral-600">
                {speakingFeedback.alternativeFormulations.map((item) => (
                  <p key={item}>&ldquo;{item}&rdquo;</p>
                ))}
              </div>
            </Card>
          )}

          {speakingFeedback.medicalTerminologyFeedback.length > 0 && (
            <Card variant="default" padding="md">
              <p className="text-sm font-semibold text-neutral-800">Fachsprachliches Feedback</p>
              <div className="mt-2 space-y-2 text-sm text-neutral-600">
                {speakingFeedback.medicalTerminologyFeedback.map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      <div className="space-y-3">
        {passed ? (
          <Button fullWidth size="lg" onClick={onNext} iconRight={<ArrowRight className="h-4 w-4" />}>
            Zur Unit zurück
          </Button>
        ) : (
          <>
            <Button fullWidth size="lg" onClick={onRetry} iconLeft={<RotateCcw className="h-4 w-4" />}>
              Erneut versuchen
            </Button>
            <Button fullWidth size="lg" variant="ghost" onClick={onNext}>
              Trotzdem weiter
            </Button>
          </>
        )}
        <button
          onClick={onBackToUnit}
          className="flex w-full items-center justify-center gap-1.5 py-2 text-sm font-medium text-neutral-500 transition-colors hover:text-neutral-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Zurück zur Unit
        </button>
      </div>
    </div>
  );
}

export default function ChallengePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { challengeId } = useParams<{ challengeId: string }>();
  const currentUser = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);

  const [state, setState] = useState<ChallengeState>('intro');
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [clozeAnswers, setClozeAnswers] = useState<string[]>([]);
  const [speakingResponse, setSpeakingResponse] = useState('');
  const [feedbackData, setFeedbackData] = useState<SubmitResponse | null>(null);

  const {
    data: challenge,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['challenge', challengeId],
    queryFn: () => api.get<ChallengeType>(`/challenge/${challengeId}`),
    enabled: !!challengeId,
  });

  const mcQuestions = useMemo(
    () => (challenge ? normalizeMultipleChoiceContent(challenge.content as MultipleChoiceContent) : []),
    [challenge],
  );
  const clozeContent = challenge?.content as ClozeContent | undefined;
  const speakingContent = challenge?.content as SpeakingContent | undefined;
  const renderMode = useMemo(() => {
    if (!challenge) return 'ai_speaking';
    if (challenge.type !== 'mixed') return challenge.type;
    if (normalizeMultipleChoiceContent(challenge.content as MultipleChoiceContent).length > 0) {
      return 'multiple_choice';
    }
    if (Array.isArray((challenge.content as ClozeContent).gaps)) {
      return 'cloze';
    }
    return 'ai_speaking';
  }, [challenge]);
  const speakingPoints = useMemo(() => {
    if (!challenge) return [];
    if (Array.isArray((challenge.content as SpeakingContent).expectedPoints)) {
      return (challenge.content as SpeakingContent).expectedPoints ?? [];
    }
    return challenge.expectedOutcome.requiredElements ?? challenge.expectedOutcome.expectedPoints ?? [];
  }, [challenge]);

  const submitMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post<SubmitResponse>(`/challenge/${challengeId}/submit`, payload),
    onSuccess: (response) => {
      setFeedbackData(response);
      setState('feedback');
      queryClient.invalidateQueries({ queryKey: ['challenge', challengeId] });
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
    onError: () => {
      setState('active');
    },
  });

  const handleStart = () => {
    if (!challenge) return;

    if (renderMode === 'multiple_choice') {
      setSelectedIndices(new Array(mcQuestions.length).fill(-1));
    }
    if (renderMode === 'cloze') {
      setClozeAnswers(new Array(clozeContent?.gaps.length ?? 0).fill(''));
    }

    setState('active');
  };

  const handleSubmit = () => {
    if (!challenge) return;
    setState('submitted');

    switch (renderMode) {
      case 'multiple_choice':
        submitMutation.mutate({ selectedIndices });
        break;
      case 'cloze':
        submitMutation.mutate({ gaps: clozeAnswers });
        break;
      case 'ai_speaking':
      default:
        submitMutation.mutate({ response: speakingResponse });
        break;
    }
  };

  const handleRetry = () => {
    setFeedbackData(null);
    setSpeakingResponse('');
    if (renderMode === 'multiple_choice') {
      setSelectedIndices(new Array(mcQuestions.length).fill(-1));
    }
    if (renderMode === 'cloze') {
      setClozeAnswers(new Array(clozeContent?.gaps.length ?? 0).fill(''));
    }
    setState('active');
  };

  const handleBackToUnit = () => {
    if (challenge?.unitId) {
      navigate(`/learning-path/${challenge.unitId}`);
      return;
    }
    navigate('/learning-path');
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoadingSpinner size="lg" label="Challenge wird geladen..." />
      </div>
    );
  }

  if (error || !challenge) {
    return (
      <EmptyState
        icon={<AlertCircle className="h-6 w-6" />}
        title="Challenge nicht gefunden"
        description="Die angeforderte Challenge konnte nicht geladen werden."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to={`/learning-path/${challenge.unitId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 transition-colors hover:text-neutral-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Zurück zur Unit
        </Link>

        <div className="mt-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default" size="sm" icon={getChallengeTypeIcon(challenge.type)}>
              {getChallengeTypeLabel(challenge.type)}
            </Badge>
            <Badge
              variant={getDifficultyBadgeVariant(challenge.difficulty)}
              size="sm"
              icon={<Gauge className="h-3 w-3" />}
            >
              {getDifficultyLabel(challenge.difficulty)}
            </Badge>
            <Badge variant="xp" size="sm" icon={<Star className="h-3 w-3" />}>
              {challenge.xpReward} XP
            </Badge>
          </div>
          <h1 className="mt-3 text-2xl font-bold text-neutral-800">{challenge.title}</h1>
        </div>
      </div>

      {state === 'intro' && <IntroView challenge={challenge} onStart={handleStart} />}

      {state === 'active' && renderMode === 'multiple_choice' && (
        <MultipleChoiceView
          content={challenge.content as MultipleChoiceContent}
          selectedIndices={selectedIndices}
          onSelect={(questionIndex, optionIndex) =>
            setSelectedIndices((current) =>
              current.map((value, index) => (index === questionIndex ? optionIndex : value)),
            )
          }
          onSubmit={handleSubmit}
          submitting={submitMutation.isPending}
        />
      )}

      {state === 'active' && renderMode === 'cloze' && clozeContent && (
        <ClozeView
          content={clozeContent}
          answers={clozeAnswers}
          onAnswerChange={(index, value) =>
            setClozeAnswers((current) =>
              current.map((item, itemIndex) => (itemIndex === index ? value : item)),
            )
          }
          onSubmit={handleSubmit}
          submitting={submitMutation.isPending}
        />
      )}

      {state === 'active' && renderMode === 'ai_speaking' && speakingContent && (
        <SpeakingView
          content={{
            ...speakingContent,
            doctorTask: speakingContent.doctorTask ?? challenge.objective,
          }}
          expectedPoints={speakingPoints}
          response={speakingResponse}
          onResponseChange={setSpeakingResponse}
          onSubmit={handleSubmit}
          submitting={submitMutation.isPending}
        />
      )}

      {state === 'submitted' && (
        <div className="flex min-h-[30vh] items-center justify-center">
          <LoadingSpinner size="lg" label="Antwort wird ausgewertet..." />
        </div>
      )}

      {state === 'feedback' && feedbackData && (
        <FeedbackView
          feedback={feedbackData.feedback}
          xpEarned={feedbackData.xpEarned}
          onRetry={handleRetry}
          onNext={handleBackToUnit}
          onBackToUnit={handleBackToUnit}
        />
      )}

      {submitMutation.isError && state === 'active' && (
        <div className="rounded-xl bg-error-50 p-4 text-sm text-error-600">
          Die Antwort konnte nicht übermittelt werden. Bitte versuchen Sie es erneut.
        </div>
      )}
    </div>
  );
}
