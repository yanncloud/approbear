import { generateJSON, isAIAvailable } from './aiClient';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DialogueTurn {
  speaker: 'patient' | 'instruction';
  text: string;
}

export interface VocabularyQuestion {
  question: string;
  options: string[];
  correctIndex: number;
}

export interface ClinicalScenario {
  scenario: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface SimulatedTestContent {
  title: string;
  description: string;
  duration: number;
  sections: {
    patientDialogue: {
      title: string;
      instruction: string;
      patientProfile: {
        name: string;
        age: number;
        gender: string;
        chiefComplaint: string;
        history: string;
      };
      dialogueTurns: DialogueTurn[];
      expectedCoverage: string[];
    };
    vocabulary: {
      title: string;
      instruction: string;
      questions: VocabularyQuestion[];
    };
    clinicalScenarios: {
      title: string;
      instruction: string;
      scenarios: ClinicalScenario[];
    };
  };
}

export interface SectionScore {
  section: string;
  score: number;
  maxScore: number;
  percentage: number;
  feedback: string;
}

export interface TestResult {
  overallScore: number;
  overallPercentage: number;
  passed: boolean;
  sectionScores: SectionScore[];
  weaknesses: string[];
  recommendations: string[];
  detailedFeedback: string;
}

// ---------------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------------

const GENERATE_SYSTEM = `Du bist ein erfahrener Prüfungsentwickler für die Fachsprachenprüfung (FSP) Medizin. Erstelle eine realistische Prüfungssimulation, die dem tatsächlichen Prüfungsformat entspricht.

Die Simulation soll drei Abschnitte enthalten:
1. Arzt-Patienten-Dialog: Ein realistisches Patientenszenario mit Dialoghinweisen.
2. Fachvokabular: 5 Multiple-Choice-Fragen zu medizinischen Fachbegriffen.
3. Klinische Szenarien: 3 fallbasierte Fragen mit klinischen Entscheidungen.

Antworte ausschließlich mit einem JSON-Objekt im folgenden Format:
{
  "title": "<Titel>",
  "description": "<Beschreibung>",
  "duration": 30,
  "sections": {
    "patientDialogue": {
      "title": "Arzt-Patienten-Gespräch",
      "instruction": "<Anweisung>",
      "patientProfile": {
        "name": "<Name>",
        "age": <Alter>,
        "gender": "<m/w>",
        "chiefComplaint": "<Hauptbeschwerde>",
        "history": "<Kurzanamnese>"
      },
      "dialogueTurns": [
        { "speaker": "instruction", "text": "<Anweisung an den Kandidaten>" },
        { "speaker": "patient", "text": "<Patientenaussage>" },
        ...
      ],
      "expectedCoverage": ["<Erwarteter Punkt 1>", ...]
    },
    "vocabulary": {
      "title": "Medizinisches Fachvokabular",
      "instruction": "<Anweisung>",
      "questions": [
        {
          "question": "<Frage>",
          "options": ["<Option A>", "<Option B>", "<Option C>", "<Option D>"],
          "correctIndex": <0-3>
        },
        ...
      ]
    },
    "clinicalScenarios": {
      "title": "Klinische Szenarien",
      "instruction": "<Anweisung>",
      "scenarios": [
        {
          "scenario": "<Fallbeschreibung>",
          "question": "<Frage>",
          "options": ["<A>", "<B>", "<C>", "<D>"],
          "correctIndex": <0-3>,
          "explanation": "<Erklärung>"
        },
        ...
      ]
    }
  }
}`;

const EVALUATE_SYSTEM = `Du bist ein erfahrener Prüfer für die Fachsprachenprüfung (FSP) Medizin. Bewerte die Antworten eines Kandidaten auf eine Prüfungssimulation.

Bewertungskriterien:
- Arzt-Patienten-Gespräch: Vollständigkeit der Anamnese, sprachliche Korrektheit, Empathie, Fachsprache.
- Fachvokabular: Korrekte Zuordnung der Fachbegriffe.
- Klinische Szenarien: Korrektheit der klinischen Entscheidungen und Begründungen.

Die Prüfung gilt als bestanden bei >= 60% Gesamtpunktzahl.

Antworte ausschließlich mit einem JSON-Objekt:
{
  "overallScore": <Punkte>,
  "overallPercentage": <0-100>,
  "passed": <true|false>,
  "sectionScores": [
    {
      "section": "<Abschnittsname>",
      "score": <Punkte>,
      "maxScore": <Maximalpunktzahl>,
      "percentage": <0-100>,
      "feedback": "<Feedback>"
    }
  ],
  "weaknesses": ["<Schwäche 1>", ...],
  "recommendations": ["<Empfehlung 1>", ...],
  "detailedFeedback": "<Ausführliches Feedback auf Deutsch, 3-5 Sätze>"
}`;

// ---------------------------------------------------------------------------
// Service: Generate Test
// ---------------------------------------------------------------------------

/**
 * Generate a simulated Fachsprachenprüfung test using Gemini.
 * Falls back to a hand-crafted test when AI is unavailable.
 */
export async function generateTest(
  level: string,
  specialty: string,
): Promise<SimulatedTestContent> {
  try {
    if (!isAIAvailable()) {
      return buildFallbackTest(level, specialty);
    }

    const spec =
      specialty === 'dentistry' ? 'Zahnmedizin' : 'Humanmedizin';

    const prompt = `Erstelle eine Fachsprachenprüfungs-Simulation für folgende Parameter:

Sprachniveau: ${level}
Fachrichtung: ${spec}

Die Simulation soll prüfungsnah und anspruchsvoll sein. Das Patientenszenario soll realistisch und klinisch relevant sein. Die Vokabelfragen sollen häufig geprüfte Begriffe abdecken. Die klinischen Szenarien sollen Alltagssituationen aus der ${spec} widerspiegeln.

Erstelle das JSON.`;

    return await generateJSON<SimulatedTestContent>(prompt, GENERATE_SYSTEM);
  } catch (error) {
    console.error('[simulationService] Test generation failed, using fallback:', error);
    return buildFallbackTest(level, specialty);
  }
}

// ---------------------------------------------------------------------------
// Service: Evaluate Test
// ---------------------------------------------------------------------------

/**
 * Evaluate a candidate's test answers against the test content.
 * Falls back to a deterministic evaluation when AI is unavailable.
 */
export async function evaluateTest(
  testContent: SimulatedTestContent,
  answers: {
    dialogueResponse?: string;
    vocabularyAnswers?: number[];
    scenarioAnswers?: number[];
  },
): Promise<TestResult> {
  try {
    if (!isAIAvailable()) {
      return buildFallbackEvaluation(testContent, answers);
    }

    const prompt = `Bewerte die folgenden Prüfungsantworten:

## Prüfungsinhalt
${JSON.stringify(testContent, null, 2)}

## Antworten des Kandidaten

### Arzt-Patienten-Gespräch (freie Antwort)
${answers.dialogueResponse ?? '(Keine Antwort)'}

### Fachvokabular (gewählte Optionen, 0-basiert)
${JSON.stringify(answers.vocabularyAnswers ?? [])}

### Klinische Szenarien (gewählte Optionen, 0-basiert)
${JSON.stringify(answers.scenarioAnswers ?? [])}

Erstelle das JSON-Bewertungsergebnis.`;

    return await generateJSON<TestResult>(prompt, EVALUATE_SYSTEM);
  } catch (error) {
    console.error('[simulationService] Test evaluation failed, using fallback:', error);
    return buildFallbackEvaluation(testContent, answers);
  }
}

// ---------------------------------------------------------------------------
// Fallback: Generate Test
// ---------------------------------------------------------------------------

function buildFallbackTest(level: string, _specialty: string): SimulatedTestContent {
  return {
    title: `FSP-Simulation – Niveau ${level}`,
    description:
      'Simulierte Fachsprachenprüfung mit Arzt-Patienten-Gespräch, Fachvokabular und klinischen Szenarien.',
    duration: 30,
    sections: {
      patientDialogue: {
        title: 'Arzt-Patienten-Gespräch',
        instruction:
          'Führen Sie ein vollständiges Anamnesegespräch mit dem Patienten. ' +
          'Achten Sie auf Struktur, Fachsprache und empathische Kommunikation.',
        patientProfile: {
          name: 'Thomas Weber',
          age: 58,
          gender: 'm',
          chiefComplaint: 'Brustschmerzen und Kurzatmigkeit seit 2 Tagen',
          history:
            'Arterielle Hypertonie seit 10 Jahren, Hyperlipidämie, Raucher (20 Pack-Years). ' +
            'Vater hatte Herzinfarkt mit 55 Jahren.',
        },
        dialogueTurns: [
          {
            speaker: 'instruction',
            text: 'Begrüßen Sie den Patienten und stellen Sie sich vor.',
          },
          {
            speaker: 'patient',
            text: 'Guten Tag, Doktor. Ich habe seit zwei Tagen so ein Drücken auf der Brust und bekomme schlecht Luft.',
          },
          {
            speaker: 'instruction',
            text: 'Erfragen Sie die genauen Beschwerden (Lokalisation, Qualität, Intensität, Ausstrahlung).',
          },
          {
            speaker: 'patient',
            text: 'Es drückt hier vorne auf der Brust, manchmal strahlt es in den linken Arm aus. So eine 6 oder 7 von 10 würde ich sagen.',
          },
          {
            speaker: 'instruction',
            text: 'Fragen Sie nach Begleitsymptomen und Auslösern.',
          },
          {
            speaker: 'patient',
            text: 'Beim Treppensteigen wird es schlimmer. Manchmal schwitze ich auch dabei und mir wird übel. In Ruhe geht es meistens.',
          },
          {
            speaker: 'instruction',
            text: 'Erheben Sie die Vorerkrankungen, Medikation und Allergien.',
          },
          {
            speaker: 'patient',
            text: 'Ich nehme schon seit Jahren Tabletten gegen den Bluthochdruck – Ramipril und so einen Blutfettsenker. Allergien habe ich keine.',
          },
          {
            speaker: 'instruction',
            text: 'Erheben Sie die Sozialanamnese und Familienanamnese.',
          },
          {
            speaker: 'patient',
            text: 'Ich bin Bauingenieur, verheiratet, zwei erwachsene Kinder. Ich rauche seit etwa 30 Jahren, so eine Schachtel am Tag. Mein Vater hatte einen Herzinfarkt mit 55.',
          },
          {
            speaker: 'instruction',
            text: 'Fassen Sie zusammen und erklären Sie das weitere Vorgehen.',
          },
        ],
        expectedCoverage: [
          'Professionelle Begrüßung und Vorstellung',
          'Schmerzanamnese (OPQRST)',
          'Begleitsymptome erfragt',
          'Vorerkrankungen erhoben',
          'Medikamentenanamnese',
          'Allergiestatus',
          'Sozialanamnese (Beruf, Familie, Nikotin)',
          'Familienanamnese (kardiovaskuläres Risiko)',
          'Zusammenfassung',
          'Weiteres Procedere erklärt (EKG, Labor, ggf. Herzkatheter)',
        ],
      },
      vocabulary: {
        title: 'Medizinisches Fachvokabular',
        instruction:
          'Wählen Sie die korrekte Antwort für jede Frage.',
        questions: [
          {
            question: 'Was ist die deutsche Bezeichnung für "Myokardinfarkt"?',
            options: ['Schlaganfall', 'Herzinfarkt', 'Lungenembolie', 'Herzinsuffizienz'],
            correctIndex: 1,
          },
          {
            question: 'Welcher Fachbegriff beschreibt "Bluthochdruck"?',
            options: ['Hypotonie', 'Hypertonie', 'Hyperglykämie', 'Hyperthermie'],
            correctIndex: 1,
          },
          {
            question: '"Der Patient klagt über Dyspnoe." – Was hat der Patient?',
            options: ['Schmerzen', 'Schwindel', 'Atemnot', 'Durchfall'],
            correctIndex: 2,
          },
          {
            question: 'Was bedeutet "Auskultation"?',
            options: [
              'Blutdruckmessung',
              'Abhören mit dem Stethoskop',
              'Blutentnahme',
              'Ultraschalluntersuchung',
            ],
            correctIndex: 1,
          },
          {
            question: 'Welche Untersuchung wird mit "EKG" abgekürzt?',
            options: [
              'Elektrokardiogramm',
              'Echokardiographie',
              'Elektroenzephalogramm',
              'Elektroneurographie',
            ],
            correctIndex: 0,
          },
        ],
      },
      clinicalScenarios: {
        title: 'Klinische Szenarien',
        instruction:
          'Lesen Sie das Szenario und wählen Sie die beste Vorgehensweise.',
        scenarios: [
          {
            scenario:
              'Ein 65-jähriger Patient wird mit akuten Brustschmerzen in die Notaufnahme eingeliefert. Das EKG zeigt ST-Hebungen in den Ableitungen II, III und aVF. Troponin I ist erhöht.',
            question: 'Welche Diagnose ist am wahrscheinlichsten?',
            options: [
              'Instabile Angina pectoris',
              'Akuter Hinterwandinfarkt (STEMI)',
              'Lungenembolie',
              'Perikarditis',
            ],
            correctIndex: 1,
            explanation:
              'ST-Hebungen in II, III und aVF mit positivem Troponin sprechen für einen akuten Hinterwandinfarkt (inferiorer STEMI). Eine sofortige Herzkatheteruntersuchung ist indiziert.',
          },
          {
            scenario:
              'Eine 45-jährige Patientin klagt seit drei Tagen über Fieber (39°C), produktiven Husten mit gelblich-grünem Sputum und Dyspnoe. Bei der Auskultation hören Sie feinblasige Rasselgeräusche über dem rechten Unterlappen.',
            question: 'Welche diagnostische Maßnahme hat oberste Priorität?',
            options: [
              'CT-Thorax mit Kontrastmittel',
              'Röntgen-Thorax in zwei Ebenen',
              'Bronchoskopie',
              'Lungenfunktionstest',
            ],
            correctIndex: 1,
            explanation:
              'Bei Verdacht auf eine ambulant erworbene Pneumonie ist ein Röntgen-Thorax in zwei Ebenen die Standarddiagnostik der ersten Wahl. Es bestätigt die Diagnose und zeigt die Ausdehnung des Infiltrats.',
          },
          {
            scenario:
              'Ein 72-jähriger Patient mit bekanntem Vorhofflimmern unter Marcumar-Therapie stürzt und schlägt sich den Kopf an. Er ist wach und orientiert, hat aber eine Platzwunde an der Stirn. Der INR-Wert liegt bei 3,8.',
            question: 'Was ist das wichtigste weitere Vorgehen?',
            options: [
              'Platzwunde nähen und nach Hause entlassen',
              'CCT zum Ausschluss einer intrakraniellen Blutung',
              'Marcumar absetzen und Vitamin K geben',
              'Stationäre Aufnahme zur Beobachtung ohne weitere Diagnostik',
            ],
            correctIndex: 1,
            explanation:
              'Bei einem antikoagulierten Patienten mit Kopfverletzung ist eine intrakranielle Blutung auszuschließen. Ein CCT ist zwingend erforderlich, auch wenn der Patient aktuell neurologisch unauffällig ist.',
          },
        ],
      },
    },
  };
}

// ---------------------------------------------------------------------------
// Fallback: Evaluate Test
// ---------------------------------------------------------------------------

function buildFallbackEvaluation(
  testContent: SimulatedTestContent,
  answers: {
    dialogueResponse?: string;
    vocabularyAnswers?: number[];
    scenarioAnswers?: number[];
  },
): TestResult {
  // -- Dialogue scoring (heuristic) --
  const dialogueResponse = answers.dialogueResponse ?? '';
  const expectedPoints = testContent.sections.patientDialogue.expectedCoverage;
  const dialogueLower = dialogueResponse.toLowerCase();
  let dialogueHits = 0;
  for (const point of expectedPoints) {
    const keywords = point
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 4);
    if (keywords.some((kw) => dialogueLower.includes(kw))) {
      dialogueHits++;
    }
  }
  const dialogueMax = 40;
  const dialogueScore =
    expectedPoints.length > 0
      ? Math.round((dialogueHits / expectedPoints.length) * dialogueMax)
      : 0;

  // -- Vocabulary scoring --
  const vocabQuestions = testContent.sections.vocabulary.questions;
  const vocabAnswers = answers.vocabularyAnswers ?? [];
  let vocabCorrect = 0;
  for (let i = 0; i < vocabQuestions.length; i++) {
    if (vocabAnswers[i] === vocabQuestions[i].correctIndex) {
      vocabCorrect++;
    }
  }
  const vocabMax = 30;
  const vocabScore =
    vocabQuestions.length > 0
      ? Math.round((vocabCorrect / vocabQuestions.length) * vocabMax)
      : 0;

  // -- Clinical scenario scoring --
  const scenarios = testContent.sections.clinicalScenarios.scenarios;
  const scenarioAnswers = answers.scenarioAnswers ?? [];
  let scenarioCorrect = 0;
  for (let i = 0; i < scenarios.length; i++) {
    if (scenarioAnswers[i] === scenarios[i].correctIndex) {
      scenarioCorrect++;
    }
  }
  const scenarioMax = 30;
  const scenarioScore =
    scenarios.length > 0
      ? Math.round((scenarioCorrect / scenarios.length) * scenarioMax)
      : 0;

  // -- Overall --
  const totalMax = dialogueMax + vocabMax + scenarioMax;
  const totalScore = dialogueScore + vocabScore + scenarioScore;
  const overallPercentage = Math.round((totalScore / totalMax) * 100);
  const passed = overallPercentage >= 60;

  // Identify weaknesses
  const weaknesses: string[] = [];
  if (dialogueScore / dialogueMax < 0.6) {
    weaknesses.push('Arzt-Patienten-Kommunikation: Nicht alle Anamnesebereiche abgedeckt.');
  }
  if (vocabScore / vocabMax < 0.6) {
    weaknesses.push('Medizinisches Fachvokabular: Lücken bei der Zuordnung von Fachbegriffen.');
  }
  if (scenarioScore / scenarioMax < 0.6) {
    weaknesses.push('Klinische Entscheidungsfindung: Unsicherheiten bei der Beurteilung klinischer Szenarien.');
  }

  const recommendations: string[] = [];
  if (weaknesses.length === 0) {
    recommendations.push(
      'Hervorragende Leistung! Fokussiere dich auf die Verfeinerung deiner Ausdrucksweise.',
    );
  } else {
    if (dialogueScore / dialogueMax < 0.6) {
      recommendations.push(
        'Übe vollständige Anamnesegespräche mit strukturiertem Vorgehen (OPQRST, Vegetativ, VE, Medikation, Allergie, Sozial, Familie).',
      );
    }
    if (vocabScore / vocabMax < 0.6) {
      recommendations.push(
        'Wiederhole medizinische Fachbegriffe mit Karteikarten und kontextbezogenen Übungen.',
      );
    }
    if (scenarioScore / scenarioMax < 0.6) {
      recommendations.push(
        'Arbeite klinische Fallbeispiele durch, um dein klinisches Entscheidungsvermögen in der Fachsprache zu stärken.',
      );
    }
  }

  return {
    overallScore: totalScore,
    overallPercentage,
    passed,
    sectionScores: [
      {
        section: 'Arzt-Patienten-Gespräch',
        score: dialogueScore,
        maxScore: dialogueMax,
        percentage: Math.round((dialogueScore / dialogueMax) * 100),
        feedback:
          dialogueScore / dialogueMax >= 0.6
            ? 'Gute Gesprächsführung! Achte weiterhin auf Vollständigkeit und Empathie.'
            : 'Es fehlen wichtige Bestandteile der Anamnese. Übe die systematische Gesprächsführung.',
      },
      {
        section: 'Medizinisches Fachvokabular',
        score: vocabScore,
        maxScore: vocabMax,
        percentage: Math.round((vocabScore / vocabMax) * 100),
        feedback:
          vocabScore / vocabMax >= 0.6
            ? 'Solides Vokabelwissen! Erweitere deinen Wortschatz kontinuierlich.'
            : 'Es bestehen Lücken im Fachvokabular. Regelmäßiges Wiederholen wird empfohlen.',
      },
      {
        section: 'Klinische Szenarien',
        score: scenarioScore,
        maxScore: scenarioMax,
        percentage: Math.round((scenarioScore / scenarioMax) * 100),
        feedback:
          scenarioScore / scenarioMax >= 0.6
            ? 'Gute klinische Urteilsfähigkeit in der Fachsprache!'
            : 'Die klinischen Szenarien bereiten noch Schwierigkeiten. Übe mit weiteren Fallbeispielen.',
      },
    ],
    weaknesses,
    recommendations,
    detailedFeedback: passed
      ? `Herzlichen Glückwunsch! Du hast die Prüfungssimulation mit ${overallPercentage}% bestanden. ` +
        'Deine Leistung zeigt ein gutes Verständnis der Fachsprache und klinischen Kommunikation. ' +
        'Arbeite weiter an den identifizierten Schwächen, um dein Ergebnis in der echten Prüfung noch zu verbessern.'
      : `Du hast ${overallPercentage}% erreicht. Zum Bestehen sind mindestens 60% erforderlich. ` +
        'Lass dich nicht entmutigen – die FSP ist anspruchsvoll und erfordert gezielte Vorbereitung. ' +
        'Fokussiere dich auf die Bereiche mit den niedrigsten Punktzahlen und übe regelmäßig.',
  };
}
