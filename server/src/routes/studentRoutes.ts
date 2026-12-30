import path from 'node:path';
import fs from 'node:fs';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Examination } from '../models/Examination.js';
import { ExamAssignment } from '../models/ExamAssignment.js';
import { Attempt } from '../models/Attempt.js';
import { Question } from '../models/Question.js';
import { Response } from '../models/Response.js';
import { Result } from '../models/Result.js';
import { finalizeAttempt } from '../services/attemptFinalizationService.js';
import { AppError } from '../middleware/errorHandler.js';

export const studentRouter = Router();

const QUESTIONS_DIR = path.resolve(process.cwd(), 'storage/questions');

studentRouter.get('/questions/image/:filename', requireAuth, (req, res, next) => {
  try {
    const filename = path.basename(String(req.params.filename));
    if (!/^(exam_[a-f0-9]+_)?q\d+\.png$/i.test(filename)) {
      throw new AppError('Invalid image filename', 400, 'INVALID_FILENAME');
    }
    const fullPath = path.join(QUESTIONS_DIR, filename);
    if (!fs.existsSync(fullPath)) {
      throw new AppError('Question image not found', 404, 'IMAGE_NOT_FOUND');
    }
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(fullPath);
  } catch (err) {
    next(err);
  }
});

studentRouter.get('/student/exams', requireAuth, requireRole('STUDENT'), async (req, res, next) => {
  try {
    const studentId = req.auth!.sub;
    const assignments = await ExamAssignment.find({ studentId }).lean();
    const examIds = assignments.map((a) => a.examinationId);
    const exams = await Examination.find({
      _id: { $in: examIds },
      status: { $in: ['Active', 'Scheduled', 'Closed'] },
    }).lean();

    const attempts = await Attempt.find({ studentId, examinationId: { $in: examIds } })
      .sort({ attemptNumber: -1 })
      .lean();

    const data = exams.map((exam) => {
      const assignment = assignments.find(
        (a) => a.examinationId.toString() === exam._id.toString()
      );
      const examAttempts = attempts.filter(
        (at) => at.examinationId.toString() === exam._id.toString()
      );
      const activeAttempt = examAttempts.find((at) => at.status === 'IN_PROGRESS');
      const latestAttempt = examAttempts[0] || null;
      return {
        ...exam,
        allowedAttempts: assignment?.allowedAttempts ?? 1,
        attemptsUsed: examAttempts.length,
        activeAttemptId: activeAttempt?._id.toString() ?? null,
        latestAttemptId: latestAttempt?._id.toString() ?? null,
        latestAttemptStatus: latestAttempt?.status ?? null,
      };
    });

    res.json({ exams: data });
  } catch (err) {
    next(err);
  }
});

studentRouter.get(
  '/exams/:id/instructions',
  requireAuth,
  requireRole('STUDENT'),
  async (req, res, next) => {
    try {
      const studentId = req.auth!.sub;
      const examId = String(req.params.id);
      const assignment = await ExamAssignment.findOne({ examinationId: examId, studentId });
      if (!assignment) {
        throw new AppError('You are not assigned to this examination', 403, 'FORBIDDEN');
      }
      const exam = await Examination.findById(examId).lean();
      if (!exam) {
        throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
      }
      res.json({ examination: exam });
    } catch (err) {
      next(err);
    }
  }
);

studentRouter.post(
  '/exams/:id/start',
  requireAuth,
  requireRole('STUDENT'),
  async (req, res, next) => {
    try {
      const studentId = req.auth!.sub;
      const examId = String(req.params.id);

      const assignment = await ExamAssignment.findOne({ examinationId: examId, studentId });
      if (!assignment) {
        throw new AppError('You are not assigned to this examination', 403, 'FORBIDDEN');
      }

      const exam = await Examination.findById(examId);
      if (!exam || exam.status !== 'Active') {
        throw new AppError('Examination is not currently active', 400, 'EXAM_NOT_ACTIVE');
      }

      const now = new Date();
      if (exam.startDate && now < exam.startDate) {
        throw new AppError('Examination has not started yet', 400, 'EXAM_NOT_STARTED');
      }
      if (exam.endDate && now > exam.endDate) {
        throw new AppError('Examination window has ended', 400, 'EXAM_ENDED');
      }

      // Resume existing active attempt if present
      const existingActive = await Attempt.findOne({
        examinationId: exam._id,
        studentId,
        status: 'IN_PROGRESS',
      });
      if (existingActive) {
        if (now >= existingActive.expiresAt) {
          await finalizeAttempt(existingActive._id.toString(), 'AUTO_SUBMITTED');
          throw new AppError('Your previous attempt has expired', 400, 'ATTEMPT_EXPIRED');
        }
        res.json({ attempt: existingActive, serverTime: now.toISOString() });
        return;
      }

      const attemptCount = await Attempt.countDocuments({ examinationId: exam._id, studentId });
      if (attemptCount >= assignment.allowedAttempts) {
        throw new AppError(
          'Maximum allowed attempts reached for this examination',
          403,
          'MAX_ATTEMPTS_REACHED'
        );
      }

      const startedAt = now;
      const expiresAt = new Date(startedAt.getTime() + exam.durationMinutes * 60 * 1000);

      const attempt = await Attempt.create({
        examinationId: exam._id,
        examinationVersion: exam.version,
        studentId,
        attemptNumber: attemptCount + 1,
        startedAt,
        expiresAt,
        currentQuestion: 1,
        status: 'IN_PROGRESS',
        lastHeartbeat: now,
        lastSavedAt: now,
      });

      res.status(201).json({ attempt, serverTime: now.toISOString() });
    } catch (err) {
      next(err);
    }
  }
);

studentRouter.get('/attempts/:id', requireAuth, requireRole('STUDENT'), async (req, res, next) => {
  try {
    const attempt = await Attempt.findById(req.params.id).lean();
    if (!attempt || attempt.studentId.toString() !== req.auth!.sub) {
      throw new AppError('Attempt not found', 404, 'ATTEMPT_NOT_FOUND');
    }

    const now = new Date();
    if (attempt.status === 'IN_PROGRESS' && now >= new Date(attempt.expiresAt)) {
      const finalized = await finalizeAttempt(attempt._id.toString(), 'AUTO_SUBMITTED');
      res.json({
        attempt: finalized.attempt,
        serverTime: now.toISOString(),
        remainingSeconds: 0,
      });
      return;
    }

    const remainingSeconds =
      attempt.status === 'IN_PROGRESS'
        ? Math.max(0, Math.floor((new Date(attempt.expiresAt).getTime() - now.getTime()) / 1000))
        : 0;

    res.json({
      attempt,
      serverTime: now.toISOString(),
      remainingSeconds,
    });
  } catch (err) {
    next(err);
  }
});

studentRouter.get(
  '/attempts/:id/questions',
  requireAuth,
  requireRole('STUDENT'),
  async (req, res, next) => {
    try {
      const attempt = await Attempt.findById(req.params.id).lean();
      if (!attempt || attempt.studentId.toString() !== req.auth!.sub) {
        throw new AppError('Attempt not found', 404, 'ATTEMPT_NOT_FOUND');
      }

      // Explicitly exclude correctAnswer from active examination endpoints
      const questions = await Question.find({
        examinationId: attempt.examinationId,
        examinationVersion: attempt.examinationVersion,
      })
        .select('-correctAnswer')
        .sort({ questionNumber: 1 })
        .lean();

      const responses = await Response.find({ attemptId: attempt._id }).lean();

      res.json({ questions, responses });
    } catch (err) {
      next(err);
    }
  }
);

const saveResponseSchema = z.object({
  selectedAnswer: z.string().nullable(),
  isVisited: z.boolean().optional(),
  isMarkedForReview: z.boolean().optional(),
  currentQuestion: z.number().int().min(1).optional(),
  revision: z.number().int().min(1).optional(),
});

studentRouter.put(
  '/attempts/:id/responses/:questionId',
  requireAuth,
  requireRole('STUDENT'),
  async (req, res, next) => {
    try {
      const payload = saveResponseSchema.parse(req.body);
      const attempt = await Attempt.findById(req.params.id);
      if (!attempt || attempt.studentId.toString() !== req.auth!.sub) {
        throw new AppError('Attempt not found', 404, 'ATTEMPT_NOT_FOUND');
      }

      if (attempt.status !== 'IN_PROGRESS') {
        throw new AppError('Examination already submitted', 409, 'ATTEMPT_LOCKED');
      }

      const now = new Date();
      if (now > attempt.expiresAt) {
        await finalizeAttempt(attempt._id.toString(), 'AUTO_SUBMITTED');
        throw new AppError('Examination time has expired', 409, 'ATTEMPT_EXPIRED');
      }

      const question = await Question.findOne({
        _id: req.params.questionId,
        examinationId: attempt.examinationId,
        examinationVersion: attempt.examinationVersion,
      });
      if (!question) {
        throw new AppError('Question not found', 404, 'QUESTION_NOT_FOUND');
      }

      let normalizedAnswer: string | null = payload.selectedAnswer;
      if (normalizedAnswer !== null) {
        normalizedAnswer = normalizedAnswer.trim();
        if (normalizedAnswer === '') {
          normalizedAnswer = null;
        } else if (question.questionType === 'NUMERICAL') {
          const num = Number(normalizedAnswer);
          if (!Number.isFinite(num)) {
            throw new AppError('Invalid numerical answer', 400, 'INVALID_NUMERICAL');
          }
        } else if (!['A', 'B', 'C', 'D'].includes(normalizedAnswer.toUpperCase())) {
          throw new AppError('Invalid MCQ option', 400, 'INVALID_OPTION');
        } else {
          normalizedAnswer = normalizedAnswer.toUpperCase();
        }
      }

      const existing = await Response.findOne({
        attemptId: attempt._id,
        questionId: question._id,
      });

      if (existing && payload.revision && payload.revision < existing.revision) {
        res.json({ response: existing, staleIgnored: true });
        return;
      }

      const nextRevision = (existing?.revision ?? 0) + 1;
      const saved = await Response.findOneAndUpdate(
        { attemptId: attempt._id, questionId: question._id },
        {
          $set: {
            selectedAnswer: normalizedAnswer,
            isVisited: payload.isVisited ?? true,
            isMarkedForReview: payload.isMarkedForReview ?? existing?.isMarkedForReview ?? false,
            revision: nextRevision,
            savedAt: now,
          },
        },
        { upsert: true, new: true }
      );

      attempt.lastSavedAt = now;
      if (payload.currentQuestion) {
        attempt.currentQuestion = payload.currentQuestion;
      }
      await attempt.save();

      res.json({ response: saved, serverTime: now.toISOString() });
    } catch (err) {
      next(err);
    }
  }
);

studentRouter.post(
  '/attempts/:id/heartbeat',
  requireAuth,
  requireRole('STUDENT'),
  async (req, res, next) => {
    try {
      const attempt = await Attempt.findById(req.params.id);
      if (!attempt || attempt.studentId.toString() !== req.auth!.sub) {
        throw new AppError('Attempt not found', 404, 'ATTEMPT_NOT_FOUND');
      }

      const now = new Date();
      if (attempt.status === 'IN_PROGRESS' && now >= attempt.expiresAt) {
        const finalized = await finalizeAttempt(attempt._id.toString(), 'AUTO_SUBMITTED');
        res.json({
          status: finalized.attempt.status,
          remainingSeconds: 0,
          serverTime: now.toISOString(),
        });
        return;
      }

      if (attempt.status === 'IN_PROGRESS') {
        attempt.lastHeartbeat = now;
        await attempt.save();
      }

      const remainingSeconds =
        attempt.status === 'IN_PROGRESS'
          ? Math.max(0, Math.floor((attempt.expiresAt.getTime() - now.getTime()) / 1000))
          : 0;

      res.json({
        status: attempt.status,
        remainingSeconds,
        serverTime: now.toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);

studentRouter.post(
  '/attempts/:id/submit',
  requireAuth,
  requireRole('STUDENT'),
  async (req, res, next) => {
    try {
      const attempt = await Attempt.findById(req.params.id);
      if (!attempt || attempt.studentId.toString() !== req.auth!.sub) {
        throw new AppError('Attempt not found', 404, 'ATTEMPT_NOT_FOUND');
      }

      const targetStatus = new Date() >= attempt.expiresAt ? 'AUTO_SUBMITTED' : 'SUBMITTED';
      const finalized = await finalizeAttempt(attempt._id.toString(), targetStatus);

      res.json({
        attempt: finalized.attempt,
        resultId: finalized.result._id.toString(),
      });
    } catch (err) {
      next(err);
    }
  }
);

studentRouter.get(
  '/attempts/:id/result',
  requireAuth,
  requireRole('STUDENT'),
  async (req, res, next) => {
    try {
      const attempt = await Attempt.findById(req.params.id).lean();
      if (!attempt || attempt.studentId.toString() !== req.auth!.sub) {
        throw new AppError('Attempt not found', 404, 'ATTEMPT_NOT_FOUND');
      }

      const exam = await Examination.findById(attempt.examinationId).lean();
      if (!exam) {
        throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
      }

      if (!exam.resultRelease) {
        throw new AppError('Results have not been released yet', 403, 'RESULTS_NOT_RELEASED');
      }

      const result = await Result.findOne({ attemptId: attempt._id }).lean();
      if (!result) {
        throw new AppError('Result not found', 404, 'RESULT_NOT_FOUND');
      }

      // Never send correctAnswer unless admin enabled answerReviewRelease
      const sanitizedEvaluations = exam.answerReviewRelease
        ? result.questionEvaluations
        : result.questionEvaluations.map(({ correctAnswer: _c, ...rest }) => rest);

      res.json({
        examination: {
          title: exam.title,
          maximumMarks: exam.maximumMarks,
          totalQuestions: exam.totalQuestions,
          answerReviewRelease: exam.answerReviewRelease,
        },
        result: {
          ...result,
          questionEvaluations: sanitizedEvaluations,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);
