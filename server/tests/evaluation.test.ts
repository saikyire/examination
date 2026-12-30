import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import {
  evaluateAttemptResponses,
  isNumericalAnswerCorrect,
} from '../src/services/evaluationService.js';
import type { IQuestion } from '../src/models/Question.js';
import type { IResponse } from '../src/models/Response.js';

function makeQuestion(
  qNum: number,
  subject: 'Mathematics' | 'Physics' | 'Chemistry',
  questionType: 'MCQ' | 'NUMERICAL',
  correctAnswer: string,
  isDeleted = false
): IQuestion {
  return {
    _id: new mongoose.Types.ObjectId(),
    questionNumber: qNum,
    subject,
    questionType,
    correctAnswer,
    positiveMarks: 4,
    negativeMarks: -1,
    isDeleted,
  } as unknown as IQuestion;
}

describe('Evaluation Engine', () => {
  it('applies Math.round for numerical questions', () => {
    expect(isNumericalAnswerCorrect('15.2', '15')).toBe(true);
    expect(isNumericalAnswerCorrect('14.8', '15')).toBe(true);
    expect(isNumericalAnswerCorrect('16', '15')).toBe(false);
    expect(isNumericalAnswerCorrect('abc', '15')).toBe(false);
  });

  it('awards +4 for Q46 deleted regardless of response and excludes from accuracy', () => {
    const q1 = makeQuestion(1, 'Mathematics', 'MCQ', 'A');
    const q2 = makeQuestion(26, 'Physics', 'MCQ', 'B');
    const q46 = makeQuestion(46, 'Physics', 'NUMERICAL', 'del', true);
    const q51 = makeQuestion(51, 'Chemistry', 'MCQ', 'C');

    const responses = [
      { questionId: q1._id, selectedAnswer: 'A' },
      { questionId: q2._id, selectedAnswer: 'D' }, // wrong (-1)
      { questionId: q46._id, selectedAnswer: null }, // deleted (+4)
      // q51 unanswered (0)
    ] as unknown as IResponse[];

    const result = evaluateAttemptResponses([q1, q2, q46, q51], responses, 300);

    expect(result.mathematicsScore).toBe(4);
    expect(result.physicsScore).toBe(3); // -1 + 4
    expect(result.chemistryScore).toBe(0);
    expect(result.totalScore).toBe(7);
    expect(result.correctCount).toBe(1);
    expect(result.wrongCount).toBe(1);
    expect(result.unansweredCount).toBe(1);
    expect(result.deletedCount).toBe(1);
    expect(result.accuracy).toBe(50); // 1 / (1 + 1) * 100
  });
});
