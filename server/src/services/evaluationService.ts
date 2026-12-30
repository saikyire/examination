import type { IQuestion } from '../models/Question.js';
import type { IResponse } from '../models/Response.js';
import type { IQuestionEvaluation, QuestionEvalStatus } from '../models/Result.js';

export interface EvaluationSummary {
  mathematicsScore: number;
  physicsScore: number;
  chemistryScore: number;
  totalScore: number;
  maximumMarks: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  deletedCount: number;
  accuracy: number;
  scorePercentage: number;
  questionEvaluations: IQuestionEvaluation[];
}

export function isNumericalAnswerCorrect(selected: string, correct: string): boolean {
  const parsedSelected = Number(selected.trim());
  const parsedCorrect = Number(correct.trim());
  if (!Number.isFinite(parsedSelected) || !Number.isFinite(parsedCorrect)) {
    return false;
  }
  // Preserves source HTML rule: Math.round(+a) == +k
  return Math.round(parsedSelected) === parsedCorrect;
}

export function evaluateAttemptResponses(
  questions: IQuestion[],
  responses: IResponse[],
  maximumMarks: number
): EvaluationSummary {
  const responseMap = new Map<string, IResponse>();
  for (const r of responses) {
    responseMap.set(r.questionId.toString(), r);
  }

  let mathematicsScore = 0;
  let physicsScore = 0;
  let chemistryScore = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  let deletedCount = 0;

  const questionEvaluations: IQuestionEvaluation[] = [];

  for (const q of questions) {
    const resp = responseMap.get(q._id.toString());
    const selectedAnswer = resp?.selectedAnswer?.trim() || null;

    let status: QuestionEvalStatus;
    let marksAwarded = 0;

    if (q.isDeleted) {
      status = 'DELETED';
      marksAwarded = q.positiveMarks; // +4 awarded to every submitted attempt
      deletedCount += 1;
    } else if (!selectedAnswer) {
      status = 'UNANSWERED';
      marksAwarded = 0;
      unansweredCount += 1;
    } else {
      const isCorrect =
        q.questionType === 'NUMERICAL'
          ? isNumericalAnswerCorrect(selectedAnswer, q.correctAnswer)
          : selectedAnswer.toUpperCase() === q.correctAnswer.trim().toUpperCase();

      if (isCorrect) {
        status = 'CORRECT';
        marksAwarded = q.positiveMarks;
        correctCount += 1;
      } else {
        status = 'WRONG';
        marksAwarded = q.negativeMarks;
        wrongCount += 1;
      }
    }

    if (q.subject === 'Mathematics') mathematicsScore += marksAwarded;
    else if (q.subject === 'Physics') physicsScore += marksAwarded;
    else if (q.subject === 'Chemistry') chemistryScore += marksAwarded;

    questionEvaluations.push({
      questionId: q._id,
      questionNumber: q.questionNumber,
      subject: q.subject,
      questionType: q.questionType,
      selectedAnswer,
      correctAnswer: q.correctAnswer,
      marksAwarded,
      status,
    });
  }

  const totalScore = mathematicsScore + physicsScore + chemistryScore;
  const attemptedNonDeleted = correctCount + wrongCount;
  const accuracy =
    attemptedNonDeleted > 0
      ? Number(((correctCount / attemptedNonDeleted) * 100).toFixed(2))
      : 0;
  const scorePercentage =
    maximumMarks > 0 ? Number(((totalScore / maximumMarks) * 100).toFixed(2)) : 0;

  return {
    mathematicsScore,
    physicsScore,
    chemistryScore,
    totalScore,
    maximumMarks,
    correctCount,
    wrongCount,
    unansweredCount,
    deletedCount,
    accuracy,
    scorePercentage,
    questionEvaluations,
  };
}
