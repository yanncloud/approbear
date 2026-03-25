import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

// ---------------------------------------------------------------------------
// GET / (protected) – get progress summary
// ---------------------------------------------------------------------------

router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    // Get profile for XP, streak, level
    const profile = await prisma.profile.findUnique({ where: { userId } });
    if (!profile) {
      res.status(404).json({ error: 'Profil nicht gefunden.' });
      return;
    }

    // Count completed challenges
    const completedChallenges = await prisma.challengeAttempt.groupBy({
      by: ['challengeId'],
      where: {
        userId,
        score: { gte: 0.6 },
      },
    });

    // Count completed units
    const learningPath = await prisma.learningPath.findUnique({
      where: { userId },
      include: { units: true },
    });

    const completedUnits = learningPath
      ? learningPath.units.filter((u) => u.status === 'completed').length
      : 0;

    const totalUnits = learningPath ? learningPath.units.length : 0;

    res.json({
      totalXP: profile.totalXP,
      completedChallenges: completedChallenges.length,
      completedUnits,
      totalUnits,
      currentStreak: profile.streakDays,
      currentLevel: profile.currentLevel,
      lastActiveAt: profile.lastActiveAt,
    });
  } catch (error) {
    console.error('[progress] Get progress failed:', error);
    res.status(500).json({ error: 'Fehler beim Laden des Fortschritts.' });
  }
});

// ---------------------------------------------------------------------------
// GET /xp-history (protected) – get XP transactions
// ---------------------------------------------------------------------------

router.get('/xp-history', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const transactions = await prisma.xPTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json(transactions);
  } catch (error) {
    console.error('[progress] Get XP history failed:', error);
    res.status(500).json({ error: 'Fehler beim Laden der XP-Historie.' });
  }
});

export default router;
