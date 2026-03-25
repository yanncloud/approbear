import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { serializeSimulatedTest, serializeSimulatedTestAttempt } from '../lib/serializers';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { generateTest, evaluateTest } from '../services/ai/simulationService';

const router = Router();

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const startSchema = z.object({
  unitId: z.string().min(1, 'Einheits-ID ist erforderlich'),
});

const submitSchema = z.object({
  simulatedTestId: z.string().min(1, 'Test-ID ist erforderlich'),
  answers: z.object({
    dialogueResponse: z.string().optional(),
    vocabularyAnswers: z.array(z.number()).optional(),
    scenarioAnswers: z.array(z.number()).optional(),
  }),
});

// ---------------------------------------------------------------------------
// POST /start (protected) – generate or get a simulated test
// ---------------------------------------------------------------------------

router.post(
  '/start',
  authMiddleware,
  validate(startSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.userId;
      const { unitId } = req.body;

      // Verify unit belongs to user
      const unit = await prisma.unit.findUnique({
        where: { id: unitId },
        include: {
          learningPath: true,
          simulatedTest: true,
        },
      });

      if (!unit) {
        res.status(404).json({ error: 'Einheit nicht gefunden.' });
        return;
      }

      if (unit.learningPath.userId !== userId) {
        res.status(403).json({ error: 'Zugriff verweigert.' });
        return;
      }

      // If test already exists for this unit, return it
      if (unit.simulatedTest) {
        res.json(serializeSimulatedTest(unit.simulatedTest));
        return;
      }

      // Get user profile for level/specialty
      const profile = await prisma.profile.findUnique({ where: { userId } });
      if (!profile) {
        res.status(400).json({ error: 'Profil nicht gefunden.' });
        return;
      }

      // Generate test via AI
      const testContent = await generateTest(profile.currentLevel, profile.specialty);

      // Save to database
      const simulatedTest = await prisma.simulatedTest.create({
        data: {
          unitId,
          title: testContent.title,
          description: testContent.description,
          duration: testContent.duration,
          content: JSON.stringify(testContent),
          status: 'available',
        },
      });

      res.status(201).json(serializeSimulatedTest(simulatedTest));
    } catch (error) {
      console.error('[simulatedTest] Start test failed:', error);
      res.status(500).json({ error: 'Fehler beim Erstellen der Prüfungssimulation.' });
    }
  },
);

// ---------------------------------------------------------------------------
// POST /submit (protected) – submit test answers
// ---------------------------------------------------------------------------

router.post(
  '/submit',
  authMiddleware,
  validate(submitSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.userId;
      const { simulatedTestId, answers } = req.body;

      // Fetch test
      const simulatedTest = await prisma.simulatedTest.findUnique({
        where: { id: simulatedTestId },
        include: {
          unit: {
            include: { learningPath: true },
          },
        },
      });

      if (!simulatedTest) {
        res.status(404).json({ error: 'Prüfungssimulation nicht gefunden.' });
        return;
      }

      if (simulatedTest.unit.learningPath.userId !== userId) {
        res.status(403).json({ error: 'Zugriff verweigert.' });
        return;
      }

      const testContent = JSON.parse(simulatedTest.content);

      // Evaluate via AI
      const result = await evaluateTest(testContent, answers);

      // Calculate XP
      const previousBestAttempt = await prisma.simulatedTestAttempt.findFirst({
        where: { userId, simulatedTestId },
        orderBy: { score: 'desc' },
      });
      const previousBest = previousBestAttempt?.score ?? 0;
      const currentScore = result.overallPercentage / 100;
      const xpEarned = Math.max(0, Math.round(200 * Math.max(0, currentScore - previousBest)));

      // Save attempt
      const attempt = await prisma.simulatedTestAttempt.create({
        data: {
          userId,
          simulatedTestId,
          answers: JSON.stringify(answers),
          score: result.overallPercentage / 100,
          feedback: JSON.stringify({
            sectionScores: result.sectionScores,
            detailedFeedback: result.detailedFeedback,
          }),
          weaknesses: JSON.stringify(result.weaknesses),
          recommendations: JSON.stringify(result.recommendations),
          xpEarned,
        },
      });

      // Award XP
      if (xpEarned > 0) {
        await prisma.xPTransaction.create({
          data: {
            userId,
            amount: xpEarned,
            source: 'test',
            sourceId: simulatedTestId,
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

      // Update test status
      if (result.passed) {
        await prisma.simulatedTest.update({
          where: { id: simulatedTestId },
          data: { status: 'completed' },
        });
      }

      res.json({
        attempt: serializeSimulatedTestAttempt(attempt),
        result: {
          overallScore: result.overallScore,
          overallPercentage: result.overallPercentage,
          passed: result.passed,
          sectionScores: result.sectionScores,
          feedback: result.detailedFeedback,
          weaknesses: result.weaknesses,
          recommendations: result.recommendations,
        },
        xpEarned,
      });
    } catch (error) {
      console.error('[simulatedTest] Submit failed:', error);
      res.status(500).json({ error: 'Fehler beim Auswerten der Prüfungssimulation.' });
    }
  },
);

// ---------------------------------------------------------------------------
// GET /result/:id (protected) – get test attempt result
// ---------------------------------------------------------------------------

router.get('/result/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const id = req.params.id as string;

    const attempt = await prisma.simulatedTestAttempt.findUnique({
      where: { id },
      include: {
        simulatedTest: true,
      },
    });

    if (!attempt) {
      res.status(404).json({ error: 'Prüfungsergebnis nicht gefunden.' });
      return;
    }

    if (attempt.userId !== userId) {
      res.status(403).json({ error: 'Zugriff verweigert.' });
      return;
    }

    res.json(serializeSimulatedTestAttempt(attempt));
  } catch (error) {
    console.error('[simulatedTest] Get result failed:', error);
    res.status(500).json({ error: 'Fehler beim Laden des Prüfungsergebnisses.' });
  }
});

export default router;
