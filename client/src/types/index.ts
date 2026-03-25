export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  createdAt: string;
  profile?: Profile;
}

export interface Profile {
  id: string;
  userId: string;
  avatarUrl: string | null;
  language: string;
  specialty: 'general_medicine' | 'dentistry';
  learningType: 'visual' | 'auditory' | 'reading' | 'balanced';
  currentLevel: string;
  totalXP: number;
  streakDays: number;
  lastActiveAt: string;
  onboardingDone: boolean;
  createdAt?: string;
  updatedAt?: string;
  user?: Pick<User, 'id' | 'email' | 'firstName' | 'lastName'>;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface PlacementAnswers {
  selfAssessment: {
    currentLevel: string;
    yearsStudying: number;
    medicalExperience: string;
    targetExam: string;
  };
  vocabulary: { questionId: string; answer: string }[];
  comprehension: { questionId: string; answer: string }[];
  situational: { questionId: string; answer: string }[];
  freeText: string;
}

export interface PlacementResult {
  id: string;
  estimatedLevel: string;
  confidence: number;
  strengths: string[];
  weaknesses: string[];
  recommendedTrack: 'general_medicine' | 'dentistry';
  recommendedFirstUnit: string;
  explanation: string;
  rawAnswers?: Record<string, unknown>;
}

export interface LearningPath {
  id: string;
  userId?: string;
  specialty: 'general_medicine' | 'dentistry';
  level: string;
  units: Unit[];
}

export interface Unit {
  id: string;
  learningPathId?: string;
  order: number;
  title: string;
  description: string;
  objective: string;
  xpReward: number;
  status: 'locked' | 'available' | 'in_progress' | 'completed';
  challenges: Challenge[];
  simulatedTest?: SimulatedTest | null;
}

export interface MultipleChoiceQuestion {
  question: string;
  options: string[];
  correctIndex?: number;
  context?: string;
}

export interface MultipleChoiceContent {
  question?: string;
  options?: string[];
  context?: string;
  questions?: MultipleChoiceQuestion[];
}

export interface ClozeGap {
  id: string;
  correct?: string;
  hint?: string;
}

export interface ClozeContent {
  text: string;
  gaps: ClozeGap[];
  context?: string;
}

export interface SpeakingContent {
  scenario: string;
  patientRole?: string;
  doctorTask?: string;
  expectedPoints?: string[];
  hints?: string[];
  context?: string;
  timeLimit?: number;
}

export interface ExpectedOutcome {
  correctIndex?: number;
  correctIndices?: number[];
  correctAnswers?: string[];
  requiredElements?: string[];
  expectedPoints?: string[];
  evaluationCriteria?: string[];
  sampleAnswer?: string;
}

export type ChallengeContent =
  | MultipleChoiceContent
  | ClozeContent
  | SpeakingContent
  | Record<string, unknown>;

export interface Challenge {
  id: string;
  unitId: string;
  order: number;
  title: string;
  description: string;
  objective: string;
  type: 'ai_speaking' | 'multiple_choice' | 'cloze' | 'mixed';
  difficulty: 'easy' | 'medium' | 'hard';
  content: ChallengeContent;
  expectedOutcome: ExpectedOutcome;
  xpReward: number;
  status: 'locked' | 'available' | 'in_progress' | 'completed';
}

export interface Feedback {
  score: number;
  correct: boolean;
  explanation: string;
  improvementTips: string[];
  languageCorrections: string[];
}

export interface SpeakingFeedback extends Feedback {
  pronunciationTips: string[];
  alternativeFormulations: string[];
  medicalTerminologyFeedback: string[];
  coveredPoints: string[];
  missedPoints: string[];
}

export interface DialogueTurn {
  speaker: 'patient' | 'instruction';
  text: string;
}

export interface SimulatedTestContent {
  title: string;
  description: string;
  duration: number;
  sections: {
    patientDialogue: {
      title: string;
      instruction: string;
      patientProfile: {
        name: string;
        age: number;
        gender: string;
        chiefComplaint: string;
        history: string;
      };
      dialogueTurns: DialogueTurn[];
      expectedCoverage: string[];
    };
    vocabulary: {
      title: string;
      instruction: string;
      questions: {
        question: string;
        options: string[];
        correctIndex: number;
      }[];
    };
    clinicalScenarios: {
      title: string;
      instruction: string;
      scenarios: {
        scenario: string;
        question: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }[];
    };
  };
}

export interface SimulatedTest {
  id: string;
  unitId: string;
  title: string;
  description: string;
  duration: number;
  content: SimulatedTestContent;
  status: 'locked' | 'available' | 'completed';
}

export interface SimulatedTestResult {
  overallScore: number;
  overallPercentage: number;
  passed: boolean;
  sectionScores: {
    section: string;
    score: number;
    maxScore: number;
    percentage: number;
    feedback: string;
  }[];
  feedback: string;
  weaknesses: string[];
  recommendations: string[];
}

export interface SimulatedTestAttempt {
  id: string;
  userId: string;
  simulatedTestId: string;
  answers: {
    dialogueResponse?: string;
    vocabularyAnswers?: number[];
    scenarioAnswers?: number[];
  };
  score: number;
  feedback: {
    sectionScores: {
      section: string;
      score: number;
      maxScore: number;
      percentage: number;
      feedback: string;
    }[];
    detailedFeedback: string;
  };
  weaknesses: string[];
  recommendations: string[];
  xpEarned: number;
  completedAt: string;
  simulatedTest?: SimulatedTest;
}

export interface CompanionMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface ProgressSummary {
  totalXP: number;
  completedChallenges: number;
  completedUnits: number;
  totalUnits: number;
  currentStreak: number;
  currentLevel: string;
  lastActiveAt: string;
}

export interface XPTransaction {
  id: string;
  amount: number;
  source: string;
  sourceId: string | null;
  createdAt: string;
}

export interface TextAnalysis {
  explanation: string;
  summary: string;
  difficultTerms: {
    term: string;
    definition: string;
    example?: string;
  }[];
  improvementSuggestions: string[];
  textLevel?: string;
  levelAssessment: string;
}

export interface ScanAnalysis {
  id: string;
  inputText: string;
  analysis: TextAnalysis;
  createdAt: string;
}
