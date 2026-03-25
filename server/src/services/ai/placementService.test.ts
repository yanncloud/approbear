import { afterEach, describe, expect, it } from 'vitest';
import { evaluatePlacement } from './placementService';

const originalKey = process.env.GEMINI_API_KEY;

afterEach(() => {
  process.env.GEMINI_API_KEY = originalKey;
});

describe('evaluatePlacement', () => {
  it('uses the fallback and respects the target exam', async () => {
    delete process.env.GEMINI_API_KEY;

    const result = await evaluatePlacement({
      selfAssessment: {
        currentLevel: 'B2',
        yearsStudying: 4,
        medicalExperience: 'clinical',
        targetExam: 'fsp_zahnmedizin',
      },
      vocabulary: [{ questionId: '1', answer: 'Anamnese' }],
      comprehension: [{ questionId: '1', answer: 'Verdacht auf' }],
      situational: [{ questionId: '1', answer: 'Empathisch reagieren' }],
      freeText:
        'Ich erklaere dem Patienten die Diagnose in einfachen Worten und nenne die naechsten Schritte.',
    });

    expect(result.estimatedLevel).toBe('B2');
    expect(result.recommendedTrack).toBe('dentistry');
    expect(result.strengths.length).toBeGreaterThan(0);
    expect(result.weaknesses.length).toBeGreaterThan(0);
  });
});
