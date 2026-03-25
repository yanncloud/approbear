import { afterEach, describe, expect, it } from 'vitest';
import {
  evaluateCloze,
  evaluateMultipleChoiceSet,
  evaluateSpeaking,
} from './feedbackService';

const originalKey = process.env.GEMINI_API_KEY;

afterEach(() => {
  process.env.GEMINI_API_KEY = originalKey;
});

describe('feedback fallbacks', () => {
  it('scores multiple-choice sets deterministically without AI', async () => {
    delete process.env.GEMINI_API_KEY;

    const feedback = await evaluateMultipleChoiceSet([
      {
        question: 'Was bedeutet Dyspnoe?',
        options: ['Atemnot', 'Schmerzen', 'Fieber'],
        correctIndex: 0,
        selectedIndex: 0,
      },
      {
        question: 'Was bedeutet Anamnese?',
        options: ['Bildgebung', 'Krankengeschichte', 'Operation'],
        correctIndex: 1,
        selectedIndex: 2,
      },
    ]);

    expect(feedback.score).toBe(0.5);
    expect(feedback.correct).toBe(false);
    expect(feedback.languageCorrections[0]).toContain('Frage 2');
  });

  it('returns covered and missed points for speaking tasks', async () => {
    delete process.env.GEMINI_API_KEY;

    const feedback = await evaluateSpeaking(
      'Anamnese bei Bauchschmerzen',
      'Guten Tag. Ich moechte die Schmerzdauer erfragen und die Lokalisation erfragen.',
      ['Begruessung', 'Schmerzdauer erfragen', 'Lokalisation erfragen', 'Medikation erfragen'],
    );

    expect(feedback.coveredPoints.length).toBeGreaterThan(0);
    expect(feedback.missedPoints).toContain('Begruessung');
  });

  it('evaluates cloze answers via fallback', async () => {
    delete process.env.GEMINI_API_KEY;

    const feedback = await evaluateCloze('Der Patient hat ___1___', [
      { correct: 'Schmerzen', answer: 'Schmerzen' },
      { correct: 'Fieber', answer: 'Husten' },
    ]);

    expect(feedback.score).toBe(0.5);
    expect(feedback.languageCorrections[0]).toContain('Lücke 2');
  });
});
