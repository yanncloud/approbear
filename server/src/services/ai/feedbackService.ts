import { generateJSON, isAIAvailable } from './aiClient';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Feedback {
  score: number;
  correct: boolean;
  explanation: string;
  improvementTips: string[];
  languageCorrections: string[];
}

export interface MultipleChoiceQuestionInput {
  question: string;
  options: string[];
  correctIndex: number;
  selectedIndex: number;
}

export interface SpeakingFeedback extends Feedback {
  pronunciationTips: string[];
  alternativeFormulations: string[];
  medicalTerminologyFeedback: string[];
  coveredPoints: string[];
  missedPoints: string[];
}

function normalizeFeedback(feedback: Partial<Feedback>): Feedback {
  return {
    score: typeof feedback.score === 'number' ? feedback.score : 0,
    correct: Boolean(feedback.correct),
    explanation: feedback.explanation || 'Es konnte kein detailliertes Feedback erzeugt werden.',
    improvementTips: Array.isArray(feedback.improvementTips) ? feedback.improvementTips : [],
    languageCorrections: Array.isArray(feedback.languageCorrections)
      ? feedback.languageCorrections
      : [],
  };
}

function normalizeSpeakingFeedback(feedback: Partial<SpeakingFeedback>): SpeakingFeedback {
  const base = normalizeFeedback(feedback);

  return {
    ...base,
    pronunciationTips: Array.isArray(feedback.pronunciationTips)
      ? feedback.pronunciationTips
      : [],
    alternativeFormulations: Array.isArray(feedback.alternativeFormulations)
      ? feedback.alternativeFormulations
      : [],
    medicalTerminologyFeedback: Array.isArray(feedback.medicalTerminologyFeedback)
      ? feedback.medicalTerminologyFeedback
      : [],
    coveredPoints: Array.isArray(feedback.coveredPoints) ? feedback.coveredPoints : [],
    missedPoints: Array.isArray(feedback.missedPoints) ? feedback.missedPoints : [],
  };
}

// ---------------------------------------------------------------------------
// System instructions
// ---------------------------------------------------------------------------

const MC_SYSTEM = `Du bist ein erfahrener Prüfer für medizinisches Deutsch (Fachsprachenprüfung). Bewerte Multiple-Choice-Antworten und gib kurzes, konstruktives Feedback.

Antworte ausschließlich mit einem JSON-Objekt:
{
  "score": <0.0-1.0>,
  "correct": <true|false>,
  "explanation": "<Erklärung auf Deutsch>",
  "improvementTips": ["<Tipp 1>", "..."],
  "languageCorrections": ["<Korrektur 1>", "..."]
}`;

const CLOZE_SYSTEM = `Du bist ein erfahrener Prüfer für medizinisches Deutsch (Fachsprachenprüfung). Bewerte einen medizinischen Lückentext und gib Gesamtfeedback.

Antworte ausschließlich mit einem JSON-Objekt:
{
  "score": <0.0-1.0>,
  "correct": <true|false>,
  "explanation": "<Gesamterklärung auf Deutsch>",
  "improvementTips": ["<Tipp 1>", "..."],
  "languageCorrections": ["<Korrektur 1>", "..."]
}`;

const SPEAKING_SYSTEM = `Du bist ein erfahrener Prüfer für die Fachsprachenprüfung (FSP) Medizin. Bewerte die mündliche Antwort eines Kandidaten in einem klinischen Szenario.

Bewertungskriterien:
1. Fachliche Vollständigkeit
2. Sprachliche Korrektheit
3. Fachsprachliche Angemessenheit
4. Kommunikative Kompetenz
5. Struktur und Verständlichkeit

Antworte ausschließlich mit einem JSON-Objekt:
{
  "score": <0.0-1.0>,
  "correct": <true|false>,
  "explanation": "<Gesamtbewertung auf Deutsch>",
  "improvementTips": ["<Tipp 1>", "..."],
  "languageCorrections": ["<Sprachkorrektur 1>", "..."],
  "pronunciationTips": ["<Aussprachetipp 1>", "..."],
  "alternativeFormulations": ["<Alternative Formulierung 1>", "..."],
  "medicalTerminologyFeedback": ["<Feedbackpunkt 1>", "..."],
  "coveredPoints": ["<Abgedeckter Punkt 1>", "..."],
  "missedPoints": ["<Fehlender Punkt 1>", "..."]
}`;

// ---------------------------------------------------------------------------
// Multiple Choice
// ---------------------------------------------------------------------------

export async function evaluateMultipleChoice(
  question: string,
  options: string[],
  correctIndex: number,
  selectedIndex: number,
): Promise<Feedback> {
  return evaluateMultipleChoiceSet([
    {
      question,
      options,
      correctIndex,
      selectedIndex,
    },
  ]);
}

export async function evaluateMultipleChoiceSet(
  questions: MultipleChoiceQuestionInput[],
): Promise<Feedback> {
  try {
    if (!isAIAvailable()) {
      return buildMCSetFallback(questions);
    }

    const prompt = `Bewerte die folgenden Multiple-Choice-Antworten:

${questions
  .map(
    (item, index) => `Frage ${index + 1}: ${item.question}
Optionen:
${item.options.map((option, optionIndex) => `${optionIndex + 1}. ${option}`).join('\n')}
Korrekte Antwort: ${item.correctIndex + 1}. ${item.options[item.correctIndex]}
Gewählte Antwort: ${
  item.selectedIndex >= 0 && item.selectedIndex < item.options.length
    ? `${item.selectedIndex + 1}. ${item.options[item.selectedIndex]}`
    : 'Keine gültige Auswahl'
}`,
  )
  .join('\n\n')}

Erstelle das JSON-Feedback.`;

    return normalizeFeedback(await generateJSON<Feedback>(prompt, MC_SYSTEM));
  } catch (error) {
    console.error('[feedbackService] MC evaluation failed, using fallback:', error);
    return buildMCSetFallback(questions);
  }
}

function buildMCSetFallback(questions: MultipleChoiceQuestionInput[]): Feedback {
  if (questions.length === 0) {
    return {
      score: 0,
      correct: false,
      explanation: 'Es wurden keine Fragen zur Auswertung übermittelt.',
      improvementTips: ['Bearbeite die Aufgabe erneut und wähle für jede Frage eine Antwort aus.'],
      languageCorrections: [],
    };
  }

  let correctCount = 0;
  const corrections: string[] = [];

  for (let i = 0; i < questions.length; i++) {
    const item = questions[i];
    const isCorrect = item.correctIndex === item.selectedIndex;
    if (isCorrect) {
      correctCount++;
      continue;
    }

    const selectedLabel =
      item.selectedIndex >= 0 && item.selectedIndex < item.options.length
        ? item.options[item.selectedIndex]
        : 'keine Antwort';

    corrections.push(
      `Frage ${i + 1}: korrekt wäre "${item.options[item.correctIndex]}"; gewählt wurde "${selectedLabel}".`,
    );
  }

  const score = correctCount / questions.length;
  const correct = score === 1;

  return {
    score,
    correct,
    explanation: correct
      ? 'Sehr gut. Alle Multiple-Choice-Fragen wurden korrekt beantwortet.'
      : `Du hast ${correctCount} von ${questions.length} Fragen richtig beantwortet.`,
    improvementTips: correct
      ? ['Nutze die Fachbegriffe aus den Fragen aktiv in deinen eigenen Fallvorstellungen.']
      : [
          'Wiederhole die Fachbegriffe aus den falschen Antworten gezielt.',
          'Achte auf klinische Schlüsselwörter wie Lokalisation, Verlauf und Befund.',
        ],
    languageCorrections: corrections,
  };
}

// ---------------------------------------------------------------------------
// Cloze
// ---------------------------------------------------------------------------

export async function evaluateCloze(
  text: string,
  gaps: { correct: string; answer: string }[],
): Promise<Feedback> {
  try {
    if (!isAIAvailable()) {
      return buildClozeFallback(gaps);
    }

    const prompt = `Bewerte die folgenden Lückentext-Antworten:

Text:
${text}

${gaps
  .map(
    (gap, index) =>
      `Lücke ${index + 1}: korrekt = "${gap.correct}" | Antwort = "${gap.answer}"`,
  )
  .join('\n')}

Erstelle das JSON-Feedback.`;

    return normalizeFeedback(await generateJSON<Feedback>(prompt, CLOZE_SYSTEM));
  } catch (error) {
    console.error('[feedbackService] Cloze evaluation failed, using fallback:', error);
    return buildClozeFallback(gaps);
  }
}

function buildClozeFallback(gaps: { correct: string; answer: string }[]): Feedback {
  if (gaps.length === 0) {
    return {
      score: 0,
      correct: false,
      explanation: 'Es wurden keine Lücken übermittelt.',
      improvementTips: ['Bearbeite die Aufgabe erneut und fülle alle Lücken aus.'],
      languageCorrections: [],
    };
  }

  let correctCount = 0;
  const corrections: string[] = [];

  for (let i = 0; i < gaps.length; i++) {
    const gap = gaps[i];
    const isMatch = gap.answer.trim().toLowerCase() === gap.correct.trim().toLowerCase();

    if (isMatch) {
      correctCount++;
      continue;
    }

    corrections.push(
      `Lücke ${i + 1}: Du hast "${gap.answer || 'keine Antwort'}" geschrieben; korrekt wäre "${gap.correct}".`,
    );
  }

  const score = correctCount / gaps.length;

  return {
    score,
    correct: score === 1,
    explanation:
      score === 1
        ? 'Hervorragend. Alle Lücken wurden korrekt ergänzt.'
        : `Du hast ${correctCount} von ${gaps.length} Lücken richtig ausgefüllt.`,
    improvementTips:
      score === 1
        ? ['Sehr gut. Versuche nun, die Begriffe auch in eigenen Sätzen oder Arztbriefen zu verwenden.']
        : [
            'Lies den gesamten Text noch einmal als Ganzes, bevor du die Lücken füllst.',
            'Achte auf medizinische Kollokationen und typische Standardformulierungen.',
          ],
    languageCorrections: corrections,
  };
}

// ---------------------------------------------------------------------------
// Speaking
// ---------------------------------------------------------------------------

export async function evaluateSpeaking(
  scenario: string,
  userResponse: string,
  expectedPoints: string[],
): Promise<SpeakingFeedback> {
  try {
    if (!isAIAvailable()) {
      return buildSpeakingFallback(userResponse, expectedPoints);
    }

    const prompt = `Bewerte die folgende mündliche Antwort eines FSP-Kandidaten:

Szenario:
${scenario}

Erwartete Punkte:
${expectedPoints.map((point, index) => `${index + 1}. ${point}`).join('\n')}

Antwort des Kandidaten:
"${userResponse}"

Erstelle das JSON-Feedback.`;

    return normalizeSpeakingFeedback(await generateJSON<SpeakingFeedback>(prompt, SPEAKING_SYSTEM));
  } catch (error) {
    console.error('[feedbackService] Speaking evaluation failed, using fallback:', error);
    return buildSpeakingFallback(userResponse, expectedPoints);
  }
}

function buildSpeakingFallback(
  userResponse: string,
  expectedPoints: string[],
): SpeakingFeedback {
  const normalizedResponse = userResponse.toLowerCase();
  const coveredPoints: string[] = [];
  const missedPoints: string[] = [];

  for (const point of expectedPoints) {
    const keywords = point
      .toLowerCase()
      .split(/\s+/)
      .filter((word) => word.length > 4);
    const matched = keywords.some((keyword) => normalizedResponse.includes(keyword));

    if (matched) {
      coveredPoints.push(point);
    } else {
      missedPoints.push(point);
    }
  }

  const score =
    expectedPoints.length > 0 ? coveredPoints.length / expectedPoints.length : 0.5;

  return {
    score,
    correct: score >= 0.8,
    explanation:
      score >= 0.7
        ? `Solide Antwort. Du hast ${coveredPoints.length} von ${expectedPoints.length} wichtigen Punkten angesprochen.`
        : `Du hast ${coveredPoints.length} von ${expectedPoints.length} wichtigen Punkten angesprochen. Antworte strukturierter und vollständiger.`,
    improvementTips: [
      'Beginne mit einer kurzen, professionellen Einleitung.',
      'Arbeite die erwarteten Punkte systematisch ab.',
      'Schließe mit einer kurzen Zusammenfassung oder einem nächsten Schritt.',
    ],
    languageCorrections:
      userResponse.trim().length < 60
        ? ['Deine Antwort ist sehr kurz. Formuliere vollständige, patientengerechte Sätze.']
        : [],
    pronunciationTips: [
      'Sprich langsam und deutlich, besonders bei Fachbegriffen.',
      'Setze kurze Sprechpausen zwischen Anamnese-Blöcken.',
    ],
    alternativeFormulations: [
      'Ich möchte Ihnen kurz erklären, wie wir weiter vorgehen.',
      'Könnten Sie mir bitte genauer beschreiben, seit wann die Beschwerden bestehen?',
      'Ich fasse das kurz für Sie zusammen.',
    ],
    medicalTerminologyFeedback: [
      score >= 0.7
        ? 'Die Fachsprache ist bereits gut erkennbar. Arbeite an noch präziserer Wortwahl.'
        : 'Nutze häufiger klinische Begriffe wie Anamnese, Verlauf, Befund oder Procedere.',
    ],
    coveredPoints,
    missedPoints,
  };
}
