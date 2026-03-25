import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { serializeChallenge } from '../lib/serializers';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  evaluateCloze,
  evaluateMultipleChoiceSet,
  evaluateSpeaking,
} from '../services/ai/feedbackService';

const router = Router();

const submitSchema = z.record(z.any());
const speakSchema = z.object({
  response: z.string().min(1, 'Antwort ist erforderlich'),
});

function normalizeAnswer(input: Record<string, unknown>) {
  const answer =
    input.answer && typeof input.answer === 'object'
      ? (input.answer as Record<string, unknown>)
      : input;

  return {
    selectedIndex:
      typeof answer.selectedIndex === 'number' ? answer.selectedIndex : undefined,
    selectedIndices: Array.isArray(answer.selectedIndices)
      ? answer.selectedIndices.filter((value): value is number => typeof value === 'number')
      : undefined,
    gaps: Array.isArray(answer.gaps)
      ? answer.gaps.map((value) => String(value ?? ''))
      : Array.isArray(answer.answers)
        ? answer.answers.map((value) => String(value ?? ''))
        : undefined,
    response: typeof answer.response === 'string' ? answer.response : '',
    raw: answer,
  };
}

function getSpeakingExpectedPoints(
  content: Record<string, unknown>,
  expectedOutcome: Record<string, unknown>,
): string[] {
  if (Array.isArray(content.expectedPoints)) {
    return content.expectedPoints.map((value) => String(value));
  }

  if (Array.isArray(expectedOutcome.requiredElements)) {
    return expectedOutcome.requiredElements.map((value) => String(value));
  }

  if (Array.isArray(expectedOutcome.expectedPoints)) {
    return expectedOutcome.expectedPoints.map((value) => String(value));
  }

  if (Array.isArray(expectedOutcome.evaluationCriteria)) {
    return expectedOutcome.evaluationCriteria.map((value) => String(value));
  }

  return [];
}

router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const id = req.params.id as string;

    const challenge = await prisma.challenge.findUnique({
      where: { id },
      include: {
        unit: {
          include: {
            learningPath: true,
          },
        },
      },
    });

    if (!challenge) {
      res.status(404).json({ error: 'Aufgabe nicht gefunden.' });
      return;
    }

    if (challenge.unit.learningPath.userId !== userId) {
      res.status(403).json({ error: 'Zugriff verweigert.' });
      return;
    }

    res.json(serializeChallenge(challenge));
  } catch (error) {
    console.error('[challenge] Get challenge failed:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Aufgabe.' });
  }
});

router.post(
  '/:id/submit',
  authMiddleware,
  validate(submitSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.userId;
      const id = req.params.id as string;
      const normalizedAnswer = normalizeAnswer(req.body);

      const challenge = await prisma.challenge.findUnique({
        where: { id },
        include: {
          attempts: {
            where: { userId },
            orderBy: { completedAt: 'desc' },
          },
          unit: {
            include: {
              learningPath: true,
              challenges: { orderBy: { order: 'asc' as const } },
            },
          },
        },
      });

      if (!challenge) {
        res.status(404).json({ error: 'Aufgabe nicht gefunden.' });
        return;
      }

      if (challenge.unit.learningPath.userId !== userId) {
        res.status(403).json({ error: 'Zugriff verweigert.' });
        return;
      }

      const content = JSON.parse(challenge.content) as Record<string, unknown>;
      const expectedOutcome = JSON.parse(challenge.expectedOutcome) as Record<string, unknown>;
      const resolvedType =
        challenge.type === 'mixed'
          ? Array.isArray(content.questions) || Array.isArray(content.options)
            ? 'multiple_choice'
            : Array.isArray(content.gaps)
              ? 'cloze'
              : 'ai_speaking'
          : challenge.type;

      let feedback;

      switch (resolvedType) {
        case 'multiple_choice': {
          const rawQuestions = Array.isArray(content.questions)
            ? content.questions
            : [
                {
                  question: content.question,
                  options: content.options,
                  correctIndex:
                    expectedOutcome.correctIndex ??
                    (Array.isArray(expectedOutcome.correctIndices)
                      ? expectedOutcome.correctIndices[0]
                      : undefined),
                },
              ];

          const questions = rawQuestions.map((item, index) => {
            const question = item as Record<string, unknown>;
            const options = Array.isArray(question.options)
              ? question.options.map((option) => String(option))
              : [];
            const fallbackCorrectIndex =
              Array.isArray(expectedOutcome.correctIndices) &&
              typeof expectedOutcome.correctIndices[index] === 'number'
                ? Number(expectedOutcome.correctIndices[index])
                : typeof expectedOutcome.correctIndex === 'number'
                  ? Number(expectedOutcome.correctIndex)
                  : 0;

            const selectedIndex =
              normalizedAnswer.selectedIndices?.[index] ??
              (index === 0 ? normalizedAnswer.selectedIndex : undefined) ??
              -1;

            return {
              question: String(question.question ?? `Frage ${index + 1}`),
              options,
              correctIndex:
                typeof question.correctIndex === 'number'
                  ? question.correctIndex
                  : fallbackCorrectIndex,
              selectedIndex,
            };
          });

          feedback = await evaluateMultipleChoiceSet(questions);
          break;
        }

        case 'cloze': {
          const rawGaps = Array.isArray(content.gaps) ? content.gaps : [];
          const fallbackCorrectAnswers = Array.isArray(expectedOutcome.correctAnswers)
            ? expectedOutcome.correctAnswers.map((value) => String(value))
            : [];
          const answers = normalizedAnswer.gaps ?? [];

          feedback = await evaluateCloze(
            String(content.text ?? ''),
            rawGaps.map((gap, index) => {
              const gapData = gap as Record<string, unknown>;
              return {
                correct: String(
                  gapData.correct ?? fallbackCorrectAnswers[index] ?? '',
                ),
                answer: answers[index] ?? '',
              };
            }),
          );
          break;
        }

        case 'ai_speaking':
        default: {
          feedback = await evaluateSpeaking(
            String(content.scenario ?? ''),
            normalizedAnswer.response,
            getSpeakingExpectedPoints(content, expectedOutcome),
          );
          break;
        }
      }

      const previousBest = challenge.attempts.reduce(
        (best, attempt) => Math.max(best, attempt.score),
        0,
      );
      const xpEarned = Math.max(
        0,
        Math.round(challenge.xpReward * Math.max(0, feedback.score - previousBest)),
      );

      const attempt = await prisma.challengeAttempt.create({
        data: {
          userId,
          challengeId: id,
          answer: JSON.stringify(normalizedAnswer.raw),
          score: feedback.score,
          feedback: JSON.stringify(feedback),
          xpEarned,
        },
      });

      if (xpEarned > 0) {
        await prisma.xPTransaction.create({
          data: {
            userId,
            amount: xpEarned,
            source: 'challenge',
            sourceId: id,
          },
        });

        await prisma.profile.update({
          where: { userId },
          data: {
            totalXP: { increment: xpEarned },
            lastActiveAt: new Date(),
          },
        });
      }

      if (feedback.score >= 0.6) {
        await prisma.challenge.update({
          where: { id },
          data: { status: 'completed' },
        });

        const unitChallenges = challenge.unit.challenges;
        const currentIndex = unitChallenges.findIndex((item) => item.id === id);

        if (currentIndex < unitChallenges.length - 1) {
          const nextChallenge = unitChallenges[currentIndex + 1];
          if (nextChallenge.status === 'locked') {
            await prisma.challenge.update({
              where: { id: nextChallenge.id },
              data: { status: 'available' },
            });
          }
        }

        const allCompleted = unitChallenges.every(
          (item) => item.id === id || item.status === 'completed',
        );

        if (allCompleted) {
          await prisma.unit.update({
            where: { id: challenge.unitId },
            data: { status: 'completed' },
          });

          const allUnits = await prisma.unit.findMany({
            where: { learningPathId: challenge.unit.learningPathId },
            orderBy: { order: 'asc' },
          });

          const unitIndex = allUnits.findIndex((unit) => unit.id === challenge.unitId);
          if (unitIndex < allUnits.length - 1) {
            const nextUnit = allUnits[unitIndex + 1];
            if (nextUnit.status === 'locked') {
              await prisma.unit.update({
                where: { id: nextUnit.id },
                data: { status: 'available' },
              });

              const nextUnitChallenges = await prisma.challenge.findMany({
                where: { unitId: nextUnit.id },
                orderBy: { order: 'asc' },
              });

              if (nextUnitChallenges.length > 0) {
                await prisma.challenge.update({
                  where: { id: nextUnitChallenges[0].id },
                  data: { status: 'available' },
                });
              }
            }
          }
        } else if (challenge.unit.status === 'available') {
          await prisma.unit.update({
            where: { id: challenge.unitId },
            data: { status: 'in_progress' },
          });
        }
      } else {
        if (challenge.status !== 'completed') {
          await prisma.challenge.update({
            where: { id },
            data: { status: 'in_progress' },
          });
        }

        if (challenge.unit.status === 'available') {
          await prisma.unit.update({
            where: { id: challenge.unitId },
            data: { status: 'in_progress' },
          });
        }
      }

      res.json({
        attempt: {
          id: attempt.id,
          score: attempt.score,
        },
        feedback,
        xpEarned,
      });
    } catch (error) {
      console.error('[challenge] Submit failed:', error);
      res.status(500).json({ error: 'Fehler beim Auswerten der Aufgabe.' });
    }
  },
);

router.post(
  '/:id/speak',
  authMiddleware,
  validate(speakSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.userId;
      const id = req.params.id as string;
      const { response: userResponse } = req.body;

      const challenge = await prisma.challenge.findUnique({
        where: { id },
        include: {
          unit: {
            include: { learningPath: true },
          },
        },
      });

      if (!challenge) {
        res.status(404).json({ error: 'Aufgabe nicht gefunden.' });
        return;
      }

      if (challenge.unit.learningPath.userId !== userId) {
        res.status(403).json({ error: 'Zugriff verweigert.' });
        return;
      }

      const content = JSON.parse(challenge.content) as Record<string, unknown>;
      const expectedOutcome = JSON.parse(challenge.expectedOutcome) as Record<string, unknown>;

      const feedback = await evaluateSpeaking(
        String(content.scenario ?? ''),
        userResponse,
        getSpeakingExpectedPoints(content, expectedOutcome),
      );

      res.json({ feedback });
    } catch (error) {
      console.error('[challenge] Speaking evaluation failed:', error);
      res.status(500).json({ error: 'Fehler bei der Sprechbewertung.' });
    }
  },
);

export default router;
