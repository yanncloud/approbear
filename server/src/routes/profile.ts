import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const updateProfileSchema = z.object({
  language: z.string().optional(),
  specialty: z.enum(['general_medicine', 'dentistry']).optional(),
  learningType: z.enum(['visual', 'auditory', 'reading', 'balanced']).optional(),
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
});

const updateAvatarSchema = z.object({
  avatarUrl: z.string().min(1, 'Avatar-URL ist erforderlich'),
});

// ---------------------------------------------------------------------------
// GET / (protected) – get current user's profile
// ---------------------------------------------------------------------------

router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const profile = await prisma.profile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    if (!profile) {
      res.status(404).json({ error: 'Profil nicht gefunden.' });
      return;
    }

    res.json(profile);
  } catch (error) {
    console.error('[profile] Get profile failed:', error);
    res.status(500).json({ error: 'Fehler beim Laden des Profils.' });
  }
});

// ---------------------------------------------------------------------------
// PUT / (protected) – update profile fields
// ---------------------------------------------------------------------------

router.put(
  '/',
  authMiddleware,
  validate(updateProfileSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.userId;
      const { language, specialty, learningType, firstName, lastName } = req.body;

      // Build profile update data
      const profileData: Record<string, unknown> = {};
      if (language !== undefined) profileData.language = language;
      if (specialty !== undefined) profileData.specialty = specialty;
      if (learningType !== undefined) profileData.learningType = learningType;

      // Update profile if there are profile fields to update
      let profile;
      if (Object.keys(profileData).length > 0) {
        profile = await prisma.profile.update({
          where: { userId },
          data: profileData,
        });
      } else {
        profile = await prisma.profile.findUnique({ where: { userId } });
      }

      // Update user fields if provided
      const userData: Record<string, unknown> = {};
      if (firstName !== undefined) userData.firstName = firstName;
      if (lastName !== undefined) userData.lastName = lastName;

      if (Object.keys(userData).length > 0) {
        await prisma.user.update({
          where: { id: userId },
          data: userData,
        });
      }

      // Fetch full profile with user data for response
      const fullProfile = await prisma.profile.findUnique({
        where: { userId },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      });

      res.json(fullProfile);
    } catch (error) {
      console.error('[profile] Update profile failed:', error);
      res.status(500).json({ error: 'Fehler beim Aktualisieren des Profils.' });
    }
  },
);

// ---------------------------------------------------------------------------
// PUT /avatar (protected) – update avatar URL
// ---------------------------------------------------------------------------

router.put(
  '/avatar',
  authMiddleware,
  validate(updateAvatarSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.userId;
      const { avatarUrl } = req.body;

      const profile = await prisma.profile.update({
        where: { userId },
        data: { avatarUrl },
      });

      res.json(profile);
    } catch (error) {
      console.error('[profile] Update avatar failed:', error);
      res.status(500).json({ error: 'Fehler beim Aktualisieren des Avatars.' });
    }
  },
);

export default router;
