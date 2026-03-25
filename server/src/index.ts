import dotenv from 'dotenv';
dotenv.config();

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';

import authRoutes from './routes/auth';
import onboardingRoutes from './routes/onboarding';
import learningPathRoutes from './routes/learningPath';
import challengeRoutes from './routes/challenge';
import simulatedTestRoutes from './routes/simulatedTest';
import companionRoutes from './routes/companion';
import scanRoutes from './routes/scan';
import profileRoutes from './routes/profile';
import progressRoutes from './routes/progress';

const app = express();
const PORT = parseInt(process.env.PORT || '3001', 10);
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------

app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  }),
);

app.use(express.json({ limit: '10mb' }));

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

app.use('/api/auth', authRoutes);
app.use('/api/onboarding', onboardingRoutes);
app.use('/api/learning-path', learningPathRoutes);
app.use('/api/challenge', challengeRoutes);
app.use('/api/simulated-test', simulatedTestRoutes);
app.use('/api/companion', companionRoutes);
app.use('/api/scan', scanRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/progress', progressRoutes);

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ---------------------------------------------------------------------------
// Error handling
// ---------------------------------------------------------------------------

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server] Unhandled error:', err);
  res.status(500).json({
    error: 'Ein unerwarteter Fehler ist aufgetreten. Bitte versuche es erneut.',
  });
});

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Route nicht gefunden.' });
});

// ---------------------------------------------------------------------------
// Start server
// ---------------------------------------------------------------------------

app.listen(PORT, () => {
  console.log(`[server] Approbear Server läuft auf Port ${PORT}`);
  console.log(`[server] Client-URL: ${CLIENT_URL}`);
  console.log(`[server] Umgebung: ${process.env.NODE_ENV || 'development'}`);
});

export default app;
