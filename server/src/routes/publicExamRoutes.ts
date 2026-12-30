import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Examination } from '../models/Examination.js';
import { Student } from '../models/Student.js';
import { ExamAssignment } from '../models/ExamAssignment.js';
import { Attempt } from '../models/Attempt.js';
import { requireAuth, requireRole, setAuthCookie, signAuthToken } from '../middleware/auth.js';
import { finalizeAttempt } from '../services/attemptFinalizationService.js';
import { AppError } from '../middleware/errorHandler.js';

export const publicExamRouter = Router();

publicExamRouter.get('/exams/:publicExamId', async (req, res, next) => {
  try {
    const exam = await Examination.findOne({ publicExamId: req.params.publicExamId }).lean();
    if (!exam) {
      res.status(404).json({ status: 'INVALID', message: 'Examination not found' });
      return;
    }

    if (!exam.linkActive || exam.status === 'Archived' || exam.status === 'Draft') {
      res.status(403).json({
        status: 'DISABLED',
        message: 'This examination is currently unavailable',
        title: exam.title,
      });
      return;
    }

    const now = new Date();
    if (exam.linkExpiresAt && now > new Date(exam.linkExpiresAt)) {
      res.status(410).json({
        status: 'EXPIRED',
        message: 'This examination link has expired',
        title: exam.title,
      });
      return;
    }

    if (exam.status === 'Scheduled' || (exam.startDate && now < new Date(exam.startDate))) {
      res.json({
        status: 'SCHEDULED',
        message: 'Examination has not started yet',
        examination: {
          _id: exam._id,
          title: exam.title,
          description: exam.description,
          startDate: exam.startDate,
          endDate: exam.endDate,
          durationMinutes: exam.durationMinutes,
          totalQuestions: exam.totalQuestions,
          maximumMarks: exam.maximumMarks,
        },
      });
      return;
    }

    res.json({
      status: 'VALID',
      examination: {
        _id: exam._id,
        publicExamId: exam.publicExamId,
        title: exam.title,
        description: exam.description,
        durationMinutes: exam.durationMinutes,
        totalQuestions: exam.totalQuestions,
        maximumMarks: exam.maximumMarks,
        markingScheme: exam.markingScheme,
        startDate: exam.startDate,
        endDate: exam.endDate,
        resultRelease: exam.resultRelease,
      },
    });
  } catch (err) {
    next(err);
  }
});

const publicAccessSchema = z.object({
  fullName: z.string().min(2),
  rollNumber: z.string().min(2),
  phoneNumber: z.string().min(10).max(15).optional(),
  accessCode: z.string().optional(),
});

publicExamRouter.post('/exams/:publicExamId/access', async (req, res, next) => {
  try {
    const { fullName, rollNumber, phoneNumber, accessCode } = publicAccessSchema.parse(req.body);
    const exam = await Examination.findOne({ publicExamId: req.params.publicExamId });
    if (!exam || !exam.linkActive || exam.status !== 'Active') {
      throw new AppError('This examination is currently unavailable', 403, 'LINK_UNAVAILABLE');
    }

    const normalizedRoll = rollNumber.trim().toUpperCase();
    let student = await Student.findOne({ rollNumber: normalizedRoll });
    if (!student) {
      student = await Student.create({
        fullName: fullName.trim(),
        rollNumber: normalizedRoll,
        phoneNumber: phoneNumber?.trim(),
        isActive: true,
      });
    } else if (student.fullName.trim().toLowerCase() !== fullName.trim().toLowerCase()) {
      throw new AppError('Full name does not match registered roll number', 401, 'NAME_MISMATCH');
    }

    let assignment = await ExamAssignment.findOne({
      examinationId: exam._id,
      studentId: student._id,
    });
    if (!assignment) {
      const hash = await bcrypt.hash((accessCode || 'OPEN').trim(), 10);
      assignment = await ExamAssignment.create({
        examinationId: exam._id,
        studentId: student._id,
        accessCodeHash: hash,
        allowedAttempts: 1,
        assignedAt: new Date(),
      });
    }

    const token = signAuthToken({
      sub: student._id.toString(),
      role: 'STUDENT',
      fullName: student.fullName,
      rollNumber: student.rollNumber,
    });
    setAuthCookie(res, token);

    const existingAttempt = await Attempt.findOne({
      examinationId: exam._id,
      studentId: student._id,
    })
      .sort({ attemptNumber: -1 })
      .lean();

    res.json({
      user: {
        id: student._id.toString(),
        role: 'STUDENT',
        fullName: student.fullName,
        rollNumber: student.rollNumber,
      },
      examinationId: exam._id.toString(),
      existingAttemptId: existingAttempt?._id.toString() ?? null,
      existingAttemptStatus: existingAttempt?.status ?? null,
    });
  } catch (err) {
    next(err);
  }
});

publicExamRouter.post(
  '/exams/:publicExamId/start',
  requireAuth,
  requireRole('STUDENT'),
  async (req, res, next) => {
    try {
      const exam = await Examination.findOne({ publicExamId: req.params.publicExamId });
      if (!exam || !exam.linkActive || exam.status !== 'Active') {
        throw new AppError('This examination is currently unavailable', 403, 'LINK_UNAVAILABLE');
      }

      const studentId = req.auth!.sub;
      const now = new Date();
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

      const assignment = await ExamAssignment.findOne({ examinationId: exam._id, studentId });
      const allowed = assignment?.allowedAttempts ?? 1;
      const attemptCount = await Attempt.countDocuments({ examinationId: exam._id, studentId });
      if (attemptCount >= allowed) {
        throw new AppError('Maximum allowed attempts reached', 403, 'MAX_ATTEMPTS_REACHED');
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
