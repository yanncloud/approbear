import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookText, ScanText, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Textarea } from '@/components/ui/Textarea';
import { api } from '@/lib/api';
import type { ScanAnalysis } from '@/types';

export default function ScannerPage() {
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [serverError, setServerError] = useState('');

  const {
    data: history = [],
    isLoading,
  } = useQuery({
    queryKey: ['scan-history'],
    queryFn: () => api.get<ScanAnalysis[]>('/scan/history'),
  });

  const analyzeMutation = useMutation({
    mutationFn: (value: string) => api.post<ScanAnalysis>('/scan/analyze', { text: value }),
    onSuccess: (analysis) => {
      setServerError('');
      setText('');
      queryClient.setQueryData<ScanAnalysis[]>(['scan-history'], (current = []) => [
        analysis,
        ...current,
      ]);
    },
    onError: (error) => {
      setServerError(error instanceof Error ? error.message : 'Analyse fehlgeschlagen.');
    },
  });

  const latest = useMemo(
    () => analyzeMutation.data ?? history[0],
    [analyzeMutation.data, history],
  );

  const handleAnalyze = () => {
    if (text.trim().length < 10) return;
    analyzeMutation.mutate(text.trim());
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoadingSpinner size="lg" label="Scanner wird geladen..." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-800">Text-Scanner</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Medizinische Texte einfügen, analysieren und auf Sprachlern-Nutzen herunterbrechen.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <Card variant="elevated" padding="md">
          <CardHeader
            title="Text einfügen"
            description="Paste statt Live-Kamera: ideal für Briefe, Befunde und Leitlinien."
          />
          <CardContent className="space-y-4">
            <Textarea
              label="Medizinischer Text"
              rows={12}
              autoResize
              value={text}
              placeholder="Fügen Sie hier einen Arztbrief, Befund oder Lehrbuchauszug ein..."
              onChange={(event) => setText(event.target.value)}
            />
            {serverError && <p className="text-sm text-error-600">{serverError}</p>}
            <Button
              onClick={handleAnalyze}
              loading={analyzeMutation.isPending}
              disabled={text.trim().length < 10}
              iconLeft={<ScanText className="h-4 w-4" />}
            >
              Text analysieren
            </Button>
          </CardContent>
        </Card>

        {latest ? (
          <Card variant="default" padding="md">
            <CardHeader
              title="Analyse"
              description="Fokus auf Begriffe, Verständnis und sprachliche Anschlussfähigkeit."
            />
            <CardContent className="space-y-5">
              <div className="rounded-xl bg-brand-50/60 p-4">
                <p className="text-sm font-semibold text-brand-700">Zusammenfassung</p>
                <p className="mt-1 text-sm text-neutral-700">{latest.analysis.summary}</p>
              </div>

              <div>
                <p className="text-sm font-semibold text-neutral-800">Erklärung</p>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                  {latest.analysis.explanation}
                </p>
              </div>

              <div>
                <p className="text-sm font-semibold text-neutral-800">Schwierige Begriffe</p>
                <div className="mt-3 space-y-3">
                  {latest.analysis.difficultTerms.map((term) => (
                    <div
                      key={term.term}
                      className="rounded-xl border border-neutral-200 px-4 py-3"
                    >
                      <p className="text-sm font-semibold text-neutral-800">{term.term}</p>
                      <p className="mt-1 text-sm text-neutral-600">{term.definition}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold text-neutral-800">Lerntipps</p>
                <ul className="mt-2 space-y-2">
                  {latest.analysis.improvementSuggestions.map((tip) => (
                    <li key={tip} className="flex items-start gap-2 text-sm text-neutral-600">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        ) : (
          <EmptyState
            icon={<BookText className="h-6 w-6" />}
            title="Noch keine Analyse"
            description="Füge einen medizinischen Text ein, um sofort eine sprachdidaktische Auswertung zu erhalten."
          />
        )}
      </div>
    </div>
  );
}
