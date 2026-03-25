import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { chat } from '../services/ai/companionService';

const router = Router();

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const chatSchema = z.object({
  message: z.string().min(1, 'Nachricht darf nicht leer sein'),
});

// ---------------------------------------------------------------------------
// POST /chat (protected) – send message to AI companion
// ---------------------------------------------------------------------------

router.post(
  '/chat',
  authMiddleware,
  validate(chatSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.userId;
      const { message } = req.body;

      // Get user profile for context
      const profile = await prisma.profile.findUnique({ where: { userId } });
      if (!profile) {
        res.status(400).json({ error: 'Profil nicht gefunden.' });
        return;
      }

      // Get recent messages for context
      const recentMessages = await prisma.companionMessage.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });

      // Build message history (oldest first)
      const history = recentMessages
        .reverse()
        .map((msg) => ({
          role: msg.role as 'user' | 'assistant',
          content: msg.content,
        }));

      // Add the new user message
      history.push({ role: 'user', content: message });

      // Call AI companion service
      const aiResponse = await chat(history, {
        level: profile.currentLevel,
        specialty: profile.specialty,
      });

      const [, assistantMessage] = await prisma.$transaction([
        prisma.companionMessage.create({
          data: { userId, role: 'user', content: message },
        }),
        prisma.companionMessage.create({
          data: { userId, role: 'assistant', content: aiResponse },
        }),
      ]);

      // Update last active
      await prisma.profile.update({
        where: { userId },
        data: { lastActiveAt: new Date() },
      });

      res.json({ message: assistantMessage });
    } catch (error) {
      console.error('[companion] Chat failed:', error);
      res.status(500).json({ error: 'Fehler bei der Kommunikation mit dem Lernbegleiter.' });
    }
  },
);

// ---------------------------------------------------------------------------
// GET /history (protected) – get chat history
// ---------------------------------------------------------------------------

router.get('/history', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const messages = await prisma.companionMessage.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });

    res.json(messages);
  } catch (error) {
    console.error('[companion] Get history failed:', error);
    res.status(500).json({ error: 'Fehler beim Laden des Chatverlaufs.' });
  }
});

export default router;
