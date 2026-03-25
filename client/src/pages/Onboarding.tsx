import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Route,
  Mic,
  Brain,
  ClipboardCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Sparkles,
} from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { Stepper } from '@/components/ui/Stepper';
import { Progress } from '@/components/ui/Progress';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Textarea } from '@/components/ui/Textarea';
import { BrandMark } from '@/components/ui/BrandMark';
import { api } from '@/lib/api';
import { getLevelColor, getLevelLabel } from '@/lib/utils';
import type { PlacementAnswers, PlacementResult } from '@/types';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const STEPPER_LABELS = [
  'Willkommen',
  'Selbsteinschätzung',
  'Wortschatz',
  'Verständnis',
  'Freitext',
  'Ergebnis',
];

const LEVEL_OPTIONS = [
  { value: 'A1', label: 'A1 - Anfänger' },
  { value: 'A2', label: 'A2 - Grundlagen' },
  { value: 'B1', label: 'B1 - Mittelstufe' },
  { value: 'B2', label: 'B2 - Fortgeschritten' },
  { value: 'C1', label: 'C1 - Fachkompetent' },
  { value: 'C2', label: 'C2 - Muttersprachennah' },
];

const EXPERIENCE_OPTIONS = [
  { value: 'none', label: 'Keine Erfahrung' },
  { value: 'clinical', label: 'Klinische Erfahrung' },
  { value: 'academic', label: 'Akademische Erfahrung' },
  { value: 'both', label: 'Klinisch und akademisch' },
];

const TARGET_EXAM_OPTIONS = [
  { value: 'fsp_medizin', label: 'Fachsprachenprüfung Medizin' },
  { value: 'fsp_zahnmedizin', label: 'Fachsprachenprüfung Zahnmedizin' },
];

// ---------------------------------------------------------------------------
// Vocabulary Questions (Step 3)
// ---------------------------------------------------------------------------

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
}

const VOCABULARY_QUESTIONS: QuizQuestion[] = [
  {
    id: 'vocab_1',
    question: 'Was versteht man unter einer "Anamnese"?',
    options: [
      'Die Erhebung der Krankengeschichte durch Befragung des Patienten',
      'Eine bildgebende Untersuchung des Bauchraums',
      'Die schriftliche Verordnung von Medikamenten',
      'Ein chirurgischer Eingriff unter Vollnarkose',
    ],
  },
  {
    id: 'vocab_2',
    question: 'Welcher Begriff bezeichnet eine "Erkrankung, die im Krankenhaus erworben wurde"?',
    options: [
      'Idiopathische Erkrankung',
      'Nosokomiale Infektion',
      'Kongenitale Anomalie',
      'Iatrogene Störung',
    ],
  },
  {
    id: 'vocab_3',
    question: 'Was bedeutet "Dyspnoe"?',
    options: [
      'Schluckbeschwerden',
      'Schwindel',
      'Atemnot',
      'Brustschmerzen',
    ],
  },
  {
    id: 'vocab_4',
    question: 'Wie nennt man die "Untersuchung des Körpers durch Abtasten"?',
    options: [
      'Auskultation',
      'Palpation',
      'Perkussion',
      'Inspektion',
    ],
  },
  {
    id: 'vocab_5',
    question: 'Was beschreibt der Fachbegriff "Epikrise"?',
    options: [
      'Eine akute allergische Reaktion',
      'Eine zusammenfassende Beurteilung eines Krankheitsverlaufs',
      'Die Entnahme einer Gewebeprobe',
      'Ein wiederkehrender Krampfanfall',
    ],
  },
];

// ---------------------------------------------------------------------------
// Comprehension Questions (Step 4)
// ---------------------------------------------------------------------------

const COMPREHENSION_QUESTIONS: QuizQuestion[] = [
  {
    id: 'comp_1',
    question:
      'Ein 67-jähriger Patient stellt sich mit seit drei Tagen bestehenden, progredient zunehmenden thorakalen Schmerzen vor, die belastungsabhängig sind und in den linken Arm ausstrahlen. Welche Verdachtsdiagnose ist am wahrscheinlichsten?',
    options: [
      'Akutes Koronarsyndrom',
      'Pneumothorax',
      'Gastroesophagealer Reflux',
      'Interkostalneuralgie',
    ],
  },
  {
    id: 'comp_2',
    question:
      'Im Arztbrief steht: "Die Patientin wurde bei V.a. eine TVT der unteren Extremität zur weiteren Abklärung stationär aufgenommen." Was bedeutet "V.a." in diesem Kontext?',
    options: [
      'Voraussichtliche Analyse',
      'Verdacht auf',
      'Verantwortlicher Arzt',
      'Vorläufige Anordnung',
    ],
  },
  {
    id: 'comp_3',
    question:
      'Bei der Visite berichtet die Pflege: "Der Patient hat in der Nacht mehrfach erbrochen und klagt über starke epigastrische Schmerzen. Die Vitalzeichen sind stabil." Welche Information ist für die ärztliche Entscheidung am relevantesten?',
    options: [
      'Dass die Vitalzeichen stabil sind',
      'Die Kombination aus Erbrechen und epigastrischen Schmerzen als Leitsymptome',
      'Dass der Patient in der Nacht wach war',
      'Dass die Pflege den Bericht erstattet hat',
    ],
  },
];

const SITUATIONAL_QUESTIONS: QuizQuestion[] = [
  {
    id: 'sit_1',
    question:
      'Ein Patient fragt Sie ängstlich: "Herr Doktor, ist es Krebs?" Die Befunde sind noch nicht vollständig. Was sagen Sie?',
    options: [
      '"Nein, das ist kein Krebs, machen Sie sich keine Sorgen."',
      '"Ich verstehe Ihre Sorge. Die bisherigen Untersuchungen sind noch nicht abgeschlossen. Sobald alle Ergebnisse vorliegen, bespreche ich alles ausführlich mit Ihnen."',
      '"Das kann ich Ihnen jetzt noch nicht sagen. Warten Sie einfach ab."',
      '"Warum denken Sie denn gleich an Krebs?"',
    ],
  },
  {
    id: 'sit_2',
    question:
      'Sie müssen einem Patienten erklären, dass ein geplanter Eingriff Risiken birgt. Wie formulieren Sie das?',
    options: [
      '"Die Operation ist gefährlich, aber wir machen das trotzdem."',
      '"Es gibt da ein paar Probleme, aber das wird schon."',
      '"Ich möchte Sie über den geplanten Eingriff aufklären. Wie bei jeder Operation gibt es bestimmte Risiken, die ich Ihnen nun im Einzelnen erläutern möchte, damit Sie eine informierte Entscheidung treffen können."',
      '"Unterschreiben Sie bitte hier, dass Sie die Risiken kennen."',
    ],
  },
];

// ---------------------------------------------------------------------------
// Step Components
// ---------------------------------------------------------------------------

function StepWelcome({ onNext }: { onNext: () => void }) {
  const features = [
    {
      icon: <Route className="h-6 w-6 text-brand-500" />,
      title: 'Individueller Lernpfad',
      description:
        'Basierend auf Ihrem aktuellen Niveau erstellen wir einen maßgeschneiderten Lernplan für die Fachsprachenprüfung.',
    },
    {
      icon: <Mic className="h-6 w-6 text-brand-500" />,
      title: 'KI-Sprechtraining',
      description:
        'Üben Sie ärztliche Gespräche mit unserer KI und erhalten Sie sofortiges Feedback zu Aussprache und Fachsprache.',
    },
    {
      icon: <ClipboardCheck className="h-6 w-6 text-brand-500" />,
      title: 'Prüfungssimulation',
      description:
        'Realistische Simulationen der Fachsprachenprüfung mit detaillierter Auswertung Ihrer Leistung.',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-neutral-800">
          Willkommen bei Approbear
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-neutral-500">
          Approbear hilft Ihnen, sich gezielt auf die Fachsprachenprüfung vorzubereiten.
          In den nächsten Minuten ermitteln wir Ihr aktuelles Niveau, um Ihren
          persönlichen Lernpfad zu erstellen.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {features.map((f) => (
          <Card key={f.title} variant="outlined" padding="md">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50">
                {f.icon}
              </div>
              <h3 className="mt-3 text-sm font-semibold text-neutral-800">
                {f.title}
              </h3>
              <p className="mt-1 text-xs text-neutral-500">{f.description}</p>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex justify-center">
        <Button size="lg" iconRight={<ArrowRight className="h-4 w-4" />} onClick={onNext}>
          Weiter
        </Button>
      </div>
    </div>
  );
}

// ---- Self-Assessment ----

interface SelfAssessmentData {
  currentLevel: string;
  yearsStudying: string;
  medicalExperience: string;
  targetExam: string;
}

function StepSelfAssessment({
  data,
  onChange,
  onNext,
  onBack,
}: {
  data: SelfAssessmentData;
  onChange: (d: SelfAssessmentData) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!data.currentLevel) e.currentLevel = 'Bitte wählen Sie Ihr Niveau aus';
    if (!data.yearsStudying) e.yearsStudying = 'Bitte geben Sie die Anzahl der Jahre an';
    if (!data.medicalExperience) e.medicalExperience = 'Bitte wählen Sie eine Option';
    if (!data.targetExam) e.targetExam = 'Bitte wählen Sie eine Prüfung';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleNext = () => {
    if (validate()) onNext();
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-xl font-bold text-neutral-800">Selbsteinschätzung</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Erzählen Sie uns etwas über Ihren Hintergrund.
        </p>
      </div>

      <div className="space-y-4">
        <Select
          label="Aktuelles Deutschniveau (Selbsteinschätzung)"
          placeholder="Bitte wählen..."
          options={LEVEL_OPTIONS}
          value={data.currentLevel}
          error={errors.currentLevel}
          onChange={(e) => onChange({ ...data, currentLevel: e.target.value })}
        />

        <Input
          label="Wie viele Jahre lernen Sie schon Deutsch?"
          type="number"
          min={0}
          max={50}
          placeholder="z.B. 3"
          value={data.yearsStudying}
          error={errors.yearsStudying}
          onChange={(e) => onChange({ ...data, yearsStudying: e.target.value })}
        />

        <Select
          label="Medizinische Berufserfahrung"
          placeholder="Bitte wählen..."
          options={EXPERIENCE_OPTIONS}
          value={data.medicalExperience}
          error={errors.medicalExperience}
          onChange={(e) => onChange({ ...data, medicalExperience: e.target.value })}
        />

        <Select
          label="Zielprüfung"
          placeholder="Bitte wählen..."
          options={TARGET_EXAM_OPTIONS}
          value={data.targetExam}
          error={errors.targetExam}
          onChange={(e) => onChange({ ...data, targetExam: e.target.value })}
        />
      </div>

      <div className="flex justify-between">
        <Button variant="ghost" iconLeft={<ArrowLeft className="h-4 w-4" />} onClick={onBack}>
          Zurück
        </Button>
        <Button iconRight={<ArrowRight className="h-4 w-4" />} onClick={handleNext}>
          Weiter
        </Button>
      </div>
    </div>
  );
}

// ---- Quiz Step (reusable for vocabulary, comprehension, situational) ----

function StepQuiz({
  title,
  description,
  questions,
  answers,
  onChange,
  onNext,
  onBack,
}: {
  title: string;
  description: string;
  questions: QuizQuestion[];
  answers: Record<string, string>;
  onChange: (answers: Record<string, string>) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const [error, setError] = useState('');

  const handleSelect = (questionId: string, option: string) => {
    onChange({ ...answers, [questionId]: option });
  };

  const handleNext = () => {
    const unanswered = questions.filter((q) => !answers[q.id]);
    if (unanswered.length > 0) {
      setError('Bitte beantworten Sie alle Fragen, bevor Sie fortfahren.');
      return;
    }
    setError('');
    onNext();
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-xl font-bold text-neutral-800">{title}</h2>
        <p className="mt-1 text-sm text-neutral-500">{description}</p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-600">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="space-y-6">
        {questions.map((q, qIdx) => (
          <div key={q.id} className="space-y-3">
            <p className="text-sm font-medium text-neutral-800">
              <span className="mr-1.5 text-brand-500">{qIdx + 1}.</span>
              {q.question}
            </p>
            <div className="space-y-2 pl-1">
              {q.options.map((opt, optIdx) => {
                const isSelected = answers[q.id] === opt;
                return (
                  <label
                    key={optIdx}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-sm transition-colors ${
                      isSelected
                        ? 'border-brand-500 bg-brand-50 text-neutral-800'
                        : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300 hover:bg-neutral-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name={q.id}
                      value={opt}
                      checked={isSelected}
                      onChange={() => handleSelect(q.id, opt)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-brand-500"
                    />
                    <span>{opt}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-between">
        <Button variant="ghost" iconLeft={<ArrowLeft className="h-4 w-4" />} onClick={onBack}>
          Zurück
        </Button>
        <Button iconRight={<ArrowRight className="h-4 w-4" />} onClick={handleNext}>
          Weiter
        </Button>
      </div>
    </div>
  );
}

// ---- Free Text ----

function StepFreeText({
  text,
  onChange,
  onSubmit,
  onBack,
  isSubmitting,
}: {
  text: string;
  onChange: (text: string) => void;
  onSubmit: () => void;
  onBack: () => void;
  isSubmitting: boolean;
}) {
  const [error, setError] = useState('');

  const handleSubmit = () => {
    if (text.trim().length < 20) {
      setError('Bitte schreiben Sie mindestens 3 Sätze (min. 20 Zeichen).');
      return;
    }
    setError('');
    onSubmit();
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-xl font-bold text-neutral-800">Freitext</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Zeigen Sie uns Ihre schriftliche Ausdrucksfähigkeit.
        </p>
      </div>

      <Card variant="outlined" padding="md">
        <div className="flex items-start gap-3">
          <Brain className="mt-0.5 h-5 w-5 shrink-0 text-brand-500" />
          <div>
            <p className="text-sm font-medium text-neutral-800">Aufgabe</p>
            <p className="mt-1 text-sm text-neutral-600">
              Beschreiben Sie in 3-5 Sätzen, wie Sie einem Patienten eine Diagnose erklären würden.
              Stellen Sie sich vor, der Patient hat eine Lungenentzündung (Pneumonie) und
              Sie müssen ihm die Diagnose, den Behandlungsplan und die nächsten Schritte
              verständlich mitteilen.
            </p>
          </div>
        </div>
      </Card>

      <Textarea
        label="Ihre Antwort"
        placeholder="Liebe/r Patient/in, nach den durchgeführten Untersuchungen..."
        rows={6}
        value={text}
        error={error}
        helperText={!error ? `${text.length} Zeichen` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />

      <div className="flex justify-between">
        <Button variant="ghost" iconLeft={<ArrowLeft className="h-4 w-4" />} onClick={onBack} disabled={isSubmitting}>
          Zurück
        </Button>
        <Button
          iconRight={<CheckCircle2 className="h-4 w-4" />}
          onClick={handleSubmit}
          loading={isSubmitting}
        >
          Test abschließen
        </Button>
      </div>
    </div>
  );
}

// ---- Results ----

function StepResults({
  result,
  onStart,
  isGenerating,
}: {
  result: PlacementResult;
  onStart: () => void;
  isGenerating: boolean;
}) {
  const levelBadgeVariant = (): 'error' | 'warning' | 'info' | 'success' => {
    const l = result.estimatedLevel;
    if (l === 'A1' || l === 'A2') return 'error';
    if (l === 'B1') return 'warning';
    if (l === 'B2') return 'info';
    return 'success';
  };

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-neutral-800">Ihr Ergebnis</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Basierend auf dem Einstufungstest haben wir Ihr Niveau ermittelt.
        </p>
      </div>

      {/* Level display */}
      <div className="flex flex-col items-center gap-3">
        <Badge variant={levelBadgeVariant()} size="md" className="px-6 py-2 text-lg font-bold">
          {result.estimatedLevel}
        </Badge>
        <p className={`text-lg font-semibold ${getLevelColor(result.estimatedLevel)}`}>
          {getLevelLabel(result.estimatedLevel)}
        </p>
      </div>

      {/* Confidence */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-sm">
          <span className="font-medium text-neutral-700">Konfidenz der Einschätzung</span>
          <span className="font-medium text-neutral-600">{Math.round(result.confidence * 100)}%</span>
        </div>
        <Progress
          value={result.confidence * 100}
          color={result.confidence > 0.7 ? 'success' : result.confidence > 0.4 ? 'warning' : 'brand'}
          size="md"
        />
      </div>

      {/* Strengths & Weaknesses */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card variant="outlined" padding="sm">
          <div className="flex items-center gap-2 text-sm font-semibold text-success-600">
            <TrendingUp className="h-4 w-4" />
            Stärken
          </div>
          <ul className="mt-2 space-y-1">
            {result.strengths.map((s, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-neutral-600">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success-500" />
                {s}
              </li>
            ))}
          </ul>
        </Card>

        <Card variant="outlined" padding="sm">
          <div className="flex items-center gap-2 text-sm font-semibold text-warning-600">
            <TrendingDown className="h-4 w-4" />
            Verbesserungsbereiche
          </div>
          <ul className="mt-2 space-y-1">
            {result.weaknesses.map((w, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-neutral-600">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning-500" />
                {w}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Recommended track */}
      <Card variant="outlined" padding="md" className="bg-brand-50/50">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-brand-500" />
          <div>
            <p className="text-sm font-semibold text-neutral-800">
              Empfohlener Lernpfad: {result.recommendedTrack}
            </p>
            <p className="mt-1 text-sm text-neutral-600">{result.explanation}</p>
          </div>
        </div>
      </Card>

      <div className="flex justify-center">
        <Button
          size="lg"
          iconRight={<ArrowRight className="h-4 w-4" />}
          onClick={onStart}
          loading={isGenerating}
        >
          Lernpfad starten
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Onboarding Component
// ---------------------------------------------------------------------------

export default function Onboarding() {
  const navigate = useNavigate();

  // Step state
  const [currentStep, setCurrentStep] = useState(0);

  // Data per step
  const [selfAssessment, setSelfAssessment] = useState<SelfAssessmentData>({
    currentLevel: '',
    yearsStudying: '',
    medicalExperience: '',
    targetExam: '',
  });

  const [vocabAnswers, setVocabAnswers] = useState<Record<string, string>>({});
  const [comprehensionAnswers, setComprehensionAnswers] = useState<Record<string, string>>({});
  const [situationalAnswers, setSituationalAnswers] = useState<Record<string, string>>({});
  const [freeText, setFreeText] = useState('');

  // Results
  const [placementResult, setPlacementResult] = useState<PlacementResult | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');

  const goNext = useCallback(() => setCurrentStep((s) => s + 1), []);
  const goBack = useCallback(() => setCurrentStep((s) => s - 1), []);

  // Submit placement test
  const submitPlacementTest = async () => {
    setIsEvaluating(true);
    setError('');

    const payload: PlacementAnswers = {
      selfAssessment: {
        currentLevel: selfAssessment.currentLevel,
        yearsStudying: Number(selfAssessment.yearsStudying) || 0,
        medicalExperience: selfAssessment.medicalExperience,
        targetExam: selfAssessment.targetExam,
      },
      vocabulary: VOCABULARY_QUESTIONS.map((q) => ({
        questionId: q.id,
        answer: vocabAnswers[q.id] || '',
      })),
      comprehension: COMPREHENSION_QUESTIONS.map((q) => ({
        questionId: q.id,
        answer: comprehensionAnswers[q.id] || '',
      })),
      situational: SITUATIONAL_QUESTIONS.map((q) => ({
        questionId: q.id,
        answer: situationalAnswers[q.id] || '',
      })),
      freeText,
    };

    try {
      const result = await api.post<PlacementResult>(
        '/onboarding/placement-test',
        payload,
      );
      setPlacementResult(result);
      setCurrentStep(5);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Die Auswertung ist fehlgeschlagen. Bitte versuchen Sie es erneut.';
      setError(message);
    } finally {
      setIsEvaluating(false);
    }
  };

  // Generate learning path and navigate
  const startLearningPath = async () => {
    setIsGenerating(true);
    setError('');

    try {
      await api.post('/learning-path/generate');
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Der Lernpfad konnte nicht erstellt werden. Bitte versuchen Sie es erneut.';
      setError(message);
      setIsGenerating(false);
    }
  };

  // Loading state while evaluating
  if (isEvaluating) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
        <div className="w-full max-w-2xl text-center">
          <LoadingSpinner size="lg" label="Ihre Antworten werden ausgewertet..." />
          <p className="mt-4 text-sm text-neutral-400">
            Die KI analysiert Ihre Antworten, um Ihr Sprachniveau einzuschätzen.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        {/* Brand header */}
        <div className="mb-6 flex flex-col items-center">
          <BrandMark className="h-16 w-16 bg-white p-1.5" />
          <h1 className="mt-2 text-lg font-bold text-neutral-800">Approbear</h1>
        </div>

        {/* Stepper */}
        <Stepper steps={STEPPER_LABELS} currentStep={currentStep} className="mb-8" />

        {/* Error banner */}
        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Card container */}
        <Card variant="elevated" padding="lg">
          {currentStep === 0 && <StepWelcome onNext={goNext} />}

          {currentStep === 1 && (
            <StepSelfAssessment
              data={selfAssessment}
              onChange={setSelfAssessment}
              onNext={goNext}
              onBack={goBack}
            />
          )}

          {currentStep === 2 && (
            <StepQuiz
              title="Wortschatz"
              description="Testen Sie Ihre Kenntnisse medizinischer Fachbegriffe."
              questions={VOCABULARY_QUESTIONS}
              answers={vocabAnswers}
              onChange={setVocabAnswers}
              onNext={goNext}
              onBack={goBack}
            />
          )}

          {currentStep === 3 && (
            <StepQuiz
              title="Verständnis & Kommunikation"
              description="Klinische Texte verstehen und ärztlich kommunizieren."
              questions={[...COMPREHENSION_QUESTIONS, ...SITUATIONAL_QUESTIONS]}
              answers={{ ...comprehensionAnswers, ...situationalAnswers }}
              onChange={(combined) => {
                const compKeys = new Set(COMPREHENSION_QUESTIONS.map((q) => q.id));
                const sitKeys = new Set(SITUATIONAL_QUESTIONS.map((q) => q.id));

                const newComp: Record<string, string> = {};
                const newSit: Record<string, string> = {};

                for (const [k, v] of Object.entries(combined)) {
                  if (compKeys.has(k)) newComp[k] = v;
                  if (sitKeys.has(k)) newSit[k] = v;
                }

                setComprehensionAnswers(newComp);
                setSituationalAnswers(newSit);
              }}
              onNext={goNext}
              onBack={goBack}
            />
          )}

          {currentStep === 4 && (
            <StepFreeText
              text={freeText}
              onChange={setFreeText}
              onSubmit={submitPlacementTest}
              onBack={goBack}
              isSubmitting={isEvaluating}
            />
          )}

          {currentStep === 5 && placementResult && (
            <StepResults
              result={placementResult}
              onStart={startLearningPath}
              isGenerating={isGenerating}
            />
          )}
        </Card>
      </div>
    </div>
  );
}
