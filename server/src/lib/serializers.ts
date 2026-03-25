function safeParse<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function serializePlacementResult<
  T extends {
    strengths: string;
    weaknesses: string;
    rawAnswers: string;
  },
>(result: T) {
  return {
    ...result,
    strengths: safeParse<string[]>(result.strengths, []),
    weaknesses: safeParse<string[]>(result.weaknesses, []),
    rawAnswers: safeParse<Record<string, unknown>>(result.rawAnswers, {}),
  };
}

export function serializeChallenge<
  T extends {
    content: string;
    expectedOutcome: string;
  },
>(challenge: T) {
  return {
    ...challenge,
    content: safeParse<Record<string, unknown>>(challenge.content, {}),
    expectedOutcome: safeParse<Record<string, unknown>>(challenge.expectedOutcome, {}),
  };
}

export function serializeSimulatedTest<T extends { content: string }>(test: T) {
  return {
    ...test,
    content: safeParse<Record<string, unknown>>(test.content, {}),
  };
}

export function serializeUnit<
  T extends {
    challenges: Array<{
      content: string;
      expectedOutcome: string;
    }>;
    simulatedTest?: { content: string } | null;
  },
>(unit: T) {
  return {
    ...unit,
    challenges: unit.challenges.map(serializeChallenge),
    simulatedTest: unit.simulatedTest
      ? serializeSimulatedTest(unit.simulatedTest)
      : unit.simulatedTest,
  };
}

export function serializeLearningPath<
  T extends {
    units: Array<{
      challenges: Array<{
        content: string;
        expectedOutcome: string;
      }>;
      simulatedTest?: { content: string } | null;
    }>;
  },
>(learningPath: T) {
  return {
    ...learningPath,
    units: learningPath.units.map(serializeUnit),
  };
}

export function serializeChallengeAttempt<
  T extends {
    answer: string;
    feedback: string;
  },
>(attempt: T) {
  return {
    ...attempt,
    answer: safeParse<Record<string, unknown>>(attempt.answer, {}),
    feedback: safeParse<Record<string, unknown>>(attempt.feedback, {}),
  };
}

export function serializeSimulatedTestAttempt<
  T extends {
    answers: string;
    feedback: string;
    weaknesses: string;
    recommendations: string;
    simulatedTest?: { content: string } | null;
  },
>(attempt: T) {
  return {
    ...attempt,
    answers: safeParse<Record<string, unknown>>(attempt.answers, {}),
    feedback: safeParse<Record<string, unknown>>(attempt.feedback, {}),
    weaknesses: safeParse<string[]>(attempt.weaknesses, []),
    recommendations: safeParse<string[]>(attempt.recommendations, []),
    simulatedTest: attempt.simulatedTest
      ? serializeSimulatedTest(attempt.simulatedTest)
      : attempt.simulatedTest,
  };
}

export function serializeScanAnalysis<
  T extends {
    analysis: string;
  },
>(analysis: T) {
  return {
    ...analysis,
    analysis: safeParse<Record<string, unknown>>(analysis.analysis, {}),
  };
}
