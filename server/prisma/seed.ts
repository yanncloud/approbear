import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { buildFallbackPath } from '../src/services/ai/learningPathService';

const prisma = new PrismaClient();

async function seedDemoUser() {
  const email = 'demo@approbear.de';
  const passwordHash = await bcrypt.hash('Demo1234!', 12);

  await prisma.user.deleteMany({
    where: { email },
  });

  const path = buildFallbackPath('B2', 'general_medicine');

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      firstName: 'Mila',
      lastName: 'Novak',
      profile: {
        create: {
          language: 'de',
          specialty: 'general_medicine',
          learningType: 'balanced',
          currentLevel: 'B2',
          totalXP: 25,
          streakDays: 3,
          onboardingDone: true,
          avatarUrl: '/bear.svg',
        },
      },
      placementResult: {
        create: {
          estimatedLevel: 'B2',
          confidence: 0.81,
          strengths: JSON.stringify([
            'Solider klinischer Wortschatz',
            'Gute Gesprächsstruktur in der Anamnese',
          ]),
          weaknesses: JSON.stringify([
            'Noch unsicher bei OP-Aufklärung',
            'Schriftliche Dokumentation kann präziser werden',
          ]),
          recommendedTrack: 'general_medicine',
          recommendedFirstUnit: 'gespraechseinstieg',
          explanation:
            'Dein Niveau liegt im oberen B1-/unteren B2-Bereich mit guten Grundlagen für die Fachsprachenprüfung. Der Fokus sollte nun auf präziser Fachsprache, strukturierter Fallvorstellung und sicherer Patientenaufklärung liegen.',
          rawAnswers: JSON.stringify({
            seeded: true,
          }),
        },
      },
      learningPath: {
        create: {
          specialty: path.specialty,
          level: path.level,
          units: {
            create: path.units.map((unit, unitIndex) => ({
              order: unit.order,
              title: unit.title,
              description: unit.description,
              objective: unit.objective,
              xpReward: unit.xpReward,
              status:
                unitIndex === 0
                  ? 'in_progress'
                  : unitIndex === 1
                    ? 'available'
                    : 'locked',
              challenges: {
                create: unit.challenges.map((challenge, challengeIndex) => ({
                  order: challenge.order,
                  title: challenge.title,
                  description: challenge.description,
                  objective: challenge.objective,
                  type: challenge.type,
                  difficulty: challenge.difficulty,
                  content: JSON.stringify(challenge.content),
                  expectedOutcome: JSON.stringify(challenge.expectedOutcome),
                  xpReward: challenge.xpReward,
                  status:
                    unitIndex === 0 && challengeIndex === 0
                      ? 'completed'
                      : unitIndex === 0 && challengeIndex === 1
                        ? 'available'
                        : unitIndex === 1 && challengeIndex === 0
                          ? 'available'
                          : 'locked',
                })),
              },
            })),
          },
        },
      },
      companionMessages: {
        create: [
          {
            role: 'assistant',
            content:
              'Willkommen zurück. Heute kannst du direkt mit der Anamnese oder einem simulierten Prüfungsdialog weitermachen.',
          },
        ],
      },
      scanAnalyses: {
        create: [
          {
            inputText:
              'Bei Aufnahme zeigte sich die Patientin kreislaufstabil, jedoch dyspnoisch bei Belastung.',
            analysis: JSON.stringify({
              explanation:
                'Der Satz beschreibt den klinischen Aufnahmezustand der Patientin. Kreislaufstabil bedeutet stabile Vitalwerte, dyspnoisch bei Belastung bedeutet Atemnot unter körperlicher Aktivität.',
              summary: 'Kurze klinische Zusammenfassung des Aufnahmebefunds.',
              difficultTerms: [
                {
                  term: 'kreislaufstabil',
                  definition: 'Blutdruck und Kreislauf sind stabil.',
                  example: 'Die Patientin war trotz Beschwerden kreislaufstabil.',
                },
                {
                  term: 'dyspnoisch',
                  definition: 'Atemnot habend.',
                  example: 'Der Patient wirkte bei Belastung dyspnoisch.',
                },
              ],
              improvementSuggestions: [
                'Merke dir typische Befund-Adjektive wie kreislaufstabil oder orientiert.',
                'Übe, solche Sätze in einfachen Worten für Patienten zu erklären.',
              ],
              textLevel: 'B2',
              levelAssessment: 'Passend zum aktuellen Lernniveau.',
            }),
          },
        ],
      },
      xpTransactions: {
        create: [
          {
            amount: 25,
            source: 'challenge',
          },
        ],
      },
    },
    include: {
      learningPath: {
        include: {
          units: {
            orderBy: { order: 'asc' },
            include: {
              challenges: {
                orderBy: { order: 'asc' },
              },
            },
          },
        },
      },
    },
  });

  const firstChallenge = user.learningPath?.units[0]?.challenges[0];
  if (firstChallenge) {
    await prisma.challengeAttempt.create({
      data: {
        userId: user.id,
        challengeId: firstChallenge.id,
        answer: JSON.stringify({
          response:
            'Guten Tag, Herr Müller. Ich bin Dr. Novak und begleite heute Ihre Aufnahme. Ich stelle Ihnen zunächst einige Fragen und erkläre Ihnen dann die nächsten Schritte.',
        }),
        score: 1,
        feedback: JSON.stringify({
          score: 1,
          correct: true,
          explanation: 'Professionelle und vollständige Gesprächseröffnung.',
          improvementTips: ['Halte dieses Niveau auch in längeren Gesprächsabschnitten.'],
          languageCorrections: [],
          pronunciationTips: [],
          alternativeFormulations: [],
          medicalTerminologyFeedback: ['Angemessene Fachsprache für den Gesprächseinstieg.'],
          coveredPoints: [
            'Begrüßung',
            'Name und Funktion nennen',
            'Ablauf erklären',
          ],
          missedPoints: [],
        }),
        xpEarned: 25,
      },
    });
  }
}

async function main() {
  await seedDemoUser();
}

main()
  .then(async () => {
    await prisma.$disconnect();
    console.log('Seed abgeschlossen. Demo-Login: demo@approbear.de / Demo1234!');
  })
  .catch(async (error) => {
    console.error('Seed fehlgeschlagen:', error);
    await prisma.$disconnect();
    process.exit(1);
  });
