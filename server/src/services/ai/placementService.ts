import { generateJSON, isAIAvailable } from './aiClient';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Answers collected during the onboarding placement test. */
export interface PlacementAnswers {
  /** Self-assessment block from onboarding */
  selfAssessment: {
    currentLevel: string;
    yearsStudying: number;
    medicalExperience: string;
    targetExam: string;
  };
  /** Medical vocabulary quiz answers */
  vocabulary: { questionId: string; answer: string }[];
  /** Reading comprehension answers */
  comprehension: { questionId: string; answer: string }[];
  /** Situational / clinical scenario answers */
  situational: { questionId: string; answer: string }[];
  /** Free-text writing sample (e.g. short Arztbrief or Anamnese summary) */
  freeText: string;
}

/** Result returned after placement evaluation. */
export interface PlacementResult {
  /** CEFR level: A1 | A2 | B1 | B2 | C1 | C2 */
  estimatedLevel: string;
  /** Confidence of the estimate (0.0 – 1.0) */
  confidence: number;
  /** Identified strengths in medical German */
  strengths: string[];
  /** Identified weaknesses */
  weaknesses: string[];
  /** Recommended specialty track: general_medicine | dentistry */
  recommendedTrack: string;
  /** ID/slug of the first unit to start with */
  recommendedFirstUnit: string;
  /** Human-readable explanation of the result */
  explanation: string;
}

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

const SYSTEM_INSTRUCTION = `Du bist ein erfahrener Prüfer und Sprachcoach für die Fachsprachenprüfung (FSP) Medizin in Deutschland. Deine Aufgabe ist es, das medizinische Deutschniveau eines Kandidaten anhand seiner Einstufungstest-Antworten präzise einzuschätzen.

Bewerte die folgenden Dimensionen:
1. Medizinischer Wortschatz – Kenntnis klinischer Fachbegriffe, Anatomie, Symptome, Diagnosen.
2. Leseverständnis – Verständnis medizinischer Texte (Arztbriefe, Befunde, Leitlinien).
3. Situative Kompetenz – Fähigkeit, in klinischen Gesprächssituationen (Anamnese, Aufklärung, Visite) angemessen zu reagieren.
4. Schriftlicher Ausdruck – Grammatik, Fachsprache und Struktur im freien Text.
5. Selbsteinschätzung – Vergleiche die Selbsteinschätzung mit der tatsächlichen Leistung.

Antworte ausschließlich mit einem JSON-Objekt im folgenden Format (keine weiteren Erklärungen):
{
  "estimatedLevel": "<A1|A2|B1|B2|C1|C2>",
  "confidence": <0.0-1.0>,
  "strengths": ["<Stärke 1>", "<Stärke 2>", ...],
  "weaknesses": ["<Schwäche 1>", "<Schwäche 2>", ...],
  "recommendedTrack": "<general_medicine|dentistry>",
  "recommendedFirstUnit": "<unit-slug>",
  "explanation": "<Ausführliche Erklärung auf Deutsch, 3-5 Sätze>"
}`;

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

/**
 * Evaluate placement test answers using Gemini and return a structured result.
 * Falls back to a deterministic mock when the AI is unavailable.
 */
export async function evaluatePlacement(
  answers: PlacementAnswers,
): Promise<PlacementResult> {
  try {
    if (!isAIAvailable()) {
      return buildFallbackResult(answers);
    }

    const prompt = `Bitte bewerte die folgenden Einstufungstest-Antworten eines Kandidaten für die Fachsprachenprüfung Medizin.

## Selbsteinschätzung
${JSON.stringify(answers.selfAssessment, null, 2)}

## Medizinischer Wortschatz (Multiple Choice)
${JSON.stringify(answers.vocabulary, null, 2)}

## Leseverständnis
${JSON.stringify(answers.comprehension, null, 2)}

## Situative Kompetenz
${JSON.stringify(answers.situational, null, 2)}

## Freier Text (Schriftprobe)
${answers.freeText}

Erstelle die JSON-Bewertung.`;

    return await generateJSON<PlacementResult>(prompt, SYSTEM_INSTRUCTION);
  } catch (error) {
    console.error('[placementService] AI evaluation failed, using fallback:', error);
    return buildFallbackResult(answers);
  }
}

// ---------------------------------------------------------------------------
// Fallback
// ---------------------------------------------------------------------------

function buildFallbackResult(answers: PlacementAnswers): PlacementResult {
  // Use the self-assessment as a starting point; default to B1
  const level = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(answers.selfAssessment.currentLevel)
    ? answers.selfAssessment.currentLevel
    : 'B1';
  const recommendedTrack =
    answers.selfAssessment.targetExam === 'fsp_zahnmedizin'
      ? 'dentistry'
      : 'general_medicine';

  return {
    estimatedLevel: level,
    confidence: 0.6,
    strengths: [
      'Grundlegende medizinische Begriffe vorhanden',
      'Bereitschaft zur Selbsteinschätzung',
    ],
    weaknesses: [
      'Fachsprachliche Genauigkeit bei klinischen Szenarien',
      'Grammatikalische Sicherheit im schriftlichen Ausdruck',
      'Verständnis komplexer Arztbriefe',
    ],
    recommendedTrack,
    recommendedFirstUnit: 'gespraechseinstieg',
    explanation:
      `Basierend auf deiner Selbsteinschätzung (${level}) und den vorliegenden Antworten ` +
      'schätzen wir dein medizinisches Deutschniveau vorläufig auf ' +
      `${level} ein. Diese Einschätzung dient als Ausgangspunkt – dein Lernpfad ` +
      'wird sich dynamisch an deine Fortschritte anpassen. Wir empfehlen, mit den ' +
      'Grundlagen der Arzt-Patienten-Kommunikation zu beginnen und gezielt an ' +
      'Fachvokabular sowie schriftlichem Ausdruck zu arbeiten.',
  };
}
