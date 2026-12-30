import mongoose from 'mongoose';
import { Attempt, type AttemptStatus, type IAttempt } from '../models/Attempt.js';
import { Examination } from '../models/Examination.js';
import { Question } from '../models/Question.js';
import { Response } from '../models/Response.js';
import { Result, type IResult } from '../models/Result.js';
import { evaluateAttemptResponses } from './evaluationService.js';
import { AppError } from '../middleware/errorHandler.js';

export async function finalizeAttempt(
  attemptId: string,
  targetStatus: Exclude<AttemptStatus, 'IN_PROGRESS'> = 'SUBMITTED'
): Promise<{ attempt: IAttempt; result: IResult }> {
  const existingAttempt = await Attempt.findById(attemptId);
  if (!existingAttempt) {
    throw new AppError('Attempt not found', 404, 'ATTEMPT_NOT_FOUND');
  }

  // Idempotent return if already finalized
  if (existingAttempt.status !== 'IN_PROGRESS') {
    const existingResult = await Result.findOne({ attemptId: existingAttempt._id });
    if (existingResult) {
      return { attempt: existingAttempt, result: existingResult };
    }
  }

  const submittedAt =
    targetStatus === 'AUTO_SUBMITTED'
      ? new Date(Math.min(Date.now(), existingAttempt.expiresAt.getTime()))
      : new Date();

  const updatedAttempt = await Attempt.findOneAndUpdate(
    { _id: existingAttempt._id, status: 'IN_PROGRESS' },
    { $set: { status: targetStatus, submittedAt } },
    { new: true }
  );

  // Race-condition guard: another request finalized it concurrently
  if (!updatedAttempt) {
    const latestAttempt = await Attempt.findById(attemptId);
    const existingResult = await Result.findOne({ attemptId: existingAttempt._id });
    if (latestAttempt && existingResult) {
      return { attempt: latestAttempt, result: existingResult };
    }
    throw new AppError('Attempt could not be finalized', 409, 'FINALIZATION_CONFLICT');
  }

  const exam = await Examination.findById(updatedAttempt.examinationId);
  if (!exam) {
    throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
  }

  const questions = await Question.find({
    examinationId: updatedAttempt.examinationId,
    examinationVersion: updatedAttempt.examinationVersion,
  }).sort({ questionNumber: 1 });

  const responses = await Response.find({ attemptId: updatedAttempt._id });

  const summary = evaluateAttemptResponses(questions, responses, exam.maximumMarks);
  const timeTakenSeconds = Math.max(
    0,
    Math.min(
      exam.durationMinutes * 60,
      Math.round((submittedAt.getTime() - updatedAttempt.startedAt.getTime()) / 1000)
    )
  );

  try {
    const result = await Result.create({
      examinationId: updatedAttempt.examinationId,
      attemptId: updatedAttempt._id,
      studentId: updatedAttempt.studentId,
      ...summary,
      timeTakenSeconds,
      submittedAt,
    });
    return { attempt: updatedAttempt, result };
  } catch (err: unknown) {
    // Handle duplicate key error (11000) idempotently
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code: number }).code === 11000
    ) {
      const existingResult = await Result.findOne({ attemptId: updatedAttempt._id });
      if (existingResult) {
        return { attempt: updatedAttempt, result: existingResult };
      }
    }
    if (err instanceof mongoose.Error) {
      throw new AppError(err.message, 500, 'DB_ERROR');
    }
    throw err;
  }
}
