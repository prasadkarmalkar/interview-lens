import {
  answerEvaluationSchema,
  answerEvaluationsSchema,
  gapAnalysisSchema,
  generatedQuestionsSchema,
} from './questions.schemas';

// One valid evaluation. Each test changes a single field with `...spread`,
// so it's obvious what makes that case invalid.
const validEvaluation = {
  score: 8,
  whatWentWell: 'Clear explanation of debouncing',
  improvements: 'Mention the trade-offs',
  sampleAnswer: 'Debounce the input so the API is called once typing stops.',
};

describe('answerEvaluationSchema', () => {
  it('accepts a valid evaluation', () => {
    const result = answerEvaluationSchema.safeParse(validEvaluation);

    // safeParse never throws. It returns { success, data } or
    // { success, error }, so check `success`, not the object itself.
    expect(result.success).toBe(true);
  });

  it('accepts the lowest and highest scores (0 and 10)', () => {
    expect(
      answerEvaluationSchema.safeParse({ ...validEvaluation, score: 0 })
        .success,
    ).toBe(true);
    expect(
      answerEvaluationSchema.safeParse({ ...validEvaluation, score: 10 })
        .success,
    ).toBe(true);
  });

  it('rejects a score above 10', () => {
    const result = answerEvaluationSchema.safeParse({
      ...validEvaluation,
      score: 12,
    });

    expect(result.success).toBe(false);
  });

  it('rejects a negative score', () => {
    const result = answerEvaluationSchema.safeParse({
      ...validEvaluation,
      score: -1,
    });

    expect(result.success).toBe(false);
  });

  it('rejects a score that is not a whole number', () => {
    const result = answerEvaluationSchema.safeParse({
      ...validEvaluation,
      score: 7.5,
    });

    expect(result.success).toBe(false);
  });

  it('rejects empty feedback text', () => {
    const result = answerEvaluationSchema.safeParse({
      ...validEvaluation,
      whatWentWell: '',
    });

    expect(result.success).toBe(false);
  });

  it('rejects feedback that is only spaces', () => {
    // The schema trims first, so '   ' becomes '' and fails min(1).
    const result = answerEvaluationSchema.safeParse({
      ...validEvaluation,
      improvements: '   ',
    });

    expect(result.success).toBe(false);
  });

  it('rejects an evaluation with a missing field', () => {
    // Pull sampleAnswer out and keep the rest.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { sampleAnswer, ...withoutSampleAnswer } = validEvaluation;

    const result = answerEvaluationSchema.safeParse(withoutSampleAnswer);

    expect(result.success).toBe(false);
  });
});

describe('answerEvaluationsSchema', () => {
  it('accepts exactly one evaluation per answer', () => {
    const result = answerEvaluationsSchema(2).safeParse([
      validEvaluation,
      validEvaluation,
    ]);

    expect(result.success).toBe(true);
  });

  it('rejects more evaluations than answers', () => {
    const result = answerEvaluationsSchema(2).safeParse([
      validEvaluation,
      validEvaluation,
      validEvaluation,
    ]);

    expect(result.success).toBe(false);
  });

  it('rejects fewer evaluations than answers', () => {
    const result = answerEvaluationsSchema(2).safeParse([validEvaluation]);

    expect(result.success).toBe(false);
  });

  it('rejects the whole list if one evaluation is invalid', () => {
    const result = answerEvaluationsSchema(2).safeParse([
      validEvaluation,
      { ...validEvaluation, score: 12 },
    ]);

    expect(result.success).toBe(false);
  });
});

describe('gapAnalysisSchema', () => {
  const validGapAnalysis = {
    requiredSkills: ['React', 'Node.js'],
    candidateStrengths: ['React'],
    skillGaps: ['Node.js'],
  };

  it('accepts a valid gap analysis', () => {
    expect(gapAnalysisSchema.safeParse(validGapAnalysis).success).toBe(true);
  });

  it('accepts empty strengths and gaps', () => {
    // A candidate can match nothing, or everything.
    const result = gapAnalysisSchema.safeParse({
      ...validGapAnalysis,
      candidateStrengths: [],
      skillGaps: [],
    });

    expect(result.success).toBe(true);
  });

  it('rejects an analysis with no required skills', () => {
    const result = gapAnalysisSchema.safeParse({
      ...validGapAnalysis,
      requiredSkills: [],
    });

    expect(result.success).toBe(false);
  });

  it('rejects blank skill names', () => {
    const result = gapAnalysisSchema.safeParse({
      ...validGapAnalysis,
      skillGaps: ['  '],
    });

    expect(result.success).toBe(false);
  });
});

describe('generatedQuestionsSchema', () => {
  const question = {
    question: 'What is a React hook?',
    category: 'TECHNICAL',
    difficulty: 'EASY',
  };

  // Builds a list of `count` copies of the question above.
  const questions = (count: number) =>
    Array.from({ length: count }, () => question);

  it('accepts between 13 and 15 questions', () => {
    expect(generatedQuestionsSchema.safeParse(questions(13)).success).toBe(
      true,
    );
    expect(generatedQuestionsSchema.safeParse(questions(15)).success).toBe(
      true,
    );
  });

  it('rejects too few or too many questions', () => {
    expect(generatedQuestionsSchema.safeParse(questions(12)).success).toBe(
      false,
    );
    expect(generatedQuestionsSchema.safeParse(questions(16)).success).toBe(
      false,
    );
  });

  it('rejects an unknown category or difficulty', () => {
    const withBadCategory = [
      ...questions(12),
      { ...question, category: 'TRIVIA' },
    ];
    const withBadDifficulty = [
      ...questions(12),
      { ...question, difficulty: 'EXTREME' },
    ];

    expect(generatedQuestionsSchema.safeParse(withBadCategory).success).toBe(
      false,
    );
    expect(generatedQuestionsSchema.safeParse(withBadDifficulty).success).toBe(
      false,
    );
  });

  it('rejects a blank question', () => {
    const result = generatedQuestionsSchema.safeParse([
      ...questions(12),
      { ...question, question: '' },
    ]);

    expect(result.success).toBe(false);
  });
});
