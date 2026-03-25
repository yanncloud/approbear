import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { serializePlacementResult } from '../lib/serializers';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { evaluatePlacement } from '../services/ai/placementService';

const router = Router();

const placementSchema = z.object({
  selfAssessment: z.object({
    currentLevel: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']),
    yearsStudying: z.number().min(0).max(50),
    medicalExperience: z.string().min(1),
    targetExam: z.enum(['fsp_medizin', 'fsp_zahnmedizin']),
  }),
  vocabulary: z.array(
    z.object({
      questionId: z.string(),
      answer: z.string().min(1),
    }),
  ),
  comprehension: z.array(
    z.object({
      questionId: z.string(),
      answer: z.string().min(1),
    }),
  ),
  situational: z.array(
    z.object({
      questionId: z.string(),
      answer: z.string().min(1),
    }),
  ),
  freeText: z.string().min(20, 'Freitext ist erforderlich'),
});

async function handlePlacementEvaluation(req: AuthRequest, res: Response) {
  try {
    const userId = req.user!.userId;
    const answers = req.body;

    const existing = await prisma.placementResult.findUnique({ where: { userId } });
    if (existing) {
      res.json(serializePlacementResult(existing));
      return;
    }

    const result = await evaluatePlacement(answers);

    const placementResult = await prisma.placementResult.create({
      data: {
        userId,
        estimatedLevel: result.estimatedLevel,
        confidence: result.confidence,
        strengths: JSON.stringify(result.strengths),
        weaknesses: JSON.stringify(result.weaknesses),
        recommendedTrack: result.recommendedTrack,
        recommendedFirstUnit: result.recommendedFirstUnit,
        explanation: result.explanation,
        rawAnswers: JSON.stringify(answers),
      },
    });

    await prisma.profile.update({
      where: { userId },
      data: {
        currentLevel: result.estimatedLevel,
        specialty: result.recommendedTrack,
        onboardingDone: true,
      },
    });

    res.status(201).json(serializePlacementResult(placementResult));
  } catch (error) {
    console.error('[onboarding] Placement test failed:', error);
    res.status(500).json({ error: 'Einstufungstest konnte nicht ausgewertet werden.' });
  }
}

router.post(
  '/placement-test',
  authMiddleware,
  validate(placementSchema),
  handlePlacementEvaluation,
);

router.post(
  '/evaluate',
  authMiddleware,
  validate(placementSchema),
  handlePlacementEvaluation,
);

router.get('/result', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const result = await prisma.placementResult.findUnique({ where: { userId } });
    if (!result) {
      res.status(404).json({ error: 'Kein Einstufungsergebnis gefunden.' });
      return;
    }

    res.json(serializePlacementResult(result));
  } catch (error) {
    console.error('[onboarding] Get result failed:', error);
    res.status(500).json({ error: 'Fehler beim Laden des Einstufungsergebnisses.' });
  }
});

export default router;
