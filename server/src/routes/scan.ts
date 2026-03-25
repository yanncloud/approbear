import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { serializeScanAnalysis } from '../lib/serializers';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { analyzeText } from '../services/ai/scanService';

const router = Router();

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const analyzeSchema = z.object({
  text: z.string().min(10, 'Text muss mindestens 10 Zeichen lang sein'),
});

// ---------------------------------------------------------------------------
// POST /analyze (protected) – analyze pasted/uploaded text
// ---------------------------------------------------------------------------

router.post(
  '/analyze',
  authMiddleware,
  validate(analyzeSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.userId;
      const { text } = req.body;

      // Get user profile for level
      const profile = await prisma.profile.findUnique({ where: { userId } });
      if (!profile) {
        res.status(400).json({ error: 'Profil nicht gefunden.' });
        return;
      }

      // Analyze via AI service
      const analysis = await analyzeText(text, profile.currentLevel);

      // Save to database
      const scanAnalysis = await prisma.scanAnalysis.create({
        data: {
          userId,
          inputText: text,
          analysis: JSON.stringify(analysis),
        },
      });

      res.status(201).json(serializeScanAnalysis(scanAnalysis));
    } catch (error) {
      console.error('[scan] Analysis failed:', error);
      res.status(500).json({ error: 'Fehler bei der Textanalyse.' });
    }
  },
);

// ---------------------------------------------------------------------------
// GET /history (protected) – get scan history
// ---------------------------------------------------------------------------

router.get('/history', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const analyses = await prisma.scanAnalysis.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    res.json(analyses.map(serializeScanAnalysis));
  } catch (error) {
    console.error('[scan] Get history failed:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Analysehistorie.' });
  }
});

export default router;
