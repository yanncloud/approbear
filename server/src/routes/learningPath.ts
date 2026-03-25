import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { serializeLearningPath, serializeUnit } from '../lib/serializers';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { generateLearningPath } from '../services/ai/learningPathService';

const router = Router();

// ---------------------------------------------------------------------------
// GET / (protected) – get learning path for current user
// ---------------------------------------------------------------------------

router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const learningPath = await prisma.learningPath.findUnique({
      where: { userId },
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
    });

    if (!learningPath) {
      res.status(404).json({ error: 'Kein Lernpfad gefunden. Bitte erstelle zuerst einen Lernpfad.' });
      return;
    }

    res.json(serializeLearningPath(learningPath));
  } catch (error) {
    console.error('[learningPath] Get learning path failed:', error);
    res.status(500).json({ error: 'Fehler beim Laden des Lernpfads.' });
  }
});

// ---------------------------------------------------------------------------
// POST /generate (protected) – generate new learning path
// ---------------------------------------------------------------------------

router.post('/generate', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    // Check if learning path already exists
    const existing = await prisma.learningPath.findUnique({ where: { userId } });
    if (existing) {
      res.status(409).json({ error: 'Es existiert bereits ein Lernpfad. Lösche zuerst den bestehenden.' });
      return;
    }

    // Get placement result for generating the path
    const placementResult = await prisma.placementResult.findUnique({ where: { userId } });
    if (!placementResult) {
      res.status(400).json({ error: 'Bitte absolviere zuerst den Einstufungstest.' });
      return;
    }

    const weaknesses = JSON.parse(placementResult.weaknesses) as string[];

    // Generate learning path via AI service
    const pathData = await generateLearningPath(
      placementResult.estimatedLevel,
      placementResult.recommendedTrack,
      weaknesses,
    );

    // Save learning path to database
    const learningPath = await prisma.learningPath.create({
      data: {
        userId,
        specialty: pathData.specialty,
        level: pathData.level,
        units: {
          create: pathData.units.map((unit, unitIndex) => ({
            order: unit.order,
            title: unit.title,
            description: unit.description,
            objective: unit.objective,
            xpReward: unit.xpReward,
            status: unitIndex === 0 ? 'available' : 'locked',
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
                status: unitIndex === 0 && challengeIndex === 0 ? 'available' : 'locked',
              })),
            },
          })),
        },
      },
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
    });

    res.status(201).json(serializeLearningPath(learningPath));
  } catch (error) {
    console.error('[learningPath] Generate learning path failed:', error);
    res.status(500).json({ error: 'Fehler beim Erstellen des Lernpfads.' });
  }
});

// ---------------------------------------------------------------------------
// GET /unit/:unitId (protected) – get unit with challenges
// ---------------------------------------------------------------------------

router.get('/unit/:unitId', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const unitId = req.params.unitId as string;

    // Verify the unit belongs to the user's learning path
    const unit = await prisma.unit.findUnique({
      where: { id: unitId },
      include: {
        learningPath: true,
        challenges: {
          orderBy: { order: 'asc' },
        },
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

    res.json(serializeUnit(unit));
  } catch (error) {
    console.error('[learningPath] Get unit failed:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Einheit.' });
  }
});

export default router;
