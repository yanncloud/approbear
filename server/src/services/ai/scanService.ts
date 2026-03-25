import { generateJSON, isAIAvailable } from './aiClient';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DifficultTerm {
  /** The term as it appears in the text */
  term: string;
  /** Definition / explanation */
  definition: string;
  /** Example usage in a medical context */
  example: string;
}

export interface TextAnalysis {
  /** Plain-language explanation of the text's content */
  explanation: string;
  /** Short summary (2-3 sentences) */
  summary: string;
  /** Difficult or specialised terms with definitions */
  difficultTerms: DifficultTerm[];
  /** Suggestions on how to improve understanding or writing at this level */
  improvementSuggestions: string[];
  /** Estimated CEFR level of the text */
  textLevel: string;
  /** How well the text matches the user's current level */
  levelAssessment: string;
}

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

const SYSTEM_INSTRUCTION = `Du bist ein Experte für medizinisches Deutsch und hilfst internationalen Ärztinnen und Ärzten, medizinische Texte zu verstehen und ihre Fachsprache zu verbessern.

Analysiere den folgenden medizinischen Text und erstelle eine detaillierte Analyse. Berücksichtige das angegebene Sprachniveau des Nutzers.

Antworte ausschließlich mit einem JSON-Objekt im folgenden Format:
{
  "explanation": "<Ausführliche Erklärung des Textinhalts in einfacher Sprache, 3-5 Sätze>",
  "summary": "<Kurze Zusammenfassung in 2-3 Sätzen>",
  "difficultTerms": [
    {
      "term": "<Fachbegriff>",
      "definition": "<Definition auf Deutsch, verständlich>",
      "example": "<Beispielsatz mit dem Begriff>"
    },
    ...
  ],
  "improvementSuggestions": [
    "<Vorschlag 1>",
    "<Vorschlag 2>",
    ...
  ],
  "textLevel": "<A1|A2|B1|B2|C1|C2>",
  "levelAssessment": "<Einschätzung, wie gut der Text zum Niveau des Nutzers passt>"
}

Identifiziere mindestens 5 schwierige Fachbegriffe (wenn vorhanden). Gib mindestens 3 Verbesserungsvorschläge. Die Erklärungen sollen an das Niveau des Nutzers angepasst sein.`;

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

/**
 * Analyze a medical German text and return a structured analysis.
 * Falls back to a deterministic analysis when AI is unavailable.
 */
export async function analyzeText(
  text: string,
  level: string,
): Promise<TextAnalysis> {
  try {
    if (!isAIAvailable()) {
      return buildFallbackAnalysis(text, level);
    }

    const prompt = `Analysiere den folgenden medizinischen Text für einen Nutzer auf Sprachniveau ${level}:

---
${text}
---

Erstelle die JSON-Analyse.`;

    return await generateJSON<TextAnalysis>(prompt, SYSTEM_INSTRUCTION);
  } catch (error) {
    console.error('[scanService] Text analysis failed, using fallback:', error);
    return buildFallbackAnalysis(text, level);
  }
}

// ---------------------------------------------------------------------------
// Fallback
// ---------------------------------------------------------------------------

function buildFallbackAnalysis(text: string, level: string): TextAnalysis {
  // Extract potential medical terms heuristically (capitalised words > 6 chars
  // that aren't at the start of a sentence, plus common medical patterns).
  const words = text.split(/\s+/);
  const uniqueTerms = new Set<string>();

  for (const word of words) {
    const clean = word.replace(/[.,;:!?()"]/g, '');
    // Heuristic: long capitalised words or words with common medical suffixes
    if (
      clean.length > 6 &&
      (/^[A-ZÄÖÜ]/.test(clean) || /(?:itis|ose|tomie|ektomie|graphie|skopie|pathie|ämie|algie)$/i.test(clean))
    ) {
      uniqueTerms.add(clean);
    }
  }

  const termList = Array.from(uniqueTerms).slice(0, 8);

  const difficultTerms: DifficultTerm[] = termList.length > 0
    ? termList.map((term) => ({
        term,
        definition: `Medizinischer Fachbegriff – die genaue Erklärung ist derzeit nicht verfügbar. Schlagen Sie den Begriff in einem medizinischen Wörterbuch nach.`,
        example: `"${term}" ist ein häufig verwendeter Begriff in der klinischen Dokumentation.`,
      }))
    : [
        {
          term: 'Anamnese',
          definition: 'Die systematische Befragung des Patienten über seine Krankengeschichte.',
          example: 'Die Anamnese ergab keine Hinweise auf Vorerkrankungen.',
        },
        {
          term: 'Diagnose',
          definition: 'Die Feststellung einer Krankheit durch den Arzt.',
          example: 'Die Diagnose wurde mittels Blutuntersuchung bestätigt.',
        },
        {
          term: 'Befund',
          definition: 'Das Ergebnis einer medizinischen Untersuchung.',
          example: 'Der Befund der Röntgenuntersuchung war unauffällig.',
        },
        {
          term: 'Therapie',
          definition: 'Die Behandlung einer Erkrankung.',
          example: 'Die Therapie umfasst eine antibiotische Behandlung über 7 Tage.',
        },
        {
          term: 'Prognose',
          definition: 'Die ärztliche Einschätzung des voraussichtlichen Krankheitsverlaufs.',
          example: 'Die Prognose ist bei frühzeitiger Behandlung günstig.',
        },
      ];

  // Estimate text level heuristically based on average word length and sentence count
  const sentenceCount = (text.match(/[.!?]+/g) || []).length || 1;
  const avgWordLength =
    words.reduce((sum, w) => sum + w.length, 0) / Math.max(words.length, 1);
  let textLevel: string;
  if (avgWordLength > 8 && words.length / sentenceCount > 15) {
    textLevel = 'C1';
  } else if (avgWordLength > 6) {
    textLevel = 'B2';
  } else {
    textLevel = 'B1';
  }

  const levelOrder = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const userIdx = levelOrder.indexOf(level);
  const textIdx = levelOrder.indexOf(textLevel);
  let levelAssessment: string;
  if (textIdx <= userIdx) {
    levelAssessment =
      `Der Text entspricht ungefähr dem Niveau ${textLevel} und sollte für dein ` +
      `Niveau (${level}) gut verständlich sein.`;
  } else if (textIdx === userIdx + 1) {
    levelAssessment =
      `Der Text liegt leicht über deinem aktuellen Niveau (${level}). ` +
      `Das ist ideal zum Lernen – du wirst gefordert, aber nicht überfordert.`;
  } else {
    levelAssessment =
      `Der Text liegt deutlich über deinem aktuellen Niveau (${level}). ` +
      `Nimm dir Zeit und arbeite die schwierigen Begriffe einzeln durch.`;
  }

  return {
    explanation:
      'Dieser medizinische Text enthält typische Fachsprache aus dem klinischen Alltag. ' +
      'Er beschreibt klinische Sachverhalte unter Verwendung von Fachbegriffen, die in der ' +
      'Arzt-Patienten-Kommunikation und in der medizinischen Dokumentation häufig vorkommen. ' +
      'Eine detaillierte KI-Analyse ist derzeit nicht verfügbar, aber die erkannten ' +
      'Fachbegriffe wurden unten aufgelistet.',
    summary:
      `Der Text umfasst ${words.length} Wörter in ungefähr ${sentenceCount} Sätzen. ` +
      `Er enthält medizinische Fachsprache auf geschätztem Niveau ${textLevel}.`,
    difficultTerms,
    improvementSuggestions: [
      'Markiere unbekannte Begriffe und schlage sie in einem medizinischen Fachwörterbuch nach (z.B. Pschyrembel).',
      'Lies den Text mehrmals: erst für das Gesamtverständnis, dann für die Details.',
      'Versuche, den Text in eigenen Worten zusammenzufassen – schriftlich und mündlich.',
      'Erstelle Karteikarten für neue Fachbegriffe und wiederhole sie regelmäßig.',
      'Vergleiche Laien- und Fachbegriffe: Wie würdest du den Inhalt einem Patienten erklären?',
    ],
    textLevel,
    levelAssessment,
  };
}
