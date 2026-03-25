import { generateJSON, isAIAvailable } from './aiClient';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ChallengeData {
  order: number;
  title: string;
  description: string;
  objective: string;
  type: 'ai_speaking' | 'multiple_choice' | 'cloze' | 'mixed';
  difficulty: 'easy' | 'medium' | 'hard';
  /** JSON-serialisable content blob (questions, options, prompts, etc.) */
  content: Record<string, unknown>;
  /** JSON-serialisable expected outcome (correct answers, rubric, etc.) */
  expectedOutcome: Record<string, unknown>;
  xpReward: number;
}

export interface UnitData {
  order: number;
  title: string;
  description: string;
  objective: string;
  xpReward: number;
  challenges: ChallengeData[];
}

export interface LearningPathData {
  level: string;
  specialty: string;
  units: UnitData[];
}

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

const SYSTEM_INSTRUCTION = `Du bist ein Curriculum-Designer für die Fachsprachenprüfung (FSP) Medizin in Deutschland. Deine Aufgabe ist es, einen strukturierten, personalisierten Lernpfad zu erstellen, der einen Kandidaten systematisch auf die FSP vorbereitet.

Jede Einheit (Unit) soll ein klar abgegrenztes Thema der medizinischen Kommunikation abdecken. Pro Einheit gibt es 4-5 Übungen (Challenges) der Typen:
- "ai_speaking": Sprechübung mit KI-Bewertung (z.B. Anamnese-Gespräch simulieren)
- "multiple_choice": Wissensfragen zu Fachvokabular, Grammatik oder Klinik
- "cloze": Lückentext aus medizinischen Dokumenten (Arztbrief, Befund, Aufklärung)
- "mixed": Kombination mehrerer Aufgabentypen

Die Challenges sollen progressive Schwierigkeit haben (easy → medium → hard) und realistische medizinische Szenarien verwenden.

Für das "content"-Feld jeder Challenge erstelle detaillierte Aufgabendaten (Fragen, Optionen, Lücken, Szenarien).
Für das "expectedOutcome"-Feld definiere die korrekten Antworten und Bewertungskriterien.

Antworte ausschließlich mit einem JSON-Objekt im folgenden Format (keine weiteren Erklärungen):
{
  "level": "<CEFR-Level>",
  "specialty": "<Fachrichtung>",
  "units": [
    {
      "order": 1,
      "title": "<Titel>",
      "description": "<Beschreibung>",
      "objective": "<Lernziel>",
      "xpReward": 100,
      "challenges": [
        {
          "order": 1,
          "title": "<Titel>",
          "description": "<Beschreibung>",
          "objective": "<Lernziel>",
          "type": "<ai_speaking|multiple_choice|cloze|mixed>",
          "difficulty": "<easy|medium|hard>",
          "content": { ... },
          "expectedOutcome": { ... },
          "xpReward": 25
        }
      ]
    }
  ]
}`;

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

/**
 * Generate a personalised learning path using Gemini.
 * Falls back to a hand-crafted default path when AI is unavailable.
 */
export async function generateLearningPath(
  level: string,
  specialty: string,
  weaknesses: string[],
): Promise<LearningPathData> {
  try {
    if (!isAIAvailable()) {
      return buildFallbackPath(level, specialty);
    }

    const prompt = `Erstelle einen personalisierten Lernpfad für die Fachsprachenprüfung Medizin mit folgenden Parametern:

## Sprachniveau
${level}

## Fachrichtung
${specialty === 'dentistry' ? 'Zahnmedizin' : 'Allgemeinmedizin / Humanmedizin'}

## Identifizierte Schwächen
${weaknesses.length > 0 ? weaknesses.map((w) => `- ${w}`).join('\n') : '- Keine spezifischen Schwächen bekannt (Standardpfad erstellen)'}

Erstelle 6 Einheiten mit je 4-5 Challenges. Der Pfad soll die Themen abdecken:
1. Gesprächseinstieg & Vorstellung
2. Anamnese-Erhebung
3. Symptome beschreiben & dokumentieren
4. Befunde erklären & Aufklärung
5. Medizinische Fachsprache vertiefen
6. Prüfungssimulation & Gesamtwiederholung

Passe Schwierigkeit und Fokus an das Niveau ${level} und die Schwächen des Kandidaten an.`;

    return await generateJSON<LearningPathData>(prompt, SYSTEM_INSTRUCTION);
  } catch (error) {
    console.error('[learningPathService] AI generation failed, using fallback:', error);
    return buildFallbackPath(level, specialty);
  }
}

// ---------------------------------------------------------------------------
// Fallback
// ---------------------------------------------------------------------------

export function buildFallbackPath(level: string, specialty: string): LearningPathData {
  const spec = specialty === 'dentistry' ? 'Zahnmedizin' : 'Humanmedizin';

  return {
    level,
    specialty,
    units: [
      // ── Unit 1 ─────────────────────────────────────────────────────────
      {
        order: 1,
        title: 'Gesprächseinstieg & Vorstellung',
        description:
          'Lernen Sie, sich professionell vorzustellen, den Patienten zu begrüßen und eine vertrauensvolle Gesprächsatmosphäre aufzubauen.',
        objective:
          'Professionelle Selbstvorstellung und Gesprächseröffnung in der Klinik beherrschen.',
        xpReward: 100,
        challenges: [
          {
            order: 1,
            title: 'Begrüßung & Vorstellung',
            description:
              'Stellen Sie sich einem Patienten als Arzt/Ärztin vor und erklären Sie Ihre Rolle.',
            objective: 'Korrekte Begrüßungsformeln und Vorstellung üben.',
            type: 'ai_speaking' as const,
            difficulty: 'easy' as const,
            content: {
              scenario:
                'Sie sind Assistenzarzt/ärztin in der Inneren Medizin. Ein neuer Patient, Herr Müller (68 Jahre), kommt zur stationären Aufnahme. Begrüßen Sie ihn, stellen Sie sich vor und erklären Sie, was als nächstes passiert.',
              hints: [
                'Nennen Sie Ihren Namen und Ihre Funktion.',
                'Fragen Sie, wie es dem Patienten geht.',
                'Erklären Sie den weiteren Ablauf.',
              ],
            },
            expectedOutcome: {
              requiredElements: [
                'Begrüßung (Guten Tag / Guten Morgen)',
                'Name und Funktion nennen',
                'Höfliche Anrede (Sie-Form)',
                'Ablauf kurz erklären',
              ],
              sampleAnswer:
                'Guten Tag, Herr Müller. Mein Name ist Dr. [Name], ich bin Assistenzarzt in der Inneren Medizin und werde mich heute um Ihre Aufnahme kümmern. Wie geht es Ihnen? Ich werde Ihnen zunächst einige Fragen zu Ihrer Krankengeschichte stellen und danach eine körperliche Untersuchung durchführen.',
            },
            xpReward: 25,
          },
          {
            order: 2,
            title: 'Fachvokabular: Klinikpersonal',
            description:
              'Ordnen Sie die richtigen Bezeichnungen für verschiedene Berufsgruppen im Krankenhaus zu.',
            objective: 'Berufsbezeichnungen im klinischen Umfeld kennen.',
            type: 'multiple_choice' as const,
            difficulty: 'easy' as const,
            content: {
              questions: [
                {
                  question: 'Wer führt in der Regel die Blutentnahme auf Station durch?',
                  options: [
                    'Der Oberarzt',
                    'Die Pflegefachkraft oder der/die Assistenzarzt/ärztin',
                    'Der Chefarzt',
                    'Der Verwaltungsangestellte',
                  ],
                  correctIndex: 1,
                },
                {
                  question: 'Was bedeutet "PJ" im klinischen Kontext?',
                  options: [
                    'Privatjahr',
                    'Praktisches Jahr',
                    'Pflege-Journal',
                    'Prüfungsjahr',
                  ],
                  correctIndex: 1,
                },
                {
                  question: 'Welche Abteilung ist für bildgebende Diagnostik zuständig?',
                  options: ['Pathologie', 'Radiologie', 'Kardiologie', 'Chirurgie'],
                  correctIndex: 1,
                },
              ],
            },
            expectedOutcome: {
              correctIndices: [1, 1, 1],
            },
            xpReward: 20,
          },
          {
            order: 3,
            title: 'Lückentext: Aufnahmeprotokoll',
            description:
              'Vervollständigen Sie ein typisches Aufnahmeprotokoll mit den fehlenden Fachbegriffen.',
            objective: 'Standardformulierungen eines Aufnahmeprotokolls kennen.',
            type: 'cloze' as const,
            difficulty: 'easy' as const,
            content: {
              text: 'Der Patient wurde am ___1___ um 14:30 Uhr auf die Station für ___2___ aufgenommen. Die ___3___ erfolgte durch Dr. Meier. Der Patient klagt über ___4___ im Bereich des rechten Oberbauchs seit drei Tagen. Die ___5___ werden angeordnet.',
              gaps: [
                { id: '1', correct: 'Aufnahmetag', hint: 'Datum der Aufnahme' },
                { id: '2', correct: 'Innere Medizin', hint: 'Fachabteilung' },
                { id: '3', correct: 'Aufnahmeuntersuchung', hint: 'Erste Untersuchung' },
                { id: '4', correct: 'Schmerzen', hint: 'Beschwerden' },
                { id: '5', correct: 'Laboruntersuchungen', hint: 'Blutuntersuchungen' },
              ],
            },
            expectedOutcome: {
              correctAnswers: [
                'Aufnahmetag',
                'Innere Medizin',
                'Aufnahmeuntersuchung',
                'Schmerzen',
                'Laboruntersuchungen',
              ],
            },
            xpReward: 20,
          },
          {
            order: 4,
            title: 'Smalltalk mit Patienten',
            description:
              'Führen Sie ein kurzes, empathisches Gespräch mit einem besorgten Patienten.',
            objective: 'Empathische Kommunikation und aktives Zuhören üben.',
            type: 'ai_speaking' as const,
            difficulty: 'medium' as const,
            content: {
              scenario:
                'Frau Schmidt (52 Jahre) ist sehr nervös vor ihrer geplanten Magenspiegelung. Sie fragt ängstlich, ob das wehtut. Beruhigen Sie die Patientin, erklären Sie den Ablauf verständlich und zeigen Sie Empathie.',
              hints: [
                'Nehmen Sie die Angst ernst.',
                'Erklären Sie den Ablauf einfach.',
                'Erwähnen Sie die Sedierung.',
              ],
            },
            expectedOutcome: {
              requiredElements: [
                'Empathie zeigen',
                'Ablauf verständlich erklären',
                'Sedierung / Beruhigungsmittel erwähnen',
                'Patientin Raum für Fragen geben',
              ],
              sampleAnswer:
                'Ich verstehe, dass Sie besorgt sind, Frau Schmidt. Das ist ganz normal. Bei der Magenspiegelung bekommen Sie ein Beruhigungsmittel, sodass Sie kaum etwas spüren werden. Der gesamte Eingriff dauert nur etwa 10-15 Minuten. Danach ruhen Sie sich noch eine Weile aus. Haben Sie noch weitere Fragen?',
            },
            xpReward: 30,
          },
        ],
      },

      // ── Unit 2 ─────────────────────────────────────────────────────────
      {
        order: 2,
        title: 'Anamnese-Erhebung',
        description:
          'Erlernen Sie die systematische Anamnese: aktuelle Beschwerden, Vorerkrankungen, Medikamente, Allergien und Sozialanamnese.',
        objective: 'Eine vollständige und strukturierte Anamnese auf Deutsch erheben können.',
        xpReward: 120,
        challenges: [
          {
            order: 1,
            title: 'Schmerzanamnese',
            description:
              'Führen Sie eine gezielte Schmerzanamnese bei einem Patienten mit Bauchschmerzen durch.',
            objective: 'Die Schmerzanamnese (Lokalisation, Qualität, Dauer, Intensität) strukturiert abfragen.',
            type: 'ai_speaking' as const,
            difficulty: 'medium' as const,
            content: {
              scenario:
                `Herr Yilmaz (45 Jahre) stellt sich mit Bauchschmerzen vor. Führen Sie eine strukturierte Schmerzanamnese durch. Fragen Sie nach: Lokalisation, Qualität, Intensität (Skala 1-10), zeitlichem Verlauf, Auslösern und lindernden Faktoren.`,
              hints: [
                'Verwenden Sie die Schmerzskala 1-10.',
                'Fragen Sie nach Ausstrahlung.',
                'Erkundigen Sie sich nach Begleitsymptomen.',
              ],
            },
            expectedOutcome: {
              requiredElements: [
                'Lokalisation erfragen',
                'Schmerzqualität (stechend, dumpf, krampfartig)',
                'Intensität (Skala 1-10)',
                'Zeitlicher Verlauf',
                'Auslöser / verstärkende Faktoren',
                'Lindernde Faktoren',
              ],
              sampleAnswer:
                'Herr Yilmaz, wo genau haben Sie die Schmerzen? Können Sie mir zeigen? Wie würden Sie den Schmerz beschreiben – ist er eher stechend, drückend oder krampfartig? Auf einer Skala von 1 bis 10, wobei 10 der stärkste Schmerz ist – wie stark sind die Schmerzen? Seit wann haben Sie die Beschwerden? Strahlen die Schmerzen irgendwohin aus? Gibt es etwas, das die Schmerzen verstärkt oder lindert?',
            },
            xpReward: 30,
          },
          {
            order: 2,
            title: 'Vorerkrankungen & Medikamente',
            description:
              'Fragen Sie systematisch nach Vorerkrankungen, Operationen und aktueller Medikation.',
            objective: 'Eigenanamnese korrekt und vollständig erheben.',
            type: 'multiple_choice' as const,
            difficulty: 'medium' as const,
            content: {
              questions: [
                {
                  question:
                    'Welche Frage ist am besten geeignet, um nach Vorerkrankungen zu fragen?',
                  options: [
                    'Sind Sie krank?',
                    'Haben Sie irgendwelche bekannten Vorerkrankungen?',
                    'Was fehlt Ihnen?',
                    'Waren Sie schon mal im Krankenhaus?',
                  ],
                  correctIndex: 1,
                },
                {
                  question: 'Was gehört NICHT zur Eigenanamnese?',
                  options: [
                    'Voroperationen',
                    'Aktuelle Medikation',
                    'Erkrankungen der Eltern',
                    'Allergien',
                  ],
                  correctIndex: 2,
                },
                {
                  question: 'Wie fragt man korrekt nach Allergien?',
                  options: [
                    'Haben Sie gegen etwas eine Allergie?',
                    'Sind Ihnen Allergien oder Unverträglichkeiten bekannt?',
                    'Sind Sie allergisch?',
                    'Vertragen Sie alles?',
                  ],
                  correctIndex: 1,
                },
                {
                  question:
                    'Welche Abkürzung steht in der Anamnese für "Zustand nach"?',
                  options: ['ZN', 'Z.n.', 'Z/N', 'ZuN'],
                  correctIndex: 1,
                },
              ],
            },
            expectedOutcome: {
              correctIndices: [1, 2, 1, 1],
            },
            xpReward: 20,
          },
          {
            order: 3,
            title: 'Lückentext: Anamnesebogen',
            description:
              'Füllen Sie einen typischen Anamnesebogen mit den korrekten Fachbegriffen aus.',
            objective: 'Standardisierte Formulierungen im Anamnesebogen beherrschen.',
            type: 'cloze' as const,
            difficulty: 'medium' as const,
            content: {
              text: 'Der Patient berichtet über seit zwei Wochen bestehende ___1___ im Bereich der Lendenwirbelsäule. An ___2___ sind ein arterieller Hypertonus sowie ein Diabetes mellitus Typ 2 bekannt. Die aktuelle ___3___ umfasst Metformin 1000 mg und Ramipril 5 mg. ___4___ sind keine bekannt. In der ___5___ finden sich ein Herzinfarkt des Vaters mit 55 Jahren.',
              gaps: [
                { id: '1', correct: 'Rückenschmerzen', hint: 'Beschwerden im Rücken' },
                { id: '2', correct: 'Vorerkrankungen', hint: 'Bekannte Erkrankungen' },
                { id: '3', correct: 'Medikation', hint: 'Medikamente' },
                { id: '4', correct: 'Allergien', hint: 'Unverträglichkeiten' },
                { id: '5', correct: 'Familienanamnese', hint: 'Erkrankungen in der Familie' },
              ],
            },
            expectedOutcome: {
              correctAnswers: [
                'Rückenschmerzen',
                'Vorerkrankungen',
                'Medikation',
                'Allergien',
                'Familienanamnese',
              ],
            },
            xpReward: 25,
          },
          {
            order: 4,
            title: 'Sozialanamnese erheben',
            description:
              'Fragen Sie einfühlsam nach Beruf, Lebenssituation, Genussmitteln und psychosozialen Faktoren.',
            objective: 'Sozialanamnese professionell und einfühlsam durchführen.',
            type: 'ai_speaking' as const,
            difficulty: 'medium' as const,
            content: {
              scenario:
                'Frau Becker (60 Jahre) kommt wegen chronischer Müdigkeit. Erheben Sie die Sozialanamnese: Beruf, Familienstand, Wohnsituation, Rauch- und Trinkgewohnheiten, Stressfaktoren.',
              hints: [
                'Formulieren Sie Fragen zu Genussmitteln sensibel.',
                'Fragen Sie nach dem Beruf und möglicher Belastung.',
                'Erkundigen Sie sich nach der häuslichen Situation.',
              ],
            },
            expectedOutcome: {
              requiredElements: [
                'Beruf erfragen',
                'Familienstand / Wohnsituation',
                'Rauchgewohnheiten',
                'Alkoholkonsum',
                'Stressfaktoren / psychosoziale Belastung',
              ],
              sampleAnswer:
                'Frau Becker, ich würde gerne noch einige Fragen zu Ihrem Alltag stellen, um mir ein besseres Bild zu machen. Was arbeiten Sie beruflich? Wie ist Ihre familiäre Situation – leben Sie allein oder mit jemandem zusammen? Rauchen Sie oder haben Sie früher geraucht? Wie sieht es mit Alkohol aus – trinken Sie gelegentlich? Fühlen Sie sich im Alltag besonders belastet oder gestresst?',
            },
            xpReward: 30,
          },
          {
            order: 5,
            title: 'Anamnese zusammenfassen',
            description:
              'Fassen Sie die erhobene Anamnese mündlich für den Oberarzt zusammen.',
            objective: 'Anamnese strukturiert und fachsprachlich korrekt präsentieren.',
            type: 'ai_speaking' as const,
            difficulty: 'hard' as const,
            content: {
              scenario:
                `Sie haben die Anamnese bei Herrn Yilmaz erhoben: 45 Jahre, männlich, seit 3 Tagen Schmerzen im rechten Oberbauch, kolikartig, Intensität 7/10, Übelkeit, kein Erbrechen, kein Fieber. VE: Cholezystolithiasis bekannt. Medikation: Ibuprofen bei Bedarf. Keine Allergien. Fassen Sie dies strukturiert für Ihren Oberarzt zusammen.`,
              hints: [
                'Beginnen Sie mit demografischen Daten.',
                'Strukturieren Sie: aktuelle Beschwerden, VE, Medikation, Allergien.',
                'Verwenden Sie Fachsprache.',
              ],
            },
            expectedOutcome: {
              requiredElements: [
                'Demografische Daten (Alter, Geschlecht)',
                'Aktuelle Beschwerden strukturiert',
                'Vorerkrankungen',
                'Medikation',
                'Allergiestatus',
                'Fachsprachliche Formulierung',
              ],
              sampleAnswer:
                'Ich stelle Ihnen Herrn Yilmaz vor, 45 Jahre alt. Der Patient stellt sich mit seit drei Tagen bestehenden kolikartigen Schmerzen im rechten Oberbauch vor, Intensität 7 von 10. Begleitend besteht Übelkeit, kein Erbrechen, kein Fieber. An Vorerkrankungen ist eine Cholezystolithiasis bekannt. Die aktuelle Bedarfsmedikation umfasst Ibuprofen. Allergien sind nicht bekannt.',
            },
            xpReward: 35,
          },
        ],
      },

      // ── Unit 3 ─────────────────────────────────────────────────────────
      {
        order: 3,
        title: 'Symptome beschreiben & dokumentieren',
        description:
          'Lernen Sie, Symptome präzise zu beschreiben, zu dokumentieren und in Befundberichten zu verwenden.',
        objective:
          'Symptome fachsprachlich korrekt benennen und in schriftlicher Form dokumentieren können.',
        xpReward: 120,
        challenges: [
          {
            order: 1,
            title: 'Symptome zuordnen',
            description: 'Ordnen Sie Laien-Beschreibungen den korrekten Fachbegriffen zu.',
            objective: 'Übersetzung zwischen Laien- und Fachsprache beherrschen.',
            type: 'multiple_choice' as const,
            difficulty: 'medium' as const,
            content: {
              questions: [
                {
                  question: 'Der Patient sagt: "Mir ist ständig schwindelig." – Welcher Fachbegriff passt?',
                  options: ['Dyspnoe', 'Vertigo', 'Synkope', 'Nausea'],
                  correctIndex: 1,
                },
                {
                  question: '"Ich habe Luftnot beim Treppensteigen." – Fachbegriff?',
                  options: ['Belastungsdyspnoe', 'Orthopnoe', 'Ruhedyspnoe', 'Stridor'],
                  correctIndex: 0,
                },
                {
                  question: '"Ich muss nachts ständig zur Toilette." – Fachbegriff?',
                  options: ['Polyurie', 'Nykturie', 'Dysurie', 'Oligurie'],
                  correctIndex: 1,
                },
                {
                  question: '"Mein Herz schlägt manchmal ganz unregelmäßig." – Fachbegriff?',
                  options: ['Tachykardie', 'Bradykardie', 'Palpitationen / Arrhythmie', 'Angina pectoris'],
                  correctIndex: 2,
                },
              ],
            },
            expectedOutcome: {
              correctIndices: [1, 0, 1, 2],
            },
            xpReward: 20,
          },
          {
            order: 2,
            title: 'Befund diktieren',
            description:
              'Diktieren Sie einen körperlichen Untersuchungsbefund basierend auf den vorgegebenen Befunden.',
            objective: 'Untersuchungsbefunde fachsprachlich formulieren und strukturieren.',
            type: 'ai_speaking' as const,
            difficulty: 'medium' as const,
            content: {
              scenario:
                `Diktieren Sie den folgenden Untersuchungsbefund: Patient wach, orientiert. Herz: regelmäßig, keine Herzgeräusche. Lunge: vesikuläres Atemgeräusch beidseits, keine Rasselgeräusche. Abdomen: weich, Druckschmerz im rechten Oberbauch, keine Abwehrspannung. Extremitäten: keine Ödeme.`,
              hints: [
                'Verwenden Sie die Standardreihenfolge: Allgemein, Herz, Lunge, Abdomen, Extremitäten.',
                'Nutzen Sie Fachbegriffe.',
                'Diktieren Sie in kurzen, klaren Sätzen.',
              ],
            },
            expectedOutcome: {
              requiredElements: [
                'Allgemeinzustand beschrieben',
                'Herzbefund',
                'Lungenbefund',
                'Abdominalbefund',
                'Extremitätenbefund',
                'Fachsprachliche Korrektheit',
              ],
              sampleAnswer:
                'Allgemeinzustand: Patient wach, allseits orientiert. Kardialer Befund: Herztöne regelmäßig, rein, keine pathologischen Herzgeräusche. Pulmonaler Befund: Vesikuläres Atemgeräusch beidseits, keine Rasselgeräusche, keine Dyspnoe. Abdomen: Bauchdecke weich, Druckschmerz im rechten Oberbauch, kein Loslassschmerz, keine Abwehrspannung, Darmgeräusche regelrecht. Extremitäten: Keine peripheren Ödeme, Pulse peripher tastbar.',
            },
            xpReward: 30,
          },
          {
            order: 3,
            title: 'Lückentext: Arztbrief – Befundteil',
            description:
              'Vervollständigen Sie den Befundteil eines Arztbriefes.',
            objective: 'Arztbrief-Formulierungen im Befundteil kennen.',
            type: 'cloze' as const,
            difficulty: 'medium' as const,
            content: {
              text: 'Bei der ___1___ zeigt sich ein wacher, ___2___ Patient in leicht reduziertem Allgemeinzustand. Die ___3___ ergab einen Druckschmerz im rechten Oberbauch ohne ___4___. Die ___5___ waren unauffällig.',
              gaps: [
                { id: '1', correct: 'körperlichen Untersuchung', hint: 'Klinische Untersuchung' },
                { id: '2', correct: 'orientierter', hint: 'weiß wo/wann/wer er ist' },
                { id: '3', correct: 'Palpation', hint: 'Abtasten des Bauches' },
                { id: '4', correct: 'Abwehrspannung', hint: 'Zeichen für Peritonitis' },
                { id: '5', correct: 'Laborwerte', hint: 'Blutuntersuchung' },
              ],
            },
            expectedOutcome: {
              correctAnswers: [
                'körperlichen Untersuchung',
                'orientierter',
                'Palpation',
                'Abwehrspannung',
                'Laborwerte',
              ],
            },
            xpReward: 25,
          },
          {
            order: 4,
            title: 'Symptomverlauf beschreiben',
            description:
              'Beschreiben Sie den zeitlichen Verlauf von Symptomen eines Patienten mit Pneumonie.',
            objective: 'Zeitliche Verläufe fachsprachlich korrekt formulieren.',
            type: 'ai_speaking' as const,
            difficulty: 'hard' as const,
            content: {
              scenario:
                'Beschreiben Sie den Krankheitsverlauf: Vor 5 Tagen begann trockener Husten, seit 3 Tagen produktiver Husten mit gelblich-grünem Sputum, seit 2 Tagen Fieber bis 39,2°C, zunehmende Dyspnoe bei Belastung, Nachtschweiß. Formulieren Sie dies wie in einer Fallvorstellung.',
              hints: [
                'Nutzen Sie zeitliche Angaben (vor X Tagen, seit X Tagen, zunehmend).',
                'Verwenden Sie medizinische Fachbegriffe.',
                'Beschreiben Sie die Progression der Symptome.',
              ],
            },
            expectedOutcome: {
              requiredElements: [
                'Chronologische Darstellung',
                'Fachbegriffe für Symptome',
                'Progression beschrieben',
                'Temperaturangabe korrekt',
              ],
              sampleAnswer:
                'Der Patient berichtet über einen seit fünf Tagen bestehenden, zunächst trockenen Husten, der sich im Verlauf zu einem produktiven Husten mit gelblich-grünem Sputum entwickelt hat. Seit drei Tagen klagt der Patient zusätzlich über Fieber mit Temperaturen bis 39,2 Grad Celsius sowie über zunehmende Belastungsdyspnoe. Begleitend besteht Nachtschweiß.',
            },
            xpReward: 30,
          },
        ],
      },

      // ── Unit 4 ─────────────────────────────────────────────────────────
      {
        order: 4,
        title: 'Befunde erklären & Aufklärung',
        description:
          'Üben Sie, Patienten Untersuchungsergebnisse und geplante Eingriffe verständlich zu erklären.',
        objective:
          'Patientenaufklärung und Befundmitteilung verständlich und empathisch durchführen können.',
        xpReward: 130,
        challenges: [
          {
            order: 1,
            title: 'Laborwerte erklären',
            description:
              'Erklären Sie einem Patienten auffällige Laborwerte in verständlicher Sprache.',
            objective: 'Laborergebnisse laienverständlich erklären können.',
            type: 'ai_speaking' as const,
            difficulty: 'medium' as const,
            content: {
              scenario:
                'Frau Weber (55 Jahre) hat folgende auffällige Laborwerte: HbA1c 8,2 % (erhöht), Nüchternglukose 180 mg/dl (erhöht), Kreatinin 1,4 mg/dl (leicht erhöht). Erklären Sie ihr die Werte und was sie bedeuten. Sie hat bisher keine Diabetes-Diagnose.',
              hints: [
                'Erklären Sie, was HbA1c ist (Langzeitblutzucker).',
                'Vermeiden Sie unnötige Fachbegriffe gegenüber der Patientin.',
                'Sprechen Sie das Thema Diabetes einfühlsam an.',
              ],
            },
            expectedOutcome: {
              requiredElements: [
                'HbA1c laienverständlich erklärt',
                'Bedeutung der erhöhten Werte',
                'Verdacht auf Diabetes angesprochen',
                'Empathische Kommunikation',
                'Weiteres Vorgehen angedeutet',
              ],
              sampleAnswer:
                'Frau Weber, ich möchte Ihnen Ihre Blutergebnisse erklären. Wir haben unter anderem Ihren Langzeitblutzucker gemessen – den sogenannten HbA1c-Wert. Dieser zeigt, wie Ihr Blutzucker in den letzten drei Monaten durchschnittlich war. Ihr Wert liegt bei 8,2 Prozent, was deutlich über dem Normalwert liegt. Auch Ihr Nüchternblutzucker ist erhöht. Das deutet darauf hin, dass Sie eine Zuckerkrankheit, einen sogenannten Diabetes, entwickelt haben. Ich weiß, das ist erstmal viel – aber es gibt gute Behandlungsmöglichkeiten. Wir werden weitere Untersuchungen machen und gemeinsam einen Behandlungsplan erstellen.',
            },
            xpReward: 30,
          },
          {
            order: 2,
            title: 'OP-Aufklärung: Cholezystektomie',
            description:
              'Klären Sie einen Patienten über eine geplante Gallenblasenentfernung auf.',
            objective: 'Strukturierte OP-Aufklärung durchführen können.',
            type: 'ai_speaking' as const,
            difficulty: 'hard' as const,
            content: {
              scenario:
                'Herr Yilmaz soll eine laparoskopische Cholezystektomie erhalten. Klären Sie ihn über den Eingriff auf: Grund, Ablauf, Risiken, Alternativen, Narkose, Nachsorge. Achten Sie auf verständliche Sprache.',
              hints: [
                'Erklären Sie, warum die OP nötig ist.',
                'Beschreiben Sie den laparoskopischen Zugang verständlich.',
                'Nennen Sie die wichtigsten Risiken.',
                'Fragen Sie nach dem Einverständnis.',
              ],
            },
            expectedOutcome: {
              requiredElements: [
                'Indikation erklärt',
                'Ablauf verständlich beschrieben',
                'Risiken genannt (Blutung, Infektion, Gallenwegsverletzung)',
                'Narkoseart erwähnt',
                'Alternativen angesprochen',
                'Einverständnis eingeholt',
              ],
              sampleAnswer:
                'Herr Yilmaz, wie besprochen möchten wir Ihre Gallenblase operativ entfernen, da die Gallensteine Ihnen wiederholt starke Schmerzen verursachen. Der Eingriff wird minimalinvasiv durchgeführt – das bedeutet, wir machen nur kleine Schnitte am Bauch und operieren mit einer Kamera. Der Eingriff erfolgt unter Vollnarkose und dauert etwa 30-60 Minuten. Wie bei jeder Operation gibt es Risiken: Blutungen, Infektionen, und in seltenen Fällen kann es zu einer Verletzung der Gallenwege kommen. Ohne Operation besteht das Risiko weiterer Koliken oder Komplikationen. Haben Sie dazu Fragen? Wenn Sie einverstanden sind, würde ich Sie bitten, das Aufklärungsformular zu unterschreiben.',
            },
            xpReward: 35,
          },
          {
            order: 3,
            title: 'Fachvokabular: Diagnostische Verfahren',
            description: 'Testen Sie Ihr Wissen über diagnostische Verfahren und deren deutsche Bezeichnungen.',
            objective: 'Diagnostische Verfahren korrekt benennen und erklären können.',
            type: 'multiple_choice' as const,
            difficulty: 'medium' as const,
            content: {
              questions: [
                {
                  question: 'Wie nennt man die Ultraschalluntersuchung des Herzens?',
                  options: ['Echokardiographie', 'Elektrokardiogramm', 'Herzkatheter', 'Herzszintigraphie'],
                  correctIndex: 0,
                },
                {
                  question: 'Was ist eine "Gastroskopie"?',
                  options: [
                    'Darmspiegelung',
                    'Magenspiegelung',
                    'Bauchspiegelung',
                    'Blasenspiegelung',
                  ],
                  correctIndex: 1,
                },
                {
                  question: '"CT-Abdomen mit KM" – wofür steht "KM"?',
                  options: ['Kilometer', 'Kontrastmittel', 'Kernmagnet', 'Kontrollmessung'],
                  correctIndex: 1,
                },
              ],
            },
            expectedOutcome: {
              correctIndices: [0, 1, 1],
            },
            xpReward: 20,
          },
          {
            order: 4,
            title: 'Lückentext: Aufklärungsbogen',
            description:
              'Vervollständigen Sie einen typischen Aufklärungsbogen.',
            objective: 'Standardformulierungen in OP-Aufklärungsbögen kennen.',
            type: 'cloze' as const,
            difficulty: 'hard' as const,
            content: {
              text: 'Über die geplante ___1___ wurde der Patient ausführlich aufgeklärt. Die ___2___ des Eingriffs, mögliche ___3___ und ___4___ wurden besprochen. Der Patient hatte Gelegenheit, Fragen zu stellen, und erteilt sein ___5___ zum Eingriff.',
              gaps: [
                { id: '1', correct: 'Operation', hint: 'Chirurgischer Eingriff' },
                { id: '2', correct: 'Durchführung', hint: 'Wie der Eingriff abläuft' },
                { id: '3', correct: 'Risiken', hint: 'Komplikationen' },
                { id: '4', correct: 'Alternativen', hint: 'Andere Behandlungsmöglichkeiten' },
                { id: '5', correct: 'Einverständnis', hint: 'Zustimmung' },
              ],
            },
            expectedOutcome: {
              correctAnswers: ['Operation', 'Durchführung', 'Risiken', 'Alternativen', 'Einverständnis'],
            },
            xpReward: 25,
          },
        ],
      },

      // ── Unit 5 ─────────────────────────────────────────────────────────
      {
        order: 5,
        title: `Medizinische Fachsprache vertiefen – ${spec}`,
        description:
          'Vertiefen Sie Ihren medizinischen Fachwortschatz und üben Sie die korrekte Verwendung in klinischen Kontexten.',
        objective:
          'Erweiterten medizinischen Fachwortschatz sicher anwenden können.',
        xpReward: 130,
        challenges: [
          {
            order: 1,
            title: 'Lateinische & griechische Wurzeln',
            description:
              'Erkennen und übersetzen Sie medizinische Fachbegriffe aus ihren lateinischen/griechischen Wurzeln.',
            objective: 'Wortbildung medizinischer Fachbegriffe verstehen.',
            type: 'multiple_choice' as const,
            difficulty: 'medium' as const,
            content: {
              questions: [
                {
                  question: 'Was bedeutet "Hepatomegalie"?',
                  options: ['Leberverkleinerung', 'Lebervergrößerung', 'Leberentzündung', 'Leberverfettung'],
                  correctIndex: 1,
                },
                {
                  question: 'Welcher Fachbegriff beschreibt eine Entzündung des Bauchfells?',
                  options: ['Gastritis', 'Peritonitis', 'Kolitis', 'Appendizitis'],
                  correctIndex: 1,
                },
                {
                  question: 'Was bedeutet die Endung "-ektomie"?',
                  options: ['Untersuchung', 'Eröffnung', 'Entfernung', 'Entzündung'],
                  correctIndex: 2,
                },
                {
                  question: '"Dysphagie" bedeutet:',
                  options: ['Atemnot', 'Schluckstörung', 'Sprachstörung', 'Sehstörung'],
                  correctIndex: 1,
                },
              ],
            },
            expectedOutcome: {
              correctIndices: [1, 1, 2, 1],
            },
            xpReward: 20,
          },
          {
            order: 2,
            title: 'Klinische Dokumentation',
            description:
              'Schreiben Sie einen kurzen Verlegungsbericht für einen Patienten.',
            objective: 'Verlegungsbericht fachsprachlich korrekt verfassen können.',
            type: 'ai_speaking' as const,
            difficulty: 'hard' as const,
            content: {
              scenario:
                'Diktieren Sie einen Verlegungsbericht: Herr Schmidt, 72 Jahre, wird von der Notaufnahme auf die kardiologische Station verlegt. Diagnose: Akutes Koronarsyndrom (NSTEMI). Therapie bisher: ASS, Heparin, Nitro-Perfusor. Vitalzeichen stabil. Geplant: Herzkatheteruntersuchung morgen früh.',
              hints: [
                'Strukturieren Sie: Patientendaten, Diagnose, bisherige Therapie, Verlauf, geplantes Procedere.',
                'Verwenden Sie korrekte Abkürzungen.',
                'Seien Sie präzise und knapp.',
              ],
            },
            expectedOutcome: {
              requiredElements: [
                'Patientendaten',
                'Diagnose korrekt benannt',
                'Bisherige Therapie aufgelistet',
                'Aktueller Zustand beschrieben',
                'Geplantes Vorgehen',
                'Medizinische Abkürzungen korrekt',
              ],
              sampleAnswer:
                'Verlegungsbericht: Herr Schmidt, 72 Jahre, männlich. Verlegung von der ZNA auf die kardiologische Normalstation. Aufnahmediagnose: Akutes Koronarsyndrom, NSTEMI. Bisherige Therapie: ASS 500 mg i.v., unfraktioniertes Heparin nach PTT, Nitro-Perfusor bei Bedarf. Aktuell: Vitalzeichen stabil, Patient beschwerdearm. Geplantes Procedere: Herzkatheteruntersuchung mit ggf. PCI morgen früh. Bitte nüchtern ab 22:00 Uhr.',
            },
            xpReward: 35,
          },
          {
            order: 3,
            title: 'Lückentext: Entlassbrief',
            description: 'Vervollständigen Sie einen Entlassbrief mit den korrekten Abschnitten.',
            objective: 'Aufbau und Formulierungen eines Entlassbriefes beherrschen.',
            type: 'cloze' as const,
            difficulty: 'hard' as const,
            content: {
              text: 'Sehr geehrte Frau Kollegin, wir berichten über o.g. Patienten, der sich vom 12.03. bis 18.03.2026 in unserer ___1___ Behandlung befand.\n\n___2___: Ambulant erworbene Pneumonie\n\n___3___: Der Patient stellte sich mit Fieber, produktivem Husten und Dyspnoe vor.\n\n___4___: Antibiotische Therapie mit Amoxicillin/Clavulansäure i.v., im Verlauf Oralisierung.\n\n___5___: Wir bitten um Weiterführung der oralen Antibiotikatherapie für weitere 5 Tage sowie Röntgen-Thorax-Kontrolle in 4 Wochen.',
              gaps: [
                { id: '1', correct: 'stationären', hint: 'Krankenhausbehandlung' },
                { id: '2', correct: 'Diagnose', hint: 'Was wurde festgestellt' },
                { id: '3', correct: 'Anamnese', hint: 'Krankengeschichte' },
                { id: '4', correct: 'Therapie', hint: 'Behandlung' },
                { id: '5', correct: 'Empfehlung', hint: 'Empfohlenes weiteres Vorgehen' },
              ],
            },
            expectedOutcome: {
              correctAnswers: ['stationären', 'Diagnose', 'Anamnese', 'Therapie', 'Empfehlung'],
            },
            xpReward: 25,
          },
          {
            order: 4,
            title: 'Medikamente besprechen',
            description: 'Erklären Sie einem Patienten seine Entlassmedikation.',
            objective: 'Medikamentenaufklärung verständlich durchführen.',
            type: 'ai_speaking' as const,
            difficulty: 'medium' as const,
            content: {
              scenario:
                'Herr Müller wird nach einem Herzinfarkt entlassen. Seine Medikation: ASS 100 mg 1-0-0, Clopidogrel 75 mg 1-0-0, Bisoprolol 5 mg 1-0-0, Ramipril 5 mg 1-0-0, Atorvastatin 40 mg 0-0-1. Erklären Sie ihm seine Medikamente und warum er sie nehmen muss.',
              hints: [
                'Erklären Sie jedes Medikament in einfacher Sprache.',
                'Nutzen Sie das Dosierungsschema (morgens-mittags-abends).',
                'Betonen Sie die Wichtigkeit der regelmäßigen Einnahme.',
              ],
            },
            expectedOutcome: {
              requiredElements: [
                'Jedes Medikament erklärt',
                'Laienverständliche Sprache',
                'Dosierungsschema erklärt',
                'Wichtigkeit der Einnahme betont',
                'Möglichkeit für Rückfragen',
              ],
              sampleAnswer:
                'Herr Müller, ich erkläre Ihnen nun Ihre Medikamente, die Sie nach der Entlassung regelmäßig einnehmen müssen. Sie bekommen zwei Blutverdünner: ASS und Clopidogrel – beide morgens eine Tablette. Die schützen Ihr Herz davor, dass sich erneut ein Gerinnsel bildet. Bisoprolol ist ein Medikament, das Ihren Puls und Blutdruck senkt und damit Ihr Herz entlastet – auch morgens eine Tablette. Ramipril schützt ebenfalls Ihr Herz und Ihre Gefäße – morgens eine Tablette. Und abends nehmen Sie Atorvastatin, das senkt Ihr Cholesterin. Alle diese Medikamente sind sehr wichtig und sollten ohne Rücksprache mit Ihrem Arzt nicht abgesetzt werden. Haben Sie dazu Fragen?',
            },
            xpReward: 30,
          },
        ],
      },

      // ── Unit 6 ─────────────────────────────────────────────────────────
      {
        order: 6,
        title: 'Prüfungssimulation & Gesamtwiederholung',
        description:
          'Simulieren Sie eine vollständige Fachsprachenprüfung mit Arzt-Patienten-Gespräch, Dokumentation und Arzt-Arzt-Gespräch.',
        objective:
          'Prüfungsformat kennen und unter prüfungsähnlichen Bedingungen bestehen können.',
        xpReward: 150,
        challenges: [
          {
            order: 1,
            title: 'Prüfungsteil 1: Arzt-Patienten-Gespräch',
            description:
              'Führen Sie ein vollständiges Anamnesegespräch im Prüfungsformat (20 Minuten).',
            objective: 'Vollständige Anamnese im Prüfungssetting meistern.',
            type: 'ai_speaking' as const,
            difficulty: 'hard' as const,
            content: {
              scenario:
                'FSP-Prüfungssimulation: Frau Lehmann (48 Jahre) kommt mit seit einer Woche bestehenden Brustschmerzen und Atemnot. Führen Sie ein vollständiges Anamnesegespräch: Begrüßung, aktuelle Beschwerden, Schmerzanamnese, vegetative Anamnese, Vorerkrankungen, Medikation, Allergien, Sozialanamnese, Familienanamnese. Fassen Sie am Ende zusammen und erklären Sie das weitere Vorgehen.',
              hints: [
                'Achten Sie auf die Struktur: Begrüßung → Aktuelle Anamnese → Systemanamnese → VE → Medikation → Allergie → Sozial → Familie.',
                'Fassen Sie am Ende zusammen.',
                'Erklären Sie den nächsten Schritt (Untersuchung, Diagnostik).',
              ],
              timeLimit: 1200,
            },
            expectedOutcome: {
              requiredElements: [
                'Professionelle Begrüßung und Vorstellung',
                'Vollständige aktuelle Anamnese',
                'Schmerzanamnese (OPQRST)',
                'Vegetative Anamnese',
                'Vorerkrankungen',
                'Medikamentenanamnese',
                'Allergiestatus',
                'Sozialanamnese',
                'Familienanamnese',
                'Zusammenfassung',
                'Weiteres Procedere erklärt',
              ],
            },
            xpReward: 40,
          },
          {
            order: 2,
            title: 'Prüfungsteil 2: Dokumentation (Arztbrief)',
            description:
              'Verfassen Sie basierend auf der Anamnese einen strukturierten Arztbrief.',
            objective: 'Arztbrief im Prüfungsformat korrekt verfassen.',
            type: 'cloze' as const,
            difficulty: 'hard' as const,
            content: {
              text: '___1___\n\nSehr geehrter Herr Kollege,\n\nwir berichten über unsere Patientin Frau Lehmann, geb. 15.04.1978, die sich am ___2___ in unserer Notaufnahme vorstellte.\n\n___3___:\nRetrosternale Brustschmerzen, V.a. akutes Koronarsyndrom\n\n___4___:\nDie Patientin berichtet über seit einer Woche bestehende, belastungsabhängige retrosternale Schmerzen mit Ausstrahlung in den linken Arm.\n\nKörperlicher ___5___:\nAllgemeinzustand leicht reduziert, Vitalzeichen stabil.\n\nProcedere:\nStationäre Aufnahme zur weiteren kardiologischen Diagnostik.',
              gaps: [
                { id: '1', correct: 'Arztbrief', hint: 'Dokumentenbezeichnung' },
                { id: '2', correct: 'Aufnahmetag', hint: 'Wann kam die Patientin' },
                { id: '3', correct: 'Diagnose(n)', hint: 'Feststellungen' },
                { id: '4', correct: 'Anamnese', hint: 'Krankengeschichte' },
                { id: '5', correct: 'Befund', hint: 'Untersuchungsergebnis' },
              ],
            },
            expectedOutcome: {
              correctAnswers: ['Arztbrief', 'Aufnahmetag', 'Diagnose(n)', 'Anamnese', 'Befund'],
            },
            xpReward: 30,
          },
          {
            order: 3,
            title: 'Prüfungsteil 3: Arzt-Arzt-Gespräch',
            description:
              'Stellen Sie den Fall Ihrer Patientin einem Oberarzt strukturiert vor.',
            objective: 'Fallvorstellung im Arzt-Arzt-Gespräch im Prüfungsformat beherrschen.',
            type: 'ai_speaking' as const,
            difficulty: 'hard' as const,
            content: {
              scenario:
                'Stellen Sie Ihrem Oberarzt den Fall von Frau Lehmann vor. Strukturieren Sie: Patientendaten, Vorstellungsgrund, Anamnese (kurz), Befunde, Verdachtsdiagnose, vorgeschlagenes Procedere. Verwenden Sie durchgehend Fachsprache.',
              hints: [
                'Beginnen Sie mit einer kurzen Vorstellung der Patientin.',
                'Fassen Sie die Anamnese prägnant zusammen.',
                'Formulieren Sie eine klare Verdachtsdiagnose.',
                'Schlagen Sie ein diagnostisches/therapeutisches Procedere vor.',
              ],
            },
            expectedOutcome: {
              requiredElements: [
                'Strukturierte Fallvorstellung',
                'Demografische Daten',
                'Vorstellungsgrund',
                'Anamnese-Zusammenfassung',
                'Befunde',
                'Verdachtsdiagnose',
                'Procedere-Vorschlag',
                'Durchgehend Fachsprache',
              ],
              sampleAnswer:
                'Ich stelle Ihnen Frau Lehmann vor, 48 Jahre alt. Die Patientin stellte sich mit seit einer Woche bestehenden, belastungsabhängigen retrosternalen Schmerzen mit Ausstrahlung in den linken Arm vor. Begleitend bestehen Dyspnoe und Übelkeit. An Vorerkrankungen sind eine arterielle Hypertonie und eine Hyperlipidämie bekannt. Die Familienanamnese ist positiv für KHK – der Vater erlitt einen Myokardinfarkt mit 52 Jahren. In der körperlichen Untersuchung zeigt sich ein leicht reduzierter Allgemeinzustand bei stabilen Vitalzeichen. Im EKG sehen wir ST-Senkungen in V4-V6. Troponin steht noch aus. Meine Verdachtsdiagnose ist ein akutes Koronarsyndrom. Ich schlage die stationäre Aufnahme mit Monitoring, serielle Troponin-Bestimmung und bei Bestätigung eine zeitnahe Koronarangiographie vor.',
            },
            xpReward: 40,
          },
          {
            order: 4,
            title: 'Gesamtwiederholung: Fachvokabular',
            description: 'Testen Sie Ihr gesamtes Fachvokabular in einer umfassenden Abschlussübung.',
            objective: 'Gesamtwissen sichern und Lücken identifizieren.',
            type: 'multiple_choice' as const,
            difficulty: 'hard' as const,
            content: {
              questions: [
                {
                  question: 'Was beschreibt der Begriff "Exazerbation"?',
                  options: [
                    'Heilung einer Krankheit',
                    'Verschlechterung / Aufflammen einer Erkrankung',
                    'Chronifizierung',
                    'Erstmanifestation',
                  ],
                  correctIndex: 1,
                },
                {
                  question: 'Welches ist die korrekte Reihenfolge bei der Befundmitteilung?',
                  options: [
                    'Diagnose → Befunde → Therapie → Prognose',
                    'Befunde → Diagnose → Therapieoptionen → Empfehlung',
                    'Therapie → Diagnose → Befunde → Prognose',
                    'Prognose → Diagnose → Therapie → Befunde',
                  ],
                  correctIndex: 1,
                },
                {
                  question: 'Was bedeutet "Z.n. Appendektomie"?',
                  options: [
                    'Geplante Blinddarmentfernung',
                    'Zustand nach Blinddarmentfernung',
                    'Zusammen mit Blinddarmentfernung',
                    'Zurückgestellte Blinddarmentfernung',
                  ],
                  correctIndex: 1,
                },
                {
                  question: 'Welche Aussage zur Schweigepflicht ist korrekt?',
                  options: [
                    'Ärzte dürfen Angehörigen jederzeit Auskunft geben.',
                    'Die Schweigepflicht gilt nur für stationäre Patienten.',
                    'Die Schweigepflicht kann vom Patienten entbunden werden.',
                    'Die Schweigepflicht endet mit der Entlassung.',
                  ],
                  correctIndex: 2,
                },
              ],
            },
            expectedOutcome: {
              correctIndices: [1, 1, 1, 2],
            },
            xpReward: 25,
          },
        ],
      },
    ],
  };
}
